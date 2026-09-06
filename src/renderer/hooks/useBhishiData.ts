import { useState, useEffect, useCallback, useMemo } from 'react';
import { Scheme, SchemeWeek, Member, Contribution, Payout, SchemeWithDetails } from '../../types';
import { getTodayDate } from '../utils/date';

// Mock local storage fallback if run directly in browser without Electron
const STORAGE_PREFIX = 'bhishi_offline_';

function getLocal<T>(key: string, fallback: T): T {
  try {
    const val = localStorage.getItem(STORAGE_PREFIX + key);
    return val ? JSON.parse(val) : fallback;
  } catch {
    return fallback;
  }
}

function setLocal<T>(key: string, val: T): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(val));
  } catch (e) {
    console.error('LocalStorage write error:', e);
  }
}

export function useBhishiData() {
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [activeSchemeId, setActiveSchemeId] = useState<string>('');
  const [members, setMembers] = useState<Member[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [schemeWeeks, setSchemeWeeks] = useState<SchemeWeek[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const isElectron = typeof window !== 'undefined' && !!window.electronAPI;

  // Initial load
  const loadSchemes = useCallback(async () => {
    try {
      setLoading(true);
      if (isElectron && window.electronAPI) {
        const fetchPromise = window.electronAPI.getSchemes();
        const timeoutPromise = new Promise<Scheme[]>((resolve) =>
          setTimeout(() => {
            console.warn('Database scheme fetch timed out, falling back gracefully.');
            resolve([]);
          }, 2000)
        );
        const list = await Promise.race([fetchPromise, timeoutPromise]);
        setSchemes(list || []);
        if (list && list.length > 0) {
          setActiveSchemeId(prev => prev || list[0].id);
        }
      } else {
        const list = getLocal<Scheme[]>('schemes', []);
        setSchemes(list);
        if (list.length > 0) {
          setActiveSchemeId(prev => prev || list[0].id);
        }
      }
    } catch (err: any) {
      console.error('Error loading schemes:', err);
      setError(err.message || 'Failed to load schemes');
    } finally {
      setLoading(false);
    }
  }, [isElectron]);

  useEffect(() => {
    loadSchemes();
  }, [loadSchemes]);

  // Load active scheme data
  const loadSchemeData = useCallback(async (schemeId: string) => {
    if (!schemeId) {
      setMembers([]);
      setContributions([]);
      setPayouts([]);
      setSchemeWeeks([]);
      return;
    }
    try {
      if (isElectron) {
        const [mList, cList, pList, wList] = await Promise.all([
          window.electronAPI!.getMembers(schemeId),
          window.electronAPI!.getContributions(schemeId),
          window.electronAPI!.getPayouts(schemeId),
          window.electronAPI!.getSchemeWeeks(schemeId),
        ]);
        setMembers(mList);
        setContributions(cList);
        setPayouts(pList);
        setSchemeWeeks(wList || []);
      } else {
        const allMembers = getLocal<Member[]>('members', []);
        const allContribs = getLocal<Contribution[]>('contributions', []);
        const allPayouts = getLocal<Payout[]>('payouts', []);
        const allWeeks = getLocal<SchemeWeek[]>('scheme_weeks', []);
        setMembers(allMembers.filter(m => m.scheme_id === schemeId && m.status !== 'archived'));
        setContributions(allContribs.filter(c => c.scheme_id === schemeId));
        setPayouts(allPayouts.filter(p => p.scheme_id === schemeId));
        setSchemeWeeks(allWeeks.filter(w => w.scheme_id === schemeId));
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load scheme details');
    }
  }, [isElectron]);

  useEffect(() => {
    if (activeSchemeId) {
      loadSchemeData(activeSchemeId);
    }
  }, [activeSchemeId, loadSchemeData]);

  const activeScheme = useMemo(() => {
    return schemes.find(s => s.id === activeSchemeId) || null;
  }, [schemes, activeSchemeId]);

  // Fast cell lookup map
  const contributionMatrix = useMemo(() => {
    const map = new Map<string, Contribution>();
    for (const c of contributions) {
      map.set(`${c.member_id}_${c.week_number}`, c);
    }
    return map;
  }, [contributions]);

  // Member Payout Map
  const payoutMap = useMemo(() => {
    const map = new Map<string, Payout>();
    for (const p of payouts) {
      map.set(p.member_id, p);
    }
    return map;
  }, [payouts]);

  // Auto-calculated Arithmetic: Row Totals, Column Totals, and Grand Total in single O(N) pass
  const { rowTotals, colTotals, grandTotal } = useMemo(() => {
    const rTotals: Record<string, number> = {};
    const cTotals: Record<number, number> = {};
    let gTotal = 0;
    for (const c of contributions) {
      if (c && c.amount_paid) {
        rTotals[c.member_id] = (rTotals[c.member_id] || 0) + c.amount_paid;
        cTotals[c.week_number] = (cTotals[c.week_number] || 0) + c.amount_paid;
        gTotal += c.amount_paid;
      }
    }
    return { rowTotals: rTotals, colTotals: cTotals, grandTotal: gTotal };
  }, [contributions]);

  // Total Paid Out
  const totalPaidOut = useMemo(() => {
    return payouts.filter(p => p.status === 'given').reduce((acc, p) => acc + p.final_payout_amount, 0);
  }, [payouts]);

  // Turns Given Count
  const turnsGivenCount = useMemo(() => {
    return payouts.filter(p => p.status === 'given').length;
  }, [payouts]);

  // Helper to get agreed weekly payment for a member (purely individual, no scheme fallback)
  const getMemberWeeklyExpected = useCallback((m: Member): number => {
    if (m && typeof m.weekly_commitment === 'number' && m.weekly_commitment > 0) {
      return m.weekly_commitment;
    }
    return 0;
  }, []);

  // Expected Totals per Member: each member has their own total based on their commitment!
  const memberExpectedTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    if (!activeScheme) return totals;
    for (const m of members) {
      totals[m.id] = activeScheme.total_weeks * getMemberWeeklyExpected(m);
    }
    return totals;
  }, [members, activeScheme, getMemberWeeklyExpected]);

  // Grand Expected Total = sum of all members' individual commitments across the cycle
  const expectedGrandTotal = useMemo(() => {
    return Object.values(memberExpectedTotals).reduce((a, b) => a + b, 0);
  }, [memberExpectedTotals]);

  const defaultSchemeAmount = activeScheme ? activeScheme.contribution_amount : 0;

  // --- ACTIONS ---

  const createScheme = async (data: Omit<Scheme, 'id' | 'created_at' | 'updated_at'>) => {
    if (isElectron) {
      const created = await window.electronAPI!.createScheme(data);
      setSchemes(prev => [created, ...prev]);
      setActiveSchemeId(created.id);
      return created;
    } else {
      const id = 'sch_' + Date.now();
      const now = new Date().toISOString();
      const newSch: Scheme = { id, ...data, created_at: now, updated_at: now };
      const updated = [newSch, ...schemes];
      setSchemes(updated);
      setLocal('schemes', updated);
      setActiveSchemeId(id);
      return newSch;
    }
  };

  const updateScheme = async (id: string, updates: Partial<Scheme>) => {
    if (isElectron) {
      const updated = await window.electronAPI!.updateScheme(id, updates);
      setSchemes(prev => prev.map(s => (s.id === id ? updated : s)));
      return updated;
    } else {
      const updated = schemes.map(s => (s.id === id ? { ...s, ...updates, updated_at: new Date().toISOString() } : s));
      setSchemes(updated);
      setLocal('schemes', updated);
      return updated.find(s => s.id === id)!;
    }
  };

  const deleteScheme = async (id: string) => {
    if (isElectron) {
      await window.electronAPI!.deleteScheme(id);
    } else {
      const updated = schemes.filter(s => s.id !== id);
      setSchemes(updated);
      setLocal('schemes', updated);
    }
    const remaining = schemes.filter(s => s.id !== id);
    setSchemes(remaining);
    if (activeSchemeId === id) {
      setActiveSchemeId(remaining[0]?.id || '');
    }
  };

  const createMember = async (data: Omit<Member, 'id' | 'created_at' | 'updated_at'>) => {
    if (isElectron) {
      const created = await window.electronAPI!.createMember(data);
      setMembers(prev => [...prev, created].sort((a, b) => a.turn_week - b.turn_week));
      return created;
    } else {
      const id = 'mem_' + Date.now();
      const now = new Date().toISOString();
      const newMem: Member = { id, ...data, created_at: now, updated_at: now };
      const allMembers = getLocal<Member[]>('members', []);
      const updated = [...allMembers, newMem];
      setLocal('members', updated);
      setMembers(prev => [...prev, newMem].sort((a, b) => a.turn_week - b.turn_week));
      return newMem;
    }
  };

  const bulkAddMembers = async (names: string[], defaultCommitment?: number) => {
    if (!activeScheme) return [];
    const startingTurn = members.length + 1;
    const fallbackRate = defaultCommitment !== undefined ? defaultCommitment : activeScheme.contribution_amount;

    if (isElectron) {
      const created = await window.electronAPI!.bulkCreateMembers(activeScheme.id, names, startingTurn, fallbackRate);
      setMembers(prev => [...prev, ...created].sort((a, b) => a.turn_week - b.turn_week));
      return created;
    } else {
      let turn = startingTurn;
      const now = new Date().toISOString();
      const created: Member[] = [];
      for (const rawLine of names) {
        const line = rawLine.trim();
        if (!line) continue;
        let parsedName = line;
        let customCommitment = fallbackRate;
        const match = line.match(/^(.*?)(?:[-:–|,]\s*₹?\s*(\d+(?:\.\d+)?))$/);
        if (match && match[2]) {
          parsedName = match[1].trim();
          customCommitment = parseFloat(match[2]);
        }
        if (!parsedName) continue;

        created.push({
          id: 'mem_' + Math.random().toString(36).slice(2),
          scheme_id: activeScheme.id,
          name: parsedName,
          phone: '',
          notes: '',
          turn_week: turn++,
          weekly_commitment: customCommitment,
          status: 'active',
          created_at: now,
          updated_at: now,
        });
      }
      const allMembers = getLocal<Member[]>('members', []);
      setLocal('members', [...allMembers, ...created]);
      setMembers(prev => [...prev, ...created].sort((a, b) => a.turn_week - b.turn_week));
      return created;
    }
  };

  const updateMember = async (id: string, updates: Partial<Member>) => {
    if (isElectron) {
      const updated = await window.electronAPI!.updateMember(id, updates);
      setMembers(prev => prev.map(m => (m.id === id ? updated : m)).sort((a, b) => a.turn_week - b.turn_week));
      return updated;
    } else {
      const allMembers = getLocal<Member[]>('members', []);
      const updatedAll = allMembers.map(m => (m.id === id ? { ...m, ...updates, updated_at: new Date().toISOString() } : m));
      setLocal('members', updatedAll);
      setMembers(prev => prev.map(m => (m.id === id ? { ...m, ...updates } : m)).sort((a, b) => a.turn_week - b.turn_week));
      return updatedAll.find(m => m.id === id)!;
    }
  };

  const deleteMember = async (id: string) => {
    if (isElectron) {
      await window.electronAPI!.deleteMember(id);
    } else {
      const allMembers = getLocal<Member[]>('members', []);
      setLocal('members', allMembers.filter(m => m.id !== id));
    }
    setMembers(prev => prev.filter(m => m.id !== id));
    setContributions(prev => prev.filter(c => c.member_id !== id));
    setPayouts(prev => prev.filter(p => p.member_id !== id));
  };

  const saveContribution = async (data: Omit<Contribution, 'id' | 'updated_at'>) => {
    if (isElectron) {
      const saved = await window.electronAPI!.saveContribution(data);
      setContributions(prev => {
        const index = prev.findIndex(
          c => c.member_id === data.member_id && c.week_number === data.week_number && c.scheme_id === data.scheme_id
        );
        if (index >= 0) {
          const next = [...prev];
          next[index] = saved;
          return next;
        }
        return [...prev, saved];
      });
      return saved;
    } else {
      const id = 'cnt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const saved: Contribution = { id, ...data, updated_at: new Date().toISOString() };
      const allContribs = getLocal<Contribution[]>('contributions', []);
      const idx = allContribs.findIndex(
        c => c.member_id === data.member_id && c.week_number === data.week_number && c.scheme_id === data.scheme_id
      );
      if (idx >= 0) {
        allContribs[idx] = saved;
      } else {
        allContribs.push(saved);
      }
      setLocal('contributions', allContribs);
      setContributions(prev => {
        const localIdx = prev.findIndex(
          c => c.member_id === data.member_id && c.week_number === data.week_number
        );
        if (localIdx >= 0) {
          const copy = [...prev];
          copy[localIdx] = saved;
          return copy;
        }
        return [...prev, saved];
      });
      return saved;
    }
  };

  // Fast utility: One-click fill agreed amount for all members for a week
  const fillWeekStandard = async (weekNumber: number) => {
    if (!activeScheme) return;
    const today = getTodayDate();

    const items: Omit<Contribution, 'id' | 'updated_at'>[] = members.map(m => {
      const commitment = getMemberWeeklyExpected(m);
      return {
        scheme_id: activeScheme.id,
        member_id: m.id,
        week_number: weekNumber,
        amount_paid: commitment,
        date_paid: today,
        status: 'paid' as const,
        remarks: 'Agreed collection',
      };
    });

    if (isElectron) {
      return batchSaveContributions(items);
    } else {
      for (const item of items) {
        await saveContribution(item);
      }
    }
  };

  const batchSaveContributions = async (items: Omit<Contribution, 'id' | 'updated_at'>[]) => {
    if (!activeScheme || items.length === 0) return [];
    if (isElectron) {
      const saved = await window.electronAPI!.batchSaveContributions(items);
      setContributions(prev => {
        const savedMap = new Map(saved.map(s => [`${s.member_id}_${s.week_number}`, s]));
        const updated = prev.map(c => {
          const match = savedMap.get(`${c.member_id}_${c.week_number}`);
          if (match) {
            savedMap.delete(`${c.member_id}_${c.week_number}`);
            return match;
          }
          return c;
        });
        return [...updated, ...Array.from(savedMap.values())];
      });
      return saved;
    } else {
      const allSaved: Contribution[] = [];
      for (const item of items) {
        const res = await saveContribution(item);
        allSaved.push(res);
      }
      return allSaved;
    }
  };

  const savePayout = async (data: Omit<Payout, 'id' | 'updated_at'>) => {
    if (isElectron) {
      const saved = await window.electronAPI!.savePayout(data);
      setPayouts(prev => {
        const idx = prev.findIndex(p => p.member_id === data.member_id && p.scheme_id === data.scheme_id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [...prev, saved];
      });
      return saved;
    } else {
      const id = 'pay_' + Date.now();
      const saved: Payout = { id, ...data, updated_at: new Date().toISOString() };
      const allPayouts = getLocal<Payout[]>('payouts', []);
      const idx = allPayouts.findIndex(p => p.member_id === data.member_id && p.scheme_id === data.scheme_id);
      if (idx >= 0) {
        allPayouts[idx] = saved;
      } else {
        allPayouts.push(saved);
      }
      setLocal('payouts', allPayouts);
      setPayouts(prev => {
        const localIdx = prev.findIndex(p => p.member_id === data.member_id);
        if (localIdx >= 0) {
          const next = [...prev];
          next[localIdx] = saved;
          return next;
        }
        return [...prev, saved];
      });
      return saved;
    }
  };

  const deletePayout = async (id: string) => {
    if (isElectron) {
      await window.electronAPI!.deletePayout(id);
    } else {
      const allPayouts = getLocal<Payout[]>('payouts', []);
      setLocal('payouts', allPayouts.filter(p => p.id !== id));
    }
    setPayouts(prev => prev.filter(p => p.id !== id));
  };

  const refreshData = () => {
    if (activeSchemeId) {
      loadSchemeData(activeSchemeId);
    }
    loadSchemes();
  };

  const weekDateMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const w of schemeWeeks) {
      map.set(w.week_number, w.week_date);
    }
    return map;
  }, [schemeWeeks]);

  const getWeekDate = useCallback((weekNumber: number): string => {
    if (weekDateMap.has(weekNumber)) {
      return weekDateMap.get(weekNumber)!;
    }
    if (activeScheme?.start_date) {
      const start = new Date(activeScheme.start_date);
      start.setDate(start.getDate() + (weekNumber - 1) * 7);
      return start.toISOString().slice(0, 10);
    }
    const today = new Date();
    today.setDate(today.getDate() + (weekNumber - 1) * 7);
    return today.toISOString().slice(0, 10);
  }, [weekDateMap, activeScheme?.start_date]);

  const setWeekDate = useCallback(
    async (weekNumber: number, weekDate: string, cascade: boolean = false) => {
      if (!activeSchemeId) return;
      if (!cascade) {
        if (isElectron) {
          await window.electronAPI!.setSchemeWeekDate(activeSchemeId, weekNumber, weekDate);
        } else {
          const stored = getLocal<SchemeWeek[]>('scheme_weeks', []);
          const filtered = stored.filter(w => !(w.scheme_id === activeSchemeId && w.week_number === weekNumber));
          filtered.push({ scheme_id: activeSchemeId, week_number: weekNumber, week_date: weekDate });
          setLocal('scheme_weeks', filtered);
        }
        setSchemeWeeks(prev => {
          const copy = prev.filter(w => w.week_number !== weekNumber);
          copy.push({ scheme_id: activeSchemeId, week_number: weekNumber, week_date: weekDate });
          copy.sort((a, b) => a.week_number - b.week_number);
          return copy;
        });
      } else {
        const totalWeeks = activeScheme?.total_weeks || weekNumber;
        const weeksToUpdate: { week_number: number; week_date: string }[] = [];
        const baseDate = new Date(weekDate);
        for (let i = weekNumber; i <= totalWeeks; i++) {
          const d = new Date(baseDate);
          d.setDate(d.getDate() + (i - weekNumber) * 7);
          weeksToUpdate.push({ week_number: i, week_date: d.toISOString().slice(0, 10) });
        }
        if (isElectron) {
          await window.electronAPI!.bulkSetSchemeWeekDates(activeSchemeId, weeksToUpdate);
        } else {
          const stored = getLocal<SchemeWeek[]>('scheme_weeks', []);
          const updatedNums = new Set(weeksToUpdate.map(u => u.week_number));
          const filtered = stored.filter(w => !(w.scheme_id === activeSchemeId && updatedNums.has(w.week_number)));
          for (const u of weeksToUpdate) {
            filtered.push({ scheme_id: activeSchemeId, week_number: u.week_number, week_date: u.week_date });
          }
          setLocal('scheme_weeks', filtered);
        }
        setSchemeWeeks(prev => {
          const map = new Map(prev.map(w => [w.week_number, w]));
          for (const u of weeksToUpdate) {
            map.set(u.week_number, { scheme_id: activeSchemeId, week_number: u.week_number, week_date: u.week_date });
          }
          const updated = Array.from(map.values());
          updated.sort((a, b) => a.week_number - b.week_number);
          return updated;
        });
      }
    },
    [activeSchemeId, activeScheme?.total_weeks, isElectron]
  );

  const bulkSetWeekDates = useCallback(
    async (weeks: { week_number: number; week_date: string }[]) => {
      if (!activeSchemeId) return;
      if (isElectron) {
        await window.electronAPI!.bulkSetSchemeWeekDates(activeSchemeId, weeks);
      } else {
        const stored = getLocal<SchemeWeek[]>('scheme_weeks', []);
        const weekNums = new Set(weeks.map(w => w.week_number));
        const filtered = stored.filter(w => !(w.scheme_id === activeSchemeId && weekNums.has(w.week_number)));
        for (const w of weeks) {
          filtered.push({ scheme_id: activeSchemeId, week_number: w.week_number, week_date: w.week_date });
        }
        setLocal('scheme_weeks', filtered);
      }
      setSchemeWeeks(prev => {
        const map = new Map(prev.map(w => [w.week_number, w]));
        for (const w of weeks) {
          map.set(w.week_number, { scheme_id: activeSchemeId, week_number: w.week_number, week_date: w.week_date });
        }
        const updated = Array.from(map.values());
        updated.sort((a, b) => a.week_number - b.week_number);
        return updated;
      });
    },
    [activeSchemeId, isElectron]
  );

  return {
    schemes,
    activeScheme,
    activeSchemeId,
    setActiveSchemeId,
    members,
    contributions,
    payouts,
    schemeWeeks,
    weekDateMap,
    getWeekDate,
    setWeekDate,
    bulkSetWeekDates,
    contributionMatrix,
    payoutMap,
    rowTotals,
    colTotals,
    grandTotal,
    totalPaidOut,
    turnsGivenCount,
    getMemberWeeklyExpected,
    memberExpectedTotals,
    expectedGrandTotal,
    defaultSchemeAmount,
    loading,
    error,
    createScheme,
    updateScheme,
    deleteScheme,
    createMember,
    bulkAddMembers,
    updateMember,
    deleteMember,
    saveContribution,
    batchSaveContributions,
    fillWeekStandard,
    savePayout,
    deletePayout,
    refreshData,
  };
}
