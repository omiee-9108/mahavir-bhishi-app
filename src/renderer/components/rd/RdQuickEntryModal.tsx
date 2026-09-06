import React, { useState, useEffect, useRef, useMemo } from 'react';
import { RdScheme, RdAccount, RdInstallment, RdInstallmentStatus, RdPaymentMode } from '../../../types';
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
import { formatINR } from '../../utils/currency';
import { getTodayDate } from '../../utils/date';
import { generateMonthLabels } from '../../utils/rdCalculations';

interface RdQuickEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  scheme: RdScheme;
  accounts: RdAccount[];
  initialMonthNumber?: number;
  installmentMatrix: Map<string, RdInstallment>;
  onBatchSaveInstallments: (installments: Omit<RdInstallment, 'id' | 'updated_at'>[]) => Promise<any>;
}

interface AccountEntryRow {
  amount: number;
  amountText: string;
  status: RdInstallmentStatus;
  paidDate: string;
  mode: RdPaymentMode;
  remarks: string;
}

export const RdQuickEntryModal: React.FC<RdQuickEntryModalProps> = ({
  isOpen,
  onClose,
  scheme,
  accounts = [],
  initialMonthNumber = 1,
  installmentMatrix,
  onBatchSaveInstallments,
}) => {
  const [currentMonth, setCurrentMonth] = useState<number>(initialMonthNumber || 1);
  const [searchTerm, setSearchTerm] = useState('');
  const [collectionDate, setCollectionDate] = useState<string>(getTodayDate());
  const [entries, setEntries] = useState<Record<string, AccountEntryRow>>({});
  const [customFillAmount, setCustomFillAmount] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Month labels meta
  const monthMetaList = useMemo(() => {
    return generateMonthLabels(scheme?.start_date, scheme?.tenure_months || 12);
  }, [scheme?.start_date, scheme?.tenure_months]);

  const currentMonthMeta = useMemo(() => {
    return monthMetaList.find((m) => m.monthNumber === currentMonth) || {
      monthNumber: currentMonth,
      monthLabel: `Month ${currentMonth}`,
      dueDate: getTodayDate(),
    };
  }, [monthMetaList, currentMonth]);

  // Sorted accounts by account number
  const sortedAccounts = useMemo(() => {
    if (!Array.isArray(accounts)) return [];
    return [...accounts].sort((a, b) => a.account_number.localeCompare(b.account_number));
  }, [accounts]);

  // Sync initial month when opened
  useEffect(() => {
    if (isOpen) {
      const validInitial = Number(initialMonthNumber || 1);
      const tenure = Number(scheme?.tenure_months || 12);
      const m = validInitial >= 1 && validInitial <= tenure ? validInitial : 1;
      setCurrentMonth(m);
      setBannerMsg(null);
      setSearchTerm('');
    }
  }, [isOpen, initialMonthNumber, scheme?.tenure_months]);

  // Load entries for active month
  useEffect(() => {
    if (!isOpen) return;

    const initialMap: Record<string, AccountEntryRow> = {};
    sortedAccounts.forEach((acc) => {
      let existing: RdInstallment | undefined = undefined;
      try {
        if (installmentMatrix && typeof installmentMatrix.get === 'function') {
          existing = installmentMatrix.get(`${acc.id}_${currentMonth}`);
        }
      } catch (e) {}

      if (existing) {
        const amt = Number(existing.amount_paid || 0);
        initialMap[acc.id] = {
          amount: amt,
          amountText: amt > 0 ? String(amt) : '',
          status: existing.status || 'unpaid',
          paidDate: existing.paid_date || collectionDate,
          mode: existing.mode || 'Cash',
          remarks: existing.remarks || '',
        };
      } else {
        initialMap[acc.id] = {
          amount: 0,
          amountText: '',
          status: 'unpaid',
          paidDate: collectionDate,
          mode: 'Cash',
          remarks: '',
        };
      }
    });

    setEntries(initialMap);
  }, [isOpen, currentMonth, sortedAccounts]);

  // Update a single account's amount
  const handleAmountChange = (accountId: string, rawVal: string) => {
    const acc = sortedAccounts.find((a) => a.id === accountId);
    const target = acc ? acc.monthly_amount : 0;
    const clean = rawVal.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    const valueStr = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean;
    const num = parseFloat(valueStr);
    const validNum = isNaN(num) || num < 0 ? 0 : num;

    let derivedStatus: RdInstallmentStatus = 'unpaid';
    if (validNum >= target && target > 0) {
      derivedStatus = 'paid';
    } else if (validNum > 0) {
      derivedStatus = target > 0 ? 'partial' : 'paid';
    }

    setEntries((prev) => ({
      ...prev,
      [accountId]: {
        ...(prev[accountId] || {
          paidDate: collectionDate,
          mode: 'Cash',
          remarks: '',
        }),
        amount: validNum,
        amountText: valueStr,
        status: derivedStatus,
      },
    }));
  };

  // Set account to full agreed monthly amount
  const handleSetFull = (accountId: string) => {
    const acc = sortedAccounts.find((a) => a.id === accountId);
    if (!acc) return;
    setEntries((prev) => ({
      ...prev,
      [accountId]: {
        ...(prev[accountId] || {
          paidDate: collectionDate,
          mode: 'Cash',
          remarks: '',
        }),
        amount: acc.monthly_amount,
        amountText: acc.monthly_amount > 0 ? String(acc.monthly_amount) : '',
        status: 'paid',
      },
    }));
  };

  // Set account to zero / unpaid
  const handleSetZero = (accountId: string) => {
    setEntries((prev) => ({
      ...prev,
      [accountId]: {
        ...(prev[accountId] || {
          paidDate: collectionDate,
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
  const handleToggleMode = (accountId: string) => {
    setEntries((prev) => {
      const curr = prev[accountId]?.mode || 'Cash';
      const nextMode: RdPaymentMode = curr === 'Cash' ? 'Online' : 'Cash';
      return {
        ...prev,
        [accountId]: {
          ...(prev[accountId] || {
            amount: 0,
            amountText: '0',
            status: 'unpaid',
            paidDate: collectionDate,
            remarks: '',
          }),
          mode: nextMode,
        },
      };
    });
  };

  // Batch action: Mark All Paid (Full Monthly Amount)
  const handleMarkAllFull = () => {
    const updated = { ...entries };
    sortedAccounts.forEach((acc) => {
      updated[acc.id] = {
        ...(updated[acc.id] || {}),
        amount: acc.monthly_amount,
        amountText: acc.monthly_amount.toString(),
        status: 'paid',
        paidDate: collectionDate,
        mode: updated[acc.id]?.mode || 'Cash',
        remarks: updated[acc.id]?.remarks || '',
      };
    });
    setEntries(updated);
    setBannerMsg({
      type: 'info',
      text: `⚡ Filled all ${sortedAccounts.length} accounts with their agreed monthly deposit!`,
    });
  };

  // Batch action: Fill custom amount for all
  const handleApplyCustomFill = () => {
    const num = parseFloat(customFillAmount);
    if (isNaN(num) || num < 0) {
      alert('Please enter a valid amount.');
      return;
    }
    const updated = { ...entries };
    sortedAccounts.forEach((acc) => {
      let st: RdInstallmentStatus = 'unpaid';
      if (num >= acc.monthly_amount && acc.monthly_amount > 0) st = 'paid';
      else if (num > 0) st = 'partial';

      updated[acc.id] = {
        ...(updated[acc.id] || {}),
        amount: num,
        amountText: num.toString(),
        status: st,
        paidDate: collectionDate,
      };
    });
    setEntries(updated);
    setBannerMsg({
      type: 'info',
      text: `Applied ₹ ${num} to all ${sortedAccounts.length} accounts for ${currentMonthMeta.monthLabel}.`,
    });
  };

  // Batch action: Clear All to 0
  const handleClearAll = () => {
    const updated = { ...entries };
    sortedAccounts.forEach((acc) => {
      updated[acc.id] = {
        ...(updated[acc.id] || {}),
        amount: 0,
        amountText: '0',
        status: 'unpaid',
        paidDate: collectionDate,
        mode: updated[acc.id]?.mode || 'Cash',
        remarks: '',
      };
    });
    setEntries(updated);
    setBannerMsg({
      type: 'info',
      text: `Cleared all amounts for ${currentMonthMeta.monthLabel}.`,
    });
  };

  // Batch action: Set all Cash or Online
  const handleSetAllMode = (mode: RdPaymentMode) => {
    const updated = { ...entries };
    sortedAccounts.forEach((acc) => {
      if (updated[acc.id]) {
        updated[acc.id] = { ...updated[acc.id], mode };
      }
    });
    setEntries(updated);
  };

  // Filtered accounts list
  const lowerSearch = searchTerm.toLowerCase();
  const filteredList = sortedAccounts.filter((acc) => {
    if (!lowerSearch) return true;
    return (
      acc.account_number.toLowerCase().includes(lowerSearch) ||
      acc.member_name.toLowerCase().includes(lowerSearch) ||
      (acc.phone && acc.phone.includes(lowerSearch))
    );
  });

  // Totals for this month
  const monthTotals = useMemo(() => {
    let collected = 0;
    let expected = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    sortedAccounts.forEach((acc) => {
      expected += acc.monthly_amount;
      const row = entries[acc.id];
      const amt = Number(row?.amount || 0);
      collected += amt;

      if (amt >= acc.monthly_amount && acc.monthly_amount > 0) {
        paidCount++;
      } else if (amt > 0) {
        partialCount++;
      } else {
        unpaidCount++;
      }
    });

    return { collected, expected, paidCount, partialCount, unpaidCount };
  }, [sortedAccounts, entries]);

  // Execute Save
  const executeSave = async () => {
    const itemsToSave: Omit<RdInstallment, 'id' | 'updated_at'>[] = sortedAccounts.map((acc) => {
      const row = entries[acc.id] || {
        amount: 0,
        status: 'unpaid',
        paidDate: collectionDate,
        mode: 'Cash',
        remarks: '',
      };

      return {
        rd_scheme_id: scheme.id,
        account_id: acc.id,
        month_number: currentMonth,
        month_label: currentMonthMeta.monthLabel,
        due_date: currentMonthMeta.dueDate,
        paid_date: row.paidDate || collectionDate,
        amount_due: acc.monthly_amount,
        amount_paid: Number(row.amount || 0),
        penalty_amount: 0,
        status: row.status || 'unpaid',
        mode: row.mode || 'Cash',
        remarks: row.remarks || '',
      };
    });

    await onBatchSaveInstallments(itemsToSave);
  };

  // Handle Save and Close
  const handleSaveAndClose = async () => {
    try {
      setIsSaving(true);
      await executeSave();
      onClose();
    } catch (err: any) {
      alert('Error saving RD installments: ' + (err?.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Save and Next Month
  const handleSaveAndNextMonth = async () => {
    try {
      setIsSaving(true);
      await executeSave();

      if (currentMonth < scheme.tenure_months) {
        const nextM = currentMonth + 1;
        setBannerMsg({
          type: 'success',
          text: `✓ ${currentMonthMeta.monthLabel} saved! Now editing Month ${nextM}.`,
        });
        setCurrentMonth(nextM);
      } else {
        setBannerMsg({
          type: 'success',
          text: `✓ Final Month (${currentMonthMeta.monthLabel}) saved successfully!`,
        });
      }
    } catch (err: any) {
      alert('Error saving RD installments: ' + (err?.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, currentIndex: number) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextAcc = filteredList[currentIndex + 1];
      if (nextAcc && inputRefs.current[nextAcc.id]) {
        inputRefs.current[nextAcc.id]?.focus();
        inputRefs.current[nextAcc.id]?.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevAcc = filteredList[currentIndex - 1];
      if (prevAcc && inputRefs.current[prevAcc.id]) {
        inputRefs.current[prevAcc.id]?.focus();
        inputRefs.current[prevAcc.id]?.select();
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
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
          overflow: 'hidden',
          border: '1px solid #CBD5E1',
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            padding: '14px 20px',
            background: 'linear-gradient(135deg, #047857 0%, #065F46 100%)',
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
                <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                  Quick RD Monthly Entry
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
                  ⚡ {currentMonthMeta.monthLabel}
                </span>
              </div>
              <p style={{ fontSize: '12px', color: '#A7F3D0', margin: '2px 0 0 0' }}>
                Batch record monthly installments for {scheme.name}. Press <kbd style={{ background: 'rgba(0,0,0,0.25)', padding: '1px 4px', borderRadius: '3px' }}>Enter</kbd> or <kbd style={{ background: 'rgba(0,0,0,0.25)', padding: '1px 4px', borderRadius: '3px' }}>↓</kbd> to jump down.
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
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Banner Alert */}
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

        {/* Month Selector & Date Toolbar */}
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
          {/* Month Selector Navigator */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={() => setCurrentMonth((prev) => Math.max(1, prev - 1))}
              disabled={currentMonth <= 1 || isSaving}
              className="btn-secondary"
              style={{ padding: '5px 8px', fontSize: '12px' }}
            >
              <ChevronLeft size={14} /> Prev
            </button>

            <select
              value={currentMonth}
              disabled={isSaving}
              onChange={(e) => setCurrentMonth(parseInt(e.target.value))}
              style={{
                background: '#FFFFFF',
                border: '1.5px solid #047857',
                borderRadius: '4px',
                padding: '6px 12px',
                fontSize: '13px',
                fontWeight: 700,
                color: '#047857',
                cursor: 'pointer',
                outline: 'none',
              }}
            >
              {monthMetaList.map((m) => (
                <option key={m.monthNumber} value={m.monthNumber}>
                  Month {m.monthNumber} ({m.monthLabel})
                </option>
              ))}
            </select>

            <button
              onClick={() => setCurrentMonth((prev) => Math.min(scheme.tenure_months, prev + 1))}
              disabled={currentMonth >= scheme.tenure_months || isSaving}
              className="btn-secondary"
              style={{ padding: '5px 8px', fontSize: '12px' }}
            >
              Next <ChevronRight size={14} />
            </button>
          </div>

          {/* Collection Date Picker */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Calendar size={13} color="#047857" /> Collection Date:
            </label>
            <input
              type="date"
              disabled={isSaving}
              value={collectionDate}
              onChange={(e) => {
                const newVal = e.target.value;
                setCollectionDate(newVal);
                setEntries((prev) => {
                  const copy = { ...prev };
                  Object.keys(copy).forEach((k) => {
                    copy[k] = { ...copy[k], paidDate: newVal };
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
              <span>Collected: <strong>{formatINR(monthTotals.collected)}</strong></span>
              <span style={{ color: '#94A3B8' }}>/</span>
              <span style={{ color: '#64748B' }}>Exp: {formatINR(monthTotals.expected)}</span>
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
          {/* Account Search filter */}
          <div style={{ position: 'relative', width: '200px' }}>
            <Search size={13} color="#94A3B8" style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Filter account..."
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
                background: '#047857',
                borderColor: '#065F46',
              }}
              title="Fill all accounts with their agreed monthly deposit amount"
            >
              <Zap size={12} color="#FDE047" /> Mark All Paid (Full Monthly Amount)
            </button>

            {/* Custom Amount Fill */}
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
                title="Apply custom amount to all accounts"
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
            >
              All Cash
            </button>

            <button
              type="button"
              onClick={() => handleSetAllMode('Online')}
              disabled={isSaving}
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '5px 8px', color: '#1E40AF' }}
            >
              All Online
            </button>

            <button
              type="button"
              onClick={handleClearAll}
              disabled={isSaving}
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '5px 8px', color: '#991B1B' }}
            >
              <RotateCcw size={11} /> Clear All
            </button>
          </div>
        </div>

        {/* Member Installment Sheet (Scrollable) */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead style={{ position: 'sticky', top: 0, background: '#F1F5F9', zIndex: 10, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
              <tr style={{ color: '#475569', textAlign: 'left', borderBottom: '1px solid #CBD5E1' }}>
                <th style={{ padding: '8px 14px', width: '90px' }}>A/C No.</th>
                <th style={{ padding: '8px 14px' }}>Member Name</th>
                <th style={{ padding: '8px 14px', width: '110px', textAlign: 'right' }}>Agreed / Mo</th>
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
                    {sortedAccounts.length === 0
                      ? 'No RD accounts in this scheme. Please add accounts first!'
                      : 'No accounts match the search term.'}
                  </td>
                </tr>
              ) : (
                filteredList.map((acc, index) => {
                  const row = entries[acc.id] || {
                    amount: 0,
                    amountText: '0',
                    status: 'unpaid',
                    paidDate: collectionDate,
                    mode: 'Cash',
                    remarks: '',
                  };

                  const isFull = row.amount >= acc.monthly_amount && acc.monthly_amount > 0;
                  const isPartial = row.amount > 0 && row.amount < acc.monthly_amount;

                  return (
                    <tr
                      key={acc.id}
                      style={{
                        borderBottom: '1px solid #E2E8F0',
                        background: isFull ? '#F0FDF4' : isPartial ? '#FFFBEB' : '#FFFFFF',
                      }}
                    >
                      {/* A/C Number */}
                      <td style={{ padding: '8px 14px' }}>
                        <span
                          className="tabular-numbers"
                          style={{
                            fontWeight: 700,
                            color: '#047857',
                            background: '#ECFDF5',
                            border: '1px solid #A7F3D0',
                            padding: '1px 6px',
                            borderRadius: '3px',
                            fontSize: '11px',
                          }}
                        >
                          {acc.account_number}
                        </span>
                      </td>

                      {/* Member Name */}
                      <td style={{ padding: '8px 14px' }}>
                        <div style={{ fontWeight: 600, color: '#1E293B' }}>{acc.member_name}</div>
                        {acc.phone && <div style={{ fontSize: '11px', color: '#64748B' }}>{acc.phone}</div>}
                      </td>

                      {/* Agreed / Mo */}
                      <td className="tabular-numbers" style={{ padding: '8px 14px', textAlign: 'right', fontWeight: 600, color: '#047857' }}>
                        {formatINR(acc.monthly_amount)}
                      </td>

                      {/* Amount Paid Input with Fast Shortcuts */}
                      <td style={{ padding: '6px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <div style={{ position: 'relative', flex: 1 }}>
                            <span style={{ position: 'absolute', left: '7px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', fontWeight: 700, color: isFull ? '#166534' : '#1E293B' }}>
                              ₹
                            </span>
                            <input
                              ref={(el) => { inputRefs.current[acc.id] = el; }}
                              type="text"
                              inputMode="decimal"
                              pattern="[0-9.]*"
                              autoComplete="off"
                              placeholder="0"
                              disabled={isSaving}
                              value={row.amountText !== undefined ? row.amountText : (row.amount > 0 ? String(row.amount) : '')}
                              onChange={(e) => handleAmountChange(acc.id, e.target.value)}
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

                          <button
                            type="button"
                            onClick={() => handleSetFull(acc.id)}
                            disabled={isSaving}
                            style={{
                              background: isFull ? '#047857' : '#ECFDF5',
                              color: isFull ? '#FFFFFF' : '#047857',
                              border: `1px solid ${isFull ? '#047857' : '#A7F3D0'}`,
                              borderRadius: '3px',
                              padding: '4px 6px',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                            title={`Fill full agreed monthly deposit (${formatINR(acc.monthly_amount)})`}
                          >
                            Full
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSetZero(acc.id)}
                            disabled={isSaving}
                            style={{
                              background: '#F1F5F9',
                              color: '#64748B',
                              border: '1px solid #CBD5E1',
                              borderRadius: '3px',
                              padding: '4px 6px',
                              fontSize: '11px',
                              cursor: 'pointer',
                            }}
                            title="Reset to 0"
                          >
                            0
                          </button>
                        </div>
                      </td>

                      {/* Status Badge */}
                      <td style={{ padding: '8px 14px', textAlign: 'center' }}>
                        {isFull ? (
                          <span style={{ background: '#ECFDF5', color: '#166534', border: '1px solid #A7F3D0', borderRadius: '3px', padding: '2px 6px', fontSize: '11px', fontWeight: 700 }}>
                            ✓ Paid
                          </span>
                        ) : isPartial ? (
                          <span style={{ background: '#FFFBEB', color: '#92400E', border: '1px solid #FDE68A', borderRadius: '3px', padding: '2px 6px', fontSize: '11px', fontWeight: 700 }}>
                            ~ Partial
                          </span>
                        ) : (
                          <span style={{ background: '#F1F5F9', color: '#64748B', border: '1px solid #CBD5E1', borderRadius: '3px', padding: '2px 6px', fontSize: '11px' }}>
                            — Unpaid
                          </span>
                        )}
                      </td>

                      {/* Payment Mode */}
                      <td style={{ padding: '8px 14px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleMode(acc.id)}
                          disabled={isSaving}
                          style={{
                            background: row.mode === 'Online' ? '#EFF6FF' : '#F8FAFC',
                            color: row.mode === 'Online' ? '#1E40AF' : '#334155',
                            border: `1px solid ${row.mode === 'Online' ? '#BFDBFE' : '#CBD5E1'}`,
                            borderRadius: '3px',
                            padding: '3px 8px',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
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
                              [acc.id]: {
                                ...(prev[acc.id] || {
                                  amount: 0,
                                  amountText: '0',
                                  status: 'unpaid',
                                  paidDate: collectionDate,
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
          {/* Left summary */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13px' }}>
            <div>
              <span style={{ color: '#64748B' }}>Total Paid Accounts: </span>
              <strong style={{ color: '#166534' }}>
                {monthTotals.paidCount} of {sortedAccounts.length}
              </strong>
              {monthTotals.partialCount > 0 && (
                <span style={{ color: '#92400E', marginLeft: '6px' }}>
                  ({monthTotals.partialCount} partial)
                </span>
              )}
            </div>

            <div style={{ height: '18px', width: '1px', background: '#CBD5E1' }} />

            <div>
              <span style={{ color: '#64748B' }}>{currentMonthMeta.monthLabel} Collection: </span>
              <strong className="tabular-numbers" style={{ fontSize: '16px', color: '#166534' }}>
                {formatINR(monthTotals.collected)}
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

            {currentMonth < scheme.tenure_months && (
              <button
                type="button"
                onClick={handleSaveAndNextMonth}
                disabled={isSaving}
                className="btn-secondary"
                style={{
                  padding: '7px 14px',
                  fontSize: '12px',
                  color: '#047857',
                  borderColor: '#A7F3D0',
                  background: '#ECFDF5',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
                title="Save this month and advance immediately to next month"
              >
                <ArrowRight size={13} />
                {isSaving ? 'Saving...' : 'Save & Next Month →'}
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
                background: '#047857',
                borderColor: '#065F46',
              }}
              title="Save all entries for this month and close"
            >
              <CheckCircle2 size={15} />
              {isSaving ? 'Saving...' : '✓ Save & Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
