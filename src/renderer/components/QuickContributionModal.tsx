import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Scheme, Member, Contribution, PaymentStatus } from '../../types';
import {
  Zap,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  Calendar,
  CheckCircle2,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';
import { formatINR } from '../utils/currency';
import { getTodayDate, formatDate } from '../utils/date';

interface QuickContributionModalProps {
  isOpen: boolean;
  onClose: () => void;
  scheme: Scheme;
  members: Member[];
  initialWeekNumber?: number;
  contributionMatrix: Map<string, Contribution>;
  getMemberWeeklyExpected: (member: Member) => number;
  getWeekDate: (weekNumber: number) => string;
  onBatchSaveContributions: (contributions: Omit<Contribution, 'id' | 'updated_at'>[]) => Promise<any>;
  onSetWeekDate?: (weekNumber: number, date: string, cascade: boolean) => Promise<any>;
}

interface MemberEntryRow {
  amount: number;
  amountText: string;
  status: PaymentStatus;
  datePaid: string;
  mode: 'Cash' | 'Online' | 'Other';
  remarks: string;
}

export const QuickContributionModal: React.FC<QuickContributionModalProps> = ({
  isOpen,
  onClose,
  scheme,
  members = [],
  initialWeekNumber = 1,
  contributionMatrix,
  getMemberWeeklyExpected,
  getWeekDate,
  onBatchSaveContributions,
  onSetWeekDate,
}) => {
  const [currentWeek, setCurrentWeek] = useState<number>(initialWeekNumber || 1);
  const [searchTerm, setSearchTerm] = useState('');
  const [weekDate, setWeekDateState] = useState<string>(getTodayDate());
  const [entries, setEntries] = useState<Record<string, MemberEntryRow>>({});
  const [customFillAmount, setCustomFillAmount] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Defensive rate getter
  const safeGetRate = (m: Member): number => {
    try {
      if (typeof getMemberWeeklyExpected === 'function') {
        const r = getMemberWeeklyExpected(m);
        return typeof r === 'number' && !isNaN(r) ? r : 0;
      }
    } catch (e) {
      console.error(e);
    }
    return Number(m?.weekly_commitment || 0);
  };

  // Defensive date getter
  const safeGetWeekDate = (w: number): string => {
    try {
      if (typeof getWeekDate === 'function') {
        return getWeekDate(w) || '';
      }
    } catch (e) {
      console.error(e);
    }
    return '';
  };

  // Safe sorted members list
  const sortedMembers = useMemo(() => {
    if (!Array.isArray(members)) return [];
    return [...members].sort((a, b) => {
      const aNum = Number(a?.serial_number ?? a?.turn_week ?? 0);
      const bNum = Number(b?.serial_number ?? b?.turn_week ?? 0);
      return aNum - bNum;
    });
  }, [members]);

  // Sync initial week when opened
  useEffect(() => {
    if (isOpen) {
      const totalW = Number(scheme?.total_weeks || 1);
      const validInitial = Number(initialWeekNumber || 1);
      const wk = validInitial >= 1 && validInitial <= totalW ? validInitial : 1;
      setCurrentWeek(wk);
      setBannerMsg(null);
      setSearchTerm('');
    }
  }, [isOpen, initialWeekNumber, scheme?.total_weeks]);

  // Load entries for the active week
  useEffect(() => {
    if (!isOpen) return;

    const wDate = safeGetWeekDate(currentWeek) || getTodayDate();
    setWeekDateState(wDate);

    const initialMap: Record<string, MemberEntryRow> = {};
    sortedMembers.forEach((m) => {
      if (!m || !m.id) return;
      let existing: Contribution | undefined = undefined;
      try {
        if (contributionMatrix && typeof contributionMatrix.get === 'function') {
          existing = contributionMatrix.get(`${m.id}_${currentWeek}`);
        }
      } catch (e) {}

      if (existing) {
        let detectedMode: 'Cash' | 'Online' | 'Other' = 'Cash';
        const rem = String(existing.remarks || '').toLowerCase();
        if (rem.includes('online') || rem.includes('upi')) {
          detectedMode = 'Online';
        }

        const amt = Number(existing.amount_paid || 0);
        initialMap[m.id] = {
          amount: amt,
          amountText: amt > 0 ? String(amt) : '',
          status: existing.status || 'unpaid',
          datePaid: existing.date_paid || wDate,
          mode: detectedMode,
          remarks: existing.remarks || '',
        };
      } else {
        initialMap[m.id] = {
          amount: 0,
          amountText: '',
          status: 'unpaid',
          datePaid: wDate,
          mode: 'Cash',
          remarks: '',
        };
      }
    });

    setEntries(initialMap);
  }, [isOpen, currentWeek, sortedMembers]);

  const totalWeeksCount = Number(scheme?.total_weeks || 20);

  // Update a single member's amount
  const handleAmountChange = (memberId: string, rawVal: string) => {
    const member = sortedMembers.find((m) => m?.id === memberId);
    const rate = member ? safeGetRate(member) : 0;
    // Allow digits and at most one decimal point
    const clean = rawVal.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    const valueStr = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean;
    const num = parseFloat(valueStr);
    const validNum = isNaN(num) || num < 0 ? 0 : num;

    let derivedStatus: PaymentStatus = 'unpaid';
    if (validNum >= rate && rate > 0) {
      derivedStatus = 'paid';
    } else if (validNum > 0) {
      derivedStatus = rate > 0 ? 'partial' : 'paid';
    }

    setEntries((prev) => ({
      ...prev,
      [memberId]: {
        ...(prev[memberId] || {
          datePaid: weekDate,
          mode: 'Cash',
          remarks: '',
        }),
        amount: validNum,
        amountText: valueStr,
        status: derivedStatus,
      },
    }));
  };

  // Set member to exact full agreed amount
  const handleSetFull = (memberId: string) => {
    const member = sortedMembers.find((m) => m?.id === memberId);
    if (!member) return;
    const rate = safeGetRate(member);
    setEntries((prev) => ({
      ...prev,
      [memberId]: {
        ...(prev[memberId] || {
          datePaid: weekDate,
          mode: 'Cash',
          remarks: '',
        }),
        amount: rate,
        amountText: rate > 0 ? String(rate) : '',
        status: rate > 0 ? 'paid' : 'unpaid',
      },
    }));
  };

  // Set member to zero / unpaid
  const handleSetZero = (memberId: string) => {
    setEntries((prev) => ({
      ...prev,
      [memberId]: {
        ...(prev[memberId] || {
          datePaid: weekDate,
          mode: 'Cash',
          remarks: '',
        }),
        amount: 0,
        amountText: '',
        status: 'unpaid',
      },
    }));
  };

  // Toggle Payment Mode
  const handleToggleMode = (memberId: string) => {
    setEntries((prev) => {
      const curr = prev[memberId]?.mode || 'Cash';
      const nextMode = curr === 'Cash' ? 'Online' : 'Cash';
      return {
        ...prev,
        [memberId]: {
          ...(prev[memberId] || {
            amount: 0,
            amountText: '0',
            status: 'unpaid',
            datePaid: weekDate,
            remarks: '',
          }),
          mode: nextMode,
        },
      };
    });
  };

  // Batch action: Mark all as Paid (Full agreed weekly amount)
  const handleMarkAllFull = () => {
    const updated = { ...entries };
    sortedMembers.forEach((m) => {
      if (!m || !m.id) return;
      const rate = safeGetRate(m);
      updated[m.id] = {
        ...(updated[m.id] || {}),
        amount: rate,
        amountText: rate > 0 ? rate.toString() : '0',
        status: rate > 0 ? 'paid' : 'unpaid',
        datePaid: weekDate,
        mode: updated[m.id]?.mode || 'Cash',
        remarks: updated[m.id]?.remarks || '',
      };
    });
    setEntries(updated);
    setBannerMsg({
      type: 'info',
      text: `⚡ Filled all ${sortedMembers.length} members with their agreed weekly contribution. Click "Save & Close" when ready!`,
    });
  };

  // Batch action: Apply Custom Amount to All
  const handleApplyCustomFill = () => {
    const num = parseFloat(customFillAmount);
    if (isNaN(num) || num < 0) {
      alert('Please enter a valid number in the amount box.');
      return;
    }
    const updated = { ...entries };
    sortedMembers.forEach((m) => {
      if (!m || !m.id) return;
      const rate = safeGetRate(m);
      let derivedStatus: PaymentStatus = 'unpaid';
      if (num >= rate && rate > 0) derivedStatus = 'paid';
      else if (num > 0) derivedStatus = rate > 0 ? 'partial' : 'paid';

      updated[m.id] = {
        ...(updated[m.id] || {}),
        amount: num,
        amountText: num.toString(),
        status: derivedStatus,
        datePaid: weekDate,
      };
    });
    setEntries(updated);
    setBannerMsg({
      type: 'info',
      text: `Applied ₹ ${num} to all ${sortedMembers.length} members for Week ${currentWeek}.`,
    });
  };

  // Batch action: Clear all to 0
  const handleClearAll = () => {
    const updated = { ...entries };
    sortedMembers.forEach((m) => {
      if (!m || !m.id) return;
      updated[m.id] = {
        ...(updated[m.id] || {}),
        amount: 0,
        amountText: '0',
        status: 'unpaid',
        datePaid: weekDate,
        mode: updated[m.id]?.mode || 'Cash',
        remarks: '',
      };
    });
    setEntries(updated);
    setBannerMsg({
      type: 'info',
      text: `Cleared all member amounts to 0 for Week ${currentWeek}.`,
    });
  };

  // Batch action: Set all to Cash or Online
  const handleSetAllMode = (mode: 'Cash' | 'Online') => {
    const updated = { ...entries };
    sortedMembers.forEach((m) => {
      if (m && m.id && updated[m.id]) {
        updated[m.id] = { ...updated[m.id], mode };
      }
    });
    setEntries(updated);
  };

  // Filtered members list - with 100% defensive string casts to prevent crashes!
  const lowerSearch = (searchTerm || '').toLowerCase();
  const filteredList = sortedMembers.filter((m) => {
    if (!m) return false;
    if (!lowerSearch) return true;
    const nameStr = String(m.name || '').toLowerCase();
    const srStr = String(m.serial_number ?? '');
    const turnStr = String(m.turn_week ?? '');
    const phoneStr = String(m.phone ?? '');
    return (
      nameStr.includes(lowerSearch) ||
      srStr.includes(lowerSearch) ||
      turnStr.includes(lowerSearch) ||
      phoneStr.includes(lowerSearch)
    );
  });

  // Totals for this week
  const weekTotals = useMemo(() => {
    let collected = 0;
    let expected = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    sortedMembers.forEach((m) => {
      if (!m || !m.id) return;
      const rate = safeGetRate(m);
      expected += rate;
      const row = entries[m.id];
      const amt = Number(row?.amount || 0);
      collected += amt;

      if (amt >= rate && rate > 0) {
        paidCount++;
      } else if (amt > 0) {
        partialCount++;
      } else {
        unpaidCount++;
      }
    });

    return { collected, expected, paidCount, partialCount, unpaidCount };
  }, [sortedMembers, entries]);

  // Execute database save
  const executeSave = async () => {
    if (onSetWeekDate && weekDate) {
      try {
        await onSetWeekDate(currentWeek, weekDate, false);
      } catch (e) {
        console.error('Error saving week date:', e);
      }
    }

    const itemsToSave: Omit<Contribution, 'id' | 'updated_at'>[] = sortedMembers.map((m) => {
      const row = entries[m.id] || {
        amount: 0,
        status: 'unpaid',
        datePaid: weekDate,
        mode: 'Cash',
        remarks: '',
      };

      const remarksText = row.remarks
        ? `${row.mode !== 'Cash' ? `[${row.mode}] ` : ''}${row.remarks}`.trim()
        : row.mode !== 'Cash'
        ? `[${row.mode}]`
        : '';

      return {
        scheme_id: scheme.id,
        member_id: m.id,
        week_number: currentWeek,
        amount_paid: Number(row.amount || 0),
        date_paid: row.datePaid || weekDate || getTodayDate(),
        status: row.status || 'unpaid',
        remarks: remarksText,
      };
    });

    await onBatchSaveContributions(itemsToSave);
  };

  // Handle Save and Close
  const handleSaveAndClose = async () => {
    try {
      setIsSaving(true);
      await executeSave();
      onClose();
    } catch (err: any) {
      alert('Error saving contributions: ' + (err?.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Save and Next Week
  const handleSaveAndNextWeek = async () => {
    try {
      setIsSaving(true);
      await executeSave();

      if (currentWeek < totalWeeksCount) {
        const nextWk = currentWeek + 1;
        setBannerMsg({
          type: 'success',
          text: `✓ Week ${currentWeek} saved successfully! Now editing Week ${nextWk}.`,
        });
        setCurrentWeek(nextWk);
      } else {
        setBannerMsg({
          type: 'success',
          text: `✓ Week ${currentWeek} (Final Week) saved successfully!`,
        });
      }
    } catch (err: any) {
      alert('Error saving contributions: ' + (err?.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, currentIndex: number) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextMember = filteredList[currentIndex + 1];
      if (nextMember && inputRefs.current[nextMember.id]) {
        inputRefs.current[nextMember.id]?.focus();
        inputRefs.current[nextMember.id]?.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevMember = filteredList[currentIndex - 1];
      if (prevMember && inputRefs.current[prevMember.id]) {
        inputRefs.current[prevMember.id]?.focus();
        inputRefs.current[prevMember.id]?.select();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(3px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '8px',
          width: '94%',
          maxWidth: '960px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.2)',
          overflow: 'hidden',
          border: '1px solid #CBD5E1',
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            padding: '14px 20px',
            background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                padding: '7px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Zap size={20} color="#FDE047" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0, letterSpacing: '0.2px' }}>
                  Quick Contribution Entry
                </h2>
                <span
                  style={{
                    background: 'rgba(253, 224, 71, 0.2)',
                    color: '#FEF08A',
                    border: '1px solid rgba(253, 224, 71, 0.4)',
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '2px 7px',
                    borderRadius: '4px',
                  }}
                >
                  ⚡ Fast Week Mode
                </span>
              </div>
              <p style={{ fontSize: '12px', color: '#BFDBFE', margin: '2px 0 0 0' }}>
                Batch record member collections for {scheme?.name || 'Scheme'}. Press <kbd style={{ background: 'rgba(0,0,0,0.25)', padding: '1px 4px', borderRadius: '3px' }}>Enter</kbd> or <kbd style={{ background: 'rgba(0,0,0,0.25)', padding: '1px 4px', borderRadius: '3px' }}>↓</kbd> to jump down.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isSaving}
            style={{
              background: 'rgba(255, 255, 255, 0.1)',
              border: 'none',
              borderRadius: '6px',
              padding: '6px',
              color: '#FFFFFF',
              cursor: isSaving ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
            }}
            title="Close (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Banner Alert if any */}
        {bannerMsg && (
          <div
            style={{
              padding: '8px 20px',
              background: bannerMsg.type === 'success' ? '#ECFDF5' : '#EFF6FF',
              borderBottom: `1px solid ${bannerMsg.type === 'success' ? '#A7F3D0' : '#BFDBFE'}`,
              color: bannerMsg.type === 'success' ? '#166534' : '#1E40AF',
              fontSize: '12px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
            }}
          >
            <span>{bannerMsg.text}</span>
            <button
              onClick={() => setBannerMsg(null)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontSize: '14px' }}
            >
              ×
            </button>
          </div>
        )}

        {/* Sub-Header / Week Navigation & Date Toolbar */}
        <div
          style={{
            padding: '12px 20px',
            background: '#F8FAFC',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            flexShrink: 0,
          }}
        >
          {/* Week Selector Navigator */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={() => setCurrentWeek((prev) => Math.max(1, prev - 1))}
              disabled={currentWeek <= 1 || isSaving}
              className="btn-secondary"
              style={{
                padding: '5px 8px',
                fontSize: '12px',
                opacity: currentWeek <= 1 ? 0.5 : 1,
                cursor: currentWeek <= 1 ? 'not-allowed' : 'pointer',
              }}
              title="Previous Week"
            >
              <ChevronLeft size={14} /> Prev
            </button>

            <select
              value={currentWeek}
              disabled={isSaving}
              onChange={(e) => setCurrentWeek(parseInt(e.target.value))}
              style={{
                background: '#FFFFFF',
                border: '1.5px solid #1E40AF',
                borderRadius: '4px',
                padding: '6px 12px',
                fontSize: '13px',
                fontWeight: 700,
                color: '#1E40AF',
                cursor: isSaving ? 'not-allowed' : 'pointer',
                outline: 'none',
              }}
            >
              {Array.from({ length: totalWeeksCount }, (_, i) => i + 1).map((w) => {
                const d = safeGetWeekDate(w);
                return (
                  <option key={w} value={w}>
                    Week {w} {d ? `(${formatDate(d)})` : ''}
                  </option>
                );
              })}
            </select>

            <button
              onClick={() => setCurrentWeek((prev) => Math.min(totalWeeksCount, prev + 1))}
              disabled={currentWeek >= totalWeeksCount || isSaving}
              className="btn-secondary"
              style={{
                padding: '5px 8px',
                fontSize: '12px',
                opacity: currentWeek >= totalWeeksCount ? 0.5 : 1,
                cursor: currentWeek >= totalWeeksCount ? 'not-allowed' : 'pointer',
              }}
              title="Next Week"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>

          {/* Week Date Picker */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Calendar size={13} color="#1E40AF" /> Collection Date:
            </label>
            <input
              type="date"
              disabled={isSaving}
              value={weekDate}
              onChange={(e) => {
                const newVal = e.target.value;
                setWeekDateState(newVal);
                setEntries((prev) => {
                  const copy = { ...prev };
                  Object.keys(copy).forEach((k) => {
                    copy[k] = { ...copy[k], datePaid: newVal };
                  });
                  return copy;
                });
              }}
              style={{
                padding: '4px 8px',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                fontSize: '12px',
                color: '#1E293B',
                fontWeight: 600,
              }}
            />
          </div>

          {/* Mini Status Badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                background: '#ECFDF5',
                border: '1px solid #A7F3D0',
                borderRadius: '4px',
                padding: '4px 10px',
                fontSize: '12px',
                color: '#166534',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <CheckCircle2 size={13} color="#166534" />
              <span>Collected: <strong>{formatINR(weekTotals.collected)}</strong></span>
              <span style={{ color: '#94A3B8' }}>/</span>
              <span style={{ color: '#64748B' }}>Exp: {formatINR(weekTotals.expected)}</span>
            </div>
          </div>
        </div>

        {/* Quick Batch Actions Toolbar */}
        <div
          style={{
            padding: '8px 20px',
            background: '#FFFFFF',
            borderBottom: '1px solid #CBD5E1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          {/* Member Search filter */}
          <div style={{ position: 'relative', width: '200px' }}>
            <Search size={13} color="#94A3B8" style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Filter member..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '5px 8px 5px 26px',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                fontSize: '12px',
              }}
            />
          </div>

          {/* 1-Click Fast Batch Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleMarkAllFull}
              disabled={isSaving}
              className="btn-primary"
              style={{
                fontSize: '11px',
                padding: '5px 10px',
                background: '#166534',
                borderColor: '#15803D',
              }}
              title="Fill all members with their full agreed weekly contribution amount"
            >
              <Zap size={12} color="#FDE047" /> Mark All Paid (Full Amount)
            </button>

            {/* Flat custom fill input & button */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
              <input
                type="text"
                inputMode="decimal"
                pattern="[0-9.]*"
                autoComplete="off"
                placeholder="₹ Amount"
                value={customFillAmount}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9.]/g, '');
                  const parts = clean.split('.');
                  setCustomFillAmount(parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyCustomFill();
                }}
                style={{
                  width: '85px',
                  padding: '4px 6px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '3px',
                  fontSize: '11px',
                  textAlign: 'right',
                }}
              />
              <button
                type="button"
                onClick={handleApplyCustomFill}
                disabled={isSaving}
                className="btn-secondary"
                style={{ fontSize: '11px', padding: '4px 8px' }}
                title="Apply this custom amount to all members"
              >
                Fill All
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSetAllMode('Cash')}
              disabled={isSaving}
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '5px 8px' }}
              title="Set payment mode of all members to Cash"
            >
              All Cash
            </button>

            <button
              type="button"
              onClick={() => handleSetAllMode('Online')}
              disabled={isSaving}
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '5px 8px', color: '#1E40AF' }}
              title="Set payment mode of all members to Online / UPI"
            >
              All Online
            </button>

            <button
              type="button"
              onClick={handleClearAll}
              disabled={isSaving}
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '5px 8px', color: '#991B1B' }}
              title="Reset all amounts to 0 for this week"
            >
              <RotateCcw size={11} /> Clear All
            </button>
          </div>
        </div>

        {/* Member Table Sheet (Scrollable) */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead style={{ position: 'sticky', top: 0, background: '#F1F5F9', zIndex: 10, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
              <tr style={{ color: '#475569', textAlign: 'left', borderBottom: '1px solid #CBD5E1' }}>
                <th style={{ padding: '8px 14px', width: '70px' }}>Sr. No.</th>
                <th style={{ padding: '8px 14px' }}>Member Name</th>
                <th style={{ padding: '8px 14px', width: '110px', textAlign: 'right' }}>Agreed / Wk</th>
                <th style={{ padding: '8px 14px', width: '220px' }}>Amount Paid (₹)</th>
                <th style={{ padding: '8px 14px', width: '90px', textAlign: 'center' }}>Status</th>
                <th style={{ padding: '8px 14px', width: '110px', textAlign: 'center' }}>Mode</th>
                <th style={{ padding: '8px 14px', width: '140px' }}>Note</th>
              </tr>
            </thead>
            <tbody>
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '30px', color: '#64748B' }}>
                    {sortedMembers.length === 0
                      ? 'No members found in this scheme. Please add members first!'
                      : 'No members match the search term.'}
                  </td>
                </tr>
              ) : (
                filteredList.map((m, index) => {
                  if (!m || !m.id) return null;
                  const rate = safeGetRate(m);
                  const row = entries[m.id] || {
                    amount: 0,
                    amountText: '0',
                    status: 'unpaid',
                    datePaid: weekDate,
                    mode: 'Cash',
                    remarks: '',
                  };

                  const isFull = row.amount >= rate && rate > 0;
                  const isPartial = row.amount > 0 && row.amount < rate;

                  return (
                    <tr
                      key={m.id}
                      style={{
                        borderBottom: '1px solid #E2E8F0',
                        background: isFull ? '#F0FDF4' : isPartial ? '#FFFBEB' : '#FFFFFF',
                        transition: 'background 0.1s ease',
                      }}
                    >
                      {/* Sr. No. */}
                      <td style={{ padding: '8px 14px' }}>
                        <span className="tabular-numbers" style={{ fontWeight: 700, color: '#1E293B', fontSize: '12px' }}>
                          #{m.serial_number ?? m.turn_week ?? index + 1}
                        </span>
                      </td>

                      {/* Member Name */}
                      <td style={{ padding: '8px 14px' }}>
                        <div style={{ fontWeight: 600, color: '#1E293B' }}>{m.name || 'Unnamed'}</div>
                        {m.phone && (
                          <div style={{ fontSize: '11px', color: '#64748B' }}>{String(m.phone)}</div>
                        )}
                      </td>

                      {/* Agreed / Wk */}
                      <td className="tabular-numbers" style={{ padding: '8px 14px', textAlign: 'right', fontWeight: 600, color: '#1E40AF' }}>
                        {formatINR(rate)}
                      </td>

                      {/* Amount Paid Input with Fast Shortcuts */}
                      <td style={{ padding: '6px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <div style={{ position: 'relative', flex: 1 }}>
                            <span style={{ position: 'absolute', left: '7px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', fontWeight: 700, color: isFull ? '#166534' : '#1E293B' }}>
                              ₹
                            </span>
                            <input
                              ref={(el) => { inputRefs.current[m.id] = el; }}
                              type="text"
                              inputMode="decimal"
                              pattern="[0-9.]*"
                              autoComplete="off"
                              placeholder="0"
                              disabled={isSaving}
                              value={row.amountText !== undefined ? row.amountText : (row.amount > 0 ? String(row.amount) : '')}
                              onChange={(e) => handleAmountChange(m.id, e.target.value)}
                              onKeyDown={(e) => handleKeyDown(e, index)}
                              onFocus={(e) => e.target.select()}
                              style={{
                                width: '100%',
                                padding: '5px 6px 5px 18px',
                                border: `1.5px solid ${isFull ? '#166534' : isPartial ? '#D97706' : '#CBD5E1'}`,
                                borderRadius: '4px',
                                fontSize: '13px',
                                fontWeight: 700,
                                color: isFull ? '#166534' : '#1E293B',
                                background: '#FFFFFF',
                                textAlign: 'right',
                              }}
                            />
                          </div>

                          {/* 1-Click "Full" shortcut */}
                          <button
                            type="button"
                            onClick={() => handleSetFull(m.id)}
                            disabled={isSaving}
                            style={{
                              background: isFull ? '#166534' : '#EFF6FF',
                              color: isFull ? '#FFFFFF' : '#1E40AF',
                              border: `1px solid ${isFull ? '#166534' : '#BFDBFE'}`,
                              borderRadius: '3px',
                              padding: '4px 6px',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: isSaving ? 'not-allowed' : 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                            title={`Fill full agreed weekly rate (${formatINR(rate)})`}
                          >
                            Full
                          </button>

                          {/* 1-Click "0" shortcut */}
                          <button
                            type="button"
                            onClick={() => handleSetZero(m.id)}
                            disabled={isSaving}
                            style={{
                              background: '#F1F5F9',
                              color: '#64748B',
                              border: '1px solid #CBD5E1',
                              borderRadius: '3px',
                              padding: '4px 6px',
                              fontSize: '11px',
                              cursor: isSaving ? 'not-allowed' : 'pointer',
                            }}
                            title="Reset to 0 (Unpaid)"
                          >
                            0
                          </button>
                        </div>
                      </td>

                      {/* Status Badge */}
                      <td style={{ padding: '8px 14px', textAlign: 'center' }}>
                        {isFull ? (
                          <span
                            style={{
                              background: '#ECFDF5',
                              color: '#166534',
                              border: '1px solid #A7F3D0',
                              borderRadius: '3px',
                              padding: '2px 6px',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                          >
                            ✓ Paid
                          </span>
                        ) : isPartial ? (
                          <span
                            style={{
                              background: '#FFFBEB',
                              color: '#92400E',
                              border: '1px solid #FDE68A',
                              borderRadius: '3px',
                              padding: '2px 6px',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                          >
                            ~ Partial
                          </span>
                        ) : (
                          <span
                            style={{
                              background: '#F1F5F9',
                              color: '#64748B',
                              border: '1px solid #CBD5E1',
                              borderRadius: '3px',
                              padding: '2px 6px',
                              fontSize: '11px',
                            }}
                          >
                            — Unpaid
                          </span>
                        )}
                      </td>

                      {/* Payment Mode */}
                      <td style={{ padding: '8px 14px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleMode(m.id)}
                          disabled={isSaving}
                          style={{
                            background: row.mode === 'Online' ? '#EFF6FF' : '#F8FAFC',
                            color: row.mode === 'Online' ? '#1E40AF' : '#334155',
                            border: `1px solid ${row.mode === 'Online' ? '#BFDBFE' : '#CBD5E1'}`,
                            borderRadius: '3px',
                            padding: '3px 8px',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: isSaving ? 'not-allowed' : 'pointer',
                          }}
                          title="Click to toggle Cash / Online"
                        >
                          {row.mode === 'Online' ? '🌐 Online' : '💵 Cash'}
                        </button>
                      </td>

                      {/* Remarks */}
                      <td style={{ padding: '6px 14px' }}>
                        <input
                          type="text"
                          placeholder="Ref / Note"
                          disabled={isSaving}
                          value={row.remarks ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEntries((prev) => ({
                              ...prev,
                              [m.id]: {
                                ...(prev[m.id] || {
                                  amount: 0,
                                  amountText: '0',
                                  status: 'unpaid',
                                  datePaid: weekDate,
                                  mode: 'Cash',
                                }),
                                remarks: val,
                              },
                            }));
                          }}
                          style={{
                            width: '100%',
                            padding: '4px 6px',
                            border: '1px solid #E2E8F0',
                            borderRadius: '3px',
                            fontSize: '11px',
                            color: '#475569',
                          }}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary & Save Bar */}
        <div
          style={{
            padding: '12px 20px',
            background: '#F8FAFC',
            borderTop: '1px solid #CBD5E1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            flexShrink: 0,
          }}
        >
          {/* Left summary statistics */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13px' }}>
            <div>
              <span style={{ color: '#64748B' }}>Total Paid Members: </span>
              <strong style={{ color: '#166534' }}>
                {weekTotals.paidCount} of {sortedMembers.length}
              </strong>
              {weekTotals.partialCount > 0 && (
                <span style={{ color: '#92400E', marginLeft: '6px' }}>
                  ({weekTotals.partialCount} partial)
                </span>
              )}
            </div>

            <div style={{ height: '18px', width: '1px', background: '#CBD5E1' }} />

            <div>
              <span style={{ color: '#64748B' }}>Week {currentWeek} Collection: </span>
              <strong className="tabular-numbers" style={{ fontSize: '16px', color: '#166534' }}>
                {formatINR(weekTotals.collected)}
              </strong>
            </div>
          </div>

          {/* Right action buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="btn-secondary"
              style={{ padding: '7px 14px', fontSize: '12px' }}
            >
              Cancel
            </button>

            {currentWeek < totalWeeksCount && (
              <button
                type="button"
                onClick={handleSaveAndNextWeek}
                disabled={isSaving}
                className="btn-secondary"
                style={{
                  padding: '7px 14px',
                  fontSize: '12px',
                  color: '#1E40AF',
                  borderColor: '#BFDBFE',
                  background: '#EFF6FF',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
                title="Save this week and advance immediately to next week"
              >
                <ArrowRight size={13} />
                {isSaving ? 'Saving...' : 'Save & Next Week →'}
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveAndClose}
              disabled={isSaving}
              className="btn-primary"
              style={{
                padding: '7px 18px',
                fontSize: '13px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: '#166534',
                borderColor: '#15803D',
              }}
              title="Save all contributions for this week and close window"
            >
              <CheckCircle2 size={15} />
              {isSaving ? 'Saving Week...' : `✓ Save & Close`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
