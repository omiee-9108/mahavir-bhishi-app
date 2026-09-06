import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  RdScheme,
  RdAccount,
  RdInstallment,
  RdSettlement,
} from '../../types';

export function useRdData() {
  const [rdSchemes, setRdSchemes] = useState<RdScheme[]>([]);
  const [activeRdSchemeId, setActiveRdSchemeId] = useState<string>('');
  const [rdAccounts, setRdAccounts] = useState<RdAccount[]>([]);
  const [rdInstallments, setRdInstallments] = useState<RdInstallment[]>([]);
  const [rdSettlements, setRdSettlements] = useState<RdSettlement[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const isElectron = typeof window !== 'undefined' && !!window.electronAPI;

  // Load all RD schemes
  const loadSchemes = useCallback(async () => {
    try {
      setLoading(true);
      if (isElectron) {
        const schemes = await window.electronAPI!.getRdSchemes();
        setRdSchemes(schemes);
        if (schemes.length > 0 && !activeRdSchemeId) {
          setActiveRdSchemeId(schemes[0].id);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load RD schemes');
    } finally {
      setLoading(false);
    }
  }, [isElectron, activeRdSchemeId]);

  useEffect(() => {
    loadSchemes();
  }, [loadSchemes]);

  // Active scheme object
  const activeRdScheme = useMemo(() => {
    return rdSchemes.find((s) => s.id === activeRdSchemeId) || null;
  }, [rdSchemes, activeRdSchemeId]);

  // Load scheme details (accounts, installments, settlements)
  const loadSchemeDetails = useCallback(
    async (schemeId: string) => {
      if (!schemeId) {
        setRdAccounts([]);
        setRdInstallments([]);
        setRdSettlements([]);
        return;
      }
      try {
        if (isElectron) {
          const [accs, insts, setts] = await Promise.all([
            window.electronAPI!.getRdAccounts(schemeId),
            window.electronAPI!.getRdInstallments(schemeId),
            window.electronAPI!.getRdSettlements(schemeId),
          ]);
          setRdAccounts(accs);
          setRdInstallments(insts);
          setRdSettlements(setts);
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to load RD scheme data');
      }
    },
    [isElectron]
  );

  useEffect(() => {
    if (activeRdSchemeId) {
      loadSchemeDetails(activeRdSchemeId);
    }
  }, [activeRdSchemeId, loadSchemeDetails]);

  // Fast lookup Map: `${accountId}_${monthNumber}` -> RdInstallment
  const installmentMatrix = useMemo(() => {
    const map = new Map<string, RdInstallment>();
    for (const inst of rdInstallments) {
      map.set(`${inst.account_id}_${inst.month_number}`, inst);
    }
    return map;
  }, [rdInstallments]);

  // Settlements map by account_id
  const settlementMap = useMemo(() => {
    const map = new Map<string, RdSettlement>();
    for (const s of rdSettlements) {
      map.set(s.account_id, s);
    }
    return map;
  }, [rdSettlements]);

  // Auto-calculated Arithmetic: Account Totals, Month Totals, and Grand Total Collected in single O(N) pass
  const { accountTotals, monthTotals, grandTotalCollected } = useMemo(() => {
    const aTotals: Record<string, number> = {};
    const mTotals: Record<number, number> = {};
    let gTotal = 0;
    for (const inst of rdInstallments) {
      if (inst && inst.amount_paid) {
        aTotals[inst.account_id] = (aTotals[inst.account_id] || 0) + inst.amount_paid;
        mTotals[inst.month_number] = (mTotals[inst.month_number] || 0) + inst.amount_paid;
        gTotal += inst.amount_paid;
      }
    }
    return { accountTotals: aTotals, monthTotals: mTotals, grandTotalCollected: gTotal };
  }, [rdInstallments]);

  // Total Expected Principal based on each account's individual chosen tenure
  const grandExpectedPrincipal = useMemo(() => {
    if (!activeRdScheme) return 0;
    return rdAccounts.reduce((acc, a) => {
      const accTenure = a.tenure_months >= 12 ? a.tenure_months : activeRdScheme.tenure_months >= 12 ? activeRdScheme.tenure_months : 12;
      return acc + a.monthly_amount * accTenure;
    }, 0);
  }, [rdAccounts, activeRdScheme]);

  // Total Expected Maturity Value
  const grandExpectedMaturity = useMemo(() => {
    return rdAccounts.reduce((acc, a) => acc + (a.expected_maturity_amount || 0), 0);
  }, [rdAccounts]);

  // Total Settled / Disbursed
  const grandTotalDisbursed = useMemo(() => {
    return rdSettlements.reduce((acc, s) => acc + (s.final_settlement_amount || 0), 0);
  }, [rdSettlements]);

  // --- ACTIONS ---

  const createRdScheme = async (data: Omit<RdScheme, 'id' | 'created_at' | 'updated_at'>) => {
    if (!isElectron) return;
    const created = await window.electronAPI!.createRdScheme(data);
    setRdSchemes((prev) => [created, ...prev]);
    setActiveRdSchemeId(created.id);
    return created;
  };

  const updateRdScheme = async (id: string, data: Partial<RdScheme>) => {
    if (!isElectron) return;
    const updated = await window.electronAPI!.updateRdScheme(id, data);
    setRdSchemes((prev) => prev.map((s) => (s.id === id ? updated : s)));
    return updated;
  };

  const deleteRdScheme = async (id: string) => {
    if (!isElectron) return;
    await window.electronAPI!.deleteRdScheme(id);
    const remaining = rdSchemes.filter((s) => s.id !== id);
    setRdSchemes(remaining);
    setActiveRdSchemeId(remaining.length > 0 ? remaining[0].id : '');
  };

  const createRdAccount = async (data: Omit<RdAccount, 'id' | 'created_at' | 'updated_at'>) => {
    if (!isElectron) return;
    const created = await window.electronAPI!.createRdAccount(data);
    setRdAccounts((prev) => [...prev, created]);
    return created;
  };

  const bulkAddRdAccounts = async (accounts: Omit<RdAccount, 'id' | 'created_at' | 'updated_at'>[]) => {
    if (!isElectron) return;
    const created = await window.electronAPI!.bulkAddRdAccounts(accounts);
    setRdAccounts((prev) => [...prev, ...created]);
    return created;
  };

  const updateRdAccount = async (id: string, data: Partial<RdAccount>) => {
    if (!isElectron) return;
    const updated = await window.electronAPI!.updateRdAccount(id, data);
    setRdAccounts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    return updated;
  };

  const deleteRdAccount = async (id: string) => {
    if (!isElectron) return;
    await window.electronAPI!.deleteRdAccount(id);
    setRdAccounts((prev) => prev.filter((a) => a.id !== id));
  };

  const saveRdInstallment = async (data: Omit<RdInstallment, 'id' | 'updated_at'>) => {
    if (!isElectron || !activeRdScheme) return;
    const saved = await window.electronAPI!.saveRdInstallment(data);
    await loadSchemeDetails(activeRdScheme.id);
    return saved;
  };

  const batchSaveRdInstallments = async (items: Omit<RdInstallment, 'id' | 'updated_at'>[]) => {
    if (!isElectron || !activeRdScheme || items.length === 0) return [];
    const saved = await window.electronAPI!.batchSaveRdInstallments(items);
    await loadSchemeDetails(activeRdScheme.id);
    return saved;
  };

  const saveRdSettlement = async (data: Omit<RdSettlement, 'id' | 'created_at' | 'updated_at'>) => {
    if (!isElectron || !activeRdScheme) return;
    const saved = await window.electronAPI!.saveRdSettlement(data);
    await loadSchemeDetails(activeRdScheme.id);
    return saved;
  };

  const deleteRdSettlement = async (id: string) => {
    if (!isElectron || !activeRdScheme) return;
    await window.electronAPI!.deleteRdSettlement(id);
    await loadSchemeDetails(activeRdScheme.id);
  };

  return {
    rdSchemes,
    activeRdScheme,
    activeRdSchemeId,
    setActiveRdSchemeId,
    rdAccounts,
    rdInstallments,
    rdSettlements,
    installmentMatrix,
    settlementMap,
    accountTotals,
    monthTotals,
    grandTotalCollected,
    grandExpectedPrincipal,
    grandExpectedMaturity,
    grandTotalDisbursed,
    loading,
    error,
    createRdScheme,
    updateRdScheme,
    deleteRdScheme,
    createRdAccount,
    bulkAddRdAccounts,
    updateRdAccount,
    deleteRdAccount,
    saveRdInstallment,
    batchSaveRdInstallments,
    saveRdSettlement,
    deleteRdSettlement,
    refreshRdData: () => (activeRdSchemeId ? loadSchemeDetails(activeRdSchemeId) : loadSchemes()),
  };
}
