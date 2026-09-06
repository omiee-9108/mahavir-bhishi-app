import React, { useState, useMemo } from 'react';
import { RdScheme, RdAccount, RdInstallment, RdPaymentMode } from '../../../types';
import {
  Zap,
  Search,
  CheckCircle2,
  Calendar,
  BookOpen,
  Coins,
  X,
  Plus,
} from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { generateMonthLabels } from '../../utils/rdCalculations';
import { RdQuickEntryModal } from './RdQuickEntryModal';
import { getTodayDate } from '../../utils/date';

interface RdRegisterGridProps {
  scheme: RdScheme;
  accounts: RdAccount[];
  installmentMatrix: Map<string, RdInstallment>;
  accountTotals: Record<string, number>;
  monthTotals: Record<number, number>;
  grandTotalCollected: number;
  grandExpectedPrincipal: number;
  onSaveInstallment: (data: Omit<RdInstallment, 'id' | 'updated_at'>) => Promise<any>;
  onBatchSaveInstallments: (items: Omit<RdInstallment, 'id' | 'updated_at'>[]) => Promise<any>;
  onOpenPassbook: (account: RdAccount) => void;
  onOpenSettlement: (account: RdAccount) => void;
  onSwitchToAccounts?: () => void;
}

export const RdRegisterGrid: React.FC<RdRegisterGridProps> = ({
  scheme,
  accounts,
  installmentMatrix,
  accountTotals,
  monthTotals,
  grandTotalCollected,
  grandExpectedPrincipal,
  onSaveInstallment,
  onBatchSaveInstallments,
  onOpenPassbook,
  onOpenSettlement,
  onSwitchToAccounts,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [quickEntryMonth, setQuickEntryMonth] = useState<number>(1);
  const [isQuickEntryOpen, setIsQuickEntryOpen] = useState(false);

  // Single cell editor state
  const [editingCell, setEditingCell] = useState<{
    account: RdAccount;
    monthNumber: number;
    monthLabel: string;
    dueDate: string;
    currentAmount: number;
    currentMode: RdPaymentMode;
    currentRemarks: string;
  } | null>(null);
  const [cellInputAmount, setCellInputAmount] = useState('');
  const [cellInputMode, setCellInputMode] = useState<RdPaymentMode>('Cash');
  const [cellInputRemarks, setCellInputRemarks] = useState('');
  const [isCellSaving, setIsCellSaving] = useState(false);

  // Maximum tenure across all accounts in this scheme (min 12 months)
  const maxTenure = useMemo(() => {
    const accTenures = accounts.map((a) => a.tenure_months || 12);
    const sTenure = scheme.tenure_months >= 12 ? scheme.tenure_months : 12;
    return Math.max(sTenure, ...(accTenures.length > 0 ? accTenures : [12]));
  }, [scheme.tenure_months, accounts]);

  // Month labels meta up to max tenure
  const months = useMemo(() => {
    return generateMonthLabels(scheme.start_date, maxTenure);
  }, [scheme.start_date, maxTenure]);

  // Sorted accounts
  const sortedAccounts = useMemo(() => {
    return [...accounts].sort((a, b) => a.account_number.localeCompare(b.account_number));
  }, [accounts]);

  // Filtered accounts
  const filteredAccounts = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return sortedAccounts.filter(
      (a) =>
        a.account_number.toLowerCase().includes(term) ||
        a.member_name.toLowerCase().includes(term) ||
        (a.phone && a.phone.includes(term))
    );
  }, [sortedAccounts, searchTerm]);

  // Open single cell editor
  const handleCellClick = (account: RdAccount, monthNumber: number, monthLabel: string, dueDate: string) => {
    const existing = installmentMatrix.get(`${account.id}_${monthNumber}`);
    const amt = existing ? existing.amount_paid : 0;
    setEditingCell({
      account,
      monthNumber,
      monthLabel,
      dueDate,
      currentAmount: amt,
      currentMode: existing?.mode || 'Cash',
      currentRemarks: existing?.remarks || '',
    });
    setCellInputAmount(amt > 0 ? amt.toString() : account.monthly_amount.toString());
    setCellInputMode(existing?.mode || 'Cash');
    setCellInputRemarks(existing?.remarks || '');
  };

  // Save single cell editor
  const handleSaveCell = async () => {
    if (!editingCell) return;
    try {
      setIsCellSaving(true);
      const amt = parseFloat(cellInputAmount) || 0;
      const target = editingCell.account.monthly_amount;
      const status = amt >= target && target > 0 ? 'paid' : amt > 0 ? 'partial' : 'unpaid';

      await onSaveInstallment({
        rd_scheme_id: scheme.id,
        account_id: editingCell.account.id,
        month_number: editingCell.monthNumber,
        month_label: editingCell.monthLabel,
        due_date: editingCell.dueDate,
        paid_date: getTodayDate(),
        amount_due: target,
        amount_paid: amt,
        penalty_amount: 0,
        status,
        mode: cellInputMode,
        remarks: cellInputRemarks,
      });
      setEditingCell(null);
    } catch (err: any) {
      alert('Error saving installment: ' + (err?.message || err));
    } finally {
      setIsCellSaving(false);
    }
  };

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: '#F8FAFC' }}>
      {/* Control Bar */}
      <div
        className="no-print"
        style={{
          padding: '10px 20px',
          background: '#FFFFFF',
          borderBottom: '1px solid #CBD5E1',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {/* Search */}
          <div style={{ position: 'relative', width: '220px' }}>
            <Search size={14} color="#94A3B8" style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Search account #, name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '5px 8px 5px 28px',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                fontSize: '12px',
              }}
            />
          </div>

          {/* Status Badges Legend */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: '#64748B' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ background: '#ECFDF5', color: '#166534', border: '1px solid #A7F3D0', padding: '1px 5px', borderRadius: '3px', fontWeight: 600, fontSize: '10px' }}>
                ✓ Paid
              </span>
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ background: '#FFFBEB', color: '#92400E', border: '1px solid #FDE68A', padding: '1px 5px', borderRadius: '3px', fontWeight: 600, fontSize: '10px' }}>
                ~ Partial
              </span>
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ background: '#F1F5F9', color: '#64748B', border: '1px solid #CBD5E1', padding: '1px 5px', borderRadius: '3px', fontWeight: 600, fontSize: '10px' }}>
                — Due
              </span>
            </span>

            {/* Quick Entry Button */}
            <button
              onClick={() => {
                setQuickEntryMonth(1);
                setIsQuickEntryOpen(true);
              }}
              className="btn-primary"
              style={{
                fontSize: '11px',
                padding: '5px 12px',
                background: '#047857',
                borderColor: '#065F46',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                fontWeight: 700,
                marginLeft: '8px',
              }}
              title="Rapid month-by-month installment entry"
            >
              <Zap size={13} color="#FDE047" /> Quick Entry
            </button>
          </div>
        </div>

        {/* Totals Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '4px 12px', textAlign: 'right' }}>
            <div style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>
              Total RD Collected
            </div>
            <div className="tabular-numbers" style={{ fontSize: '14px', fontWeight: 800, color: '#047857' }}>
              {formatINR(grandTotalCollected)}
            </div>
          </div>

          <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '4px 12px', textAlign: 'right' }}>
            <div style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>
              Target Principal
            </div>
            <div className="tabular-numbers" style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B' }}>
              {formatINR(grandExpectedPrincipal)}
            </div>
          </div>
        </div>
      </div>

      {/* Grid Container (Scrollable) */}
      <div className="register-container" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        <table className="register-table">
          <thead>
            <tr>
              {/* Sticky Col 1: Account Number */}
              <th
                className="sticky-col sticky-col-1"
                style={{ width: '85px', minWidth: '85px', background: '#F8FAFC', color: '#047857', fontWeight: 700 }}
              >
                A/C No.
              </th>

              {/* Sticky Col 2: Member Name */}
              <th
                className="sticky-col sticky-col-2"
                style={{ width: '170px', minWidth: '170px', background: '#F8FAFC' }}
              >
                Member Name
              </th>

              {/* Sticky Col 3: Monthly Commitment */}
              <th
                className="sticky-col sticky-col-3"
                style={{ width: '105px', minWidth: '105px', textAlign: 'right', background: '#F8FAFC' }}
              >
                Deposit / Mo
              </th>

              {/* Month Columns */}
              {months.map((m) => (
                <th
                  key={m.monthNumber}
                  style={{
                    minWidth: '100px',
                    textAlign: 'center',
                    padding: '8px 6px',
                    background: '#FFFFFF',
                    borderLeft: '1px solid #E2E8F0',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                    <span style={{ fontWeight: 700, color: '#1E293B', fontSize: '12px' }}>
                      M{m.monthNumber}
                    </span>
                    <span style={{ fontSize: '10px', color: '#64748B' }}>
                      {m.monthLabel}
                    </span>
                    <button
                      className="no-print"
                      onClick={() => {
                        setQuickEntryMonth(m.monthNumber);
                        setIsQuickEntryOpen(true);
                      }}
                      title={`Quick Entry for ${m.monthLabel}`}
                      style={{
                        background: '#ECFDF5',
                        border: '1px solid #A7F3D0',
                        color: '#047857',
                        borderRadius: '3px',
                        padding: '1px 5px',
                        fontSize: '9px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '2px',
                        marginTop: '2px',
                      }}
                    >
                      <Zap size={9} /> Quick
                    </button>
                  </div>
                </th>
              ))}

              {/* Trailing summary columns */}
              <th style={{ minWidth: '110px', background: '#E9ECEF', color: '#1E293B', fontWeight: 700, textAlign: 'right' }}>
                Total Paid
              </th>
              <th style={{ minWidth: '100px', background: '#E9ECEF', color: '#475569', textAlign: 'right' }}>
                Remaining
              </th>
              <th style={{ minWidth: '120px', background: '#E9ECEF', textAlign: 'center' }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredAccounts.length === 0 ? (
              <tr>
                <td colSpan={months.length + 6} style={{ textAlign: 'center', padding: '50px 20px', color: '#64748B' }}>
                  {accounts.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '15px', fontWeight: 700, color: '#334155' }}>
                        No RD accounts added in this scheme yet
                      </span>
                      <span style={{ fontSize: '12px', color: '#64748B', maxWidth: '400px' }}>
                        Switch to Account Holders to open accounts with custom deposit amounts, tenure duration (1–5 yrs), and manual admin interest.
                      </span>
                      {onSwitchToAccounts && (
                        <button
                          type="button"
                          onClick={onSwitchToAccounts}
                          className="btn-primary"
                          style={{
                            padding: '8px 18px',
                            fontSize: '13px',
                            background: '#047857',
                            borderColor: '#065F46',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            marginTop: '6px',
                          }}
                        >
                          <Plus size={15} /> Open First RD Account
                        </button>
                      )}
                    </div>
                  ) : (
                    'No accounts match the search term.'
                  )}
                </td>
              </tr>
            ) : (
              filteredAccounts.map((acc) => {
                const accTenure = acc.tenure_months >= 12 ? acc.tenure_months : scheme.tenure_months >= 12 ? scheme.tenure_months : 12;
                const totalPaid = accountTotals[acc.id] || 0;
                const totalTarget = acc.monthly_amount * accTenure;
                const remaining = Math.max(0, totalTarget - totalPaid);

                return (
                  <tr key={acc.id}>
                    {/* Sticky Col 1: Account # */}
                    <td className="sticky-col sticky-col-1" style={{ textAlign: 'center' }}>
                      <span className="tabular-numbers" style={{ fontWeight: 700, color: '#047857', fontSize: '11px' }}>
                        {acc.account_number}
                      </span>
                    </td>

                    {/* Sticky Col 2: Name */}
                    <td className="sticky-col sticky-col-2">
                      <div style={{ fontWeight: 600, color: '#1E293B' }}>{acc.member_name}</div>
                      {acc.phone && <div style={{ fontSize: '10px', color: '#64748B' }}>{acc.phone}</div>}
                    </td>

                    {/* Sticky Col 3: Deposit Amount */}
                    <td className="sticky-col sticky-col-3 tabular-numbers" style={{ textAlign: 'right', fontWeight: 600, color: '#047857' }}>
                      {formatINR(acc.monthly_amount)}
                    </td>

                    {/* Month Cells */}
                    {months.map((m) => {
                      if (m.monthNumber > accTenure) {
                        return (
                          <td
                            key={m.monthNumber}
                            style={{
                              textAlign: 'center',
                              background: '#F8FAFC',
                              borderLeft: '1px solid #E2E8F0',
                              padding: '6px 8px',
                              color: '#CBD5E1',
                              fontSize: '11px',
                            }}
                            title={`${acc.member_name} RD deposit duration is ${accTenure} months.`}
                          >
                            —
                          </td>
                        );
                      }

                      const inst = installmentMatrix.get(`${acc.id}_${m.monthNumber}`);
                      const amt = inst ? inst.amount_paid : 0;
                      const isPaid = inst?.status === 'paid' || amt >= acc.monthly_amount;
                      const isPartial = amt > 0 && amt < acc.monthly_amount;

                      return (
                        <td
                          key={m.monthNumber}
                          onClick={() => handleCellClick(acc, m.monthNumber, m.monthLabel, m.dueDate)}
                          style={{
                            textAlign: 'right',
                            cursor: 'pointer',
                            background: isPaid ? '#F0FDF4' : isPartial ? '#FFFBEB' : '#FFFFFF',
                            borderLeft: '1px solid #E2E8F0',
                            padding: '6px 8px',
                          }}
                          title={`Click to edit Month ${m.monthNumber} (${m.monthLabel}) for ${acc.member_name}`}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '1px' }}>
                            <span
                              className="tabular-numbers"
                              style={{
                                fontWeight: amt > 0 ? 700 : 400,
                                color: isPaid ? '#166534' : isPartial ? '#92400E' : '#94A3B8',
                                fontSize: '12px',
                              }}
                            >
                              {amt > 0 ? formatINR(amt) : '—'}
                            </span>
                            {isPaid && (
                              <span style={{ fontSize: '9px', color: '#166534', fontWeight: 600 }}>
                                {inst?.mode === 'Online' ? '🌐 UPI' : '✓ Paid'}
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}

                    {/* Total Paid */}
                    <td className="tabular-numbers" style={{ textAlign: 'right', fontWeight: 700, color: '#047857', background: '#F8FAFC' }}>
                      {formatINR(totalPaid)}
                    </td>

                    {/* Remaining */}
                    <td className="tabular-numbers" style={{ textAlign: 'right', color: remaining === 0 ? '#166534' : '#64748B', fontWeight: remaining === 0 ? 700 : 400, background: '#F8FAFC' }}>
                      {remaining === 0 ? '✓ Cleared' : formatINR(remaining)}
                    </td>

                    {/* Actions */}
                    <td style={{ textAlign: 'center', background: '#F8FAFC', padding: '4px' }}>
                      <div style={{ display: 'inline-flex', gap: '4px' }}>
                        <button
                          onClick={() => onOpenPassbook(acc)}
                          className="btn-secondary"
                          style={{ padding: '3px 6px', fontSize: '10px', color: '#047857', borderColor: '#A7F3D0', background: '#ECFDF5' }}
                          title="Passbook"
                        >
                          <BookOpen size={11} /> Passbook
                        </button>
                        <button
                          onClick={() => onOpenSettlement(acc)}
                          className="btn-secondary"
                          style={{ padding: '3px 6px', fontSize: '10px', color: '#1E40AF', borderColor: '#BFDBFE', background: '#EFF6FF' }}
                          title="Settlement"
                        >
                          <Coins size={11} /> Settle
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Sticky Footer Total Row */}
          <tfoot>
            <tr style={{ background: '#F1F5F9', borderTop: '2px solid #CBD5E1', fontWeight: 700 }}>
              <td className="sticky-col sticky-col-1" style={{ textAlign: 'center', color: '#475569' }}>
                TOTAL
              </td>
              <td className="sticky-col sticky-col-2" style={{ color: '#475569' }}>
                {accounts.length} Accounts
              </td>
              <td className="sticky-col sticky-col-3 tabular-numbers" style={{ textAlign: 'right', color: '#047857' }}>
                {formatINR(accounts.reduce((sum, a) => sum + a.monthly_amount, 0))} / mo
              </td>

              {/* Monthly Totals */}
              {months.map((m) => {
                const totalThisMonth = monthTotals[m.monthNumber] || 0;
                return (
                  <td
                    key={m.monthNumber}
                    className="tabular-numbers"
                    style={{
                      textAlign: 'right',
                      padding: '8px 8px',
                      borderLeft: '1px solid #CBD5E1',
                      color: totalThisMonth > 0 ? '#047857' : '#94A3B8',
                      fontWeight: 700,
                      fontSize: '12px',
                    }}
                  >
                    {totalThisMonth > 0 ? formatINR(totalThisMonth) : '—'}
                  </td>
                );
              })}

              <td className="tabular-numbers" style={{ textAlign: 'right', fontSize: '13px', color: '#047857' }}>
                {formatINR(grandTotalCollected)}
              </td>
              <td className="tabular-numbers" style={{ textAlign: 'right', color: '#64748B' }}>
                {formatINR(Math.max(0, grandExpectedPrincipal - grandTotalCollected))}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Single Cell Quick Edit Modal */}
      {editingCell && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isCellSaving) setEditingCell(null);
          }}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '8px',
              width: '100%',
              maxWidth: '380px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
              overflow: 'hidden',
              border: '1px solid #CBD5E1',
            }}
          >
            <div
              style={{
                padding: '12px 16px',
                background: 'linear-gradient(135deg, #047857 0%, #065F46 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>
                  {editingCell.monthLabel} Installment
                </h4>
                <div style={{ fontSize: '11px', color: '#A7F3D0' }}>
                  {editingCell.account.account_number} — {editingCell.account.member_name}
                </div>
              </div>
              <button
                onClick={() => setEditingCell(null)}
                style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer', padding: '4px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '16px' }}>
              <div style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#64748B', marginBottom: '4px' }}>
                  <span>Agreed Monthly:</span>
                  <strong>{formatINR(editingCell.account.monthly_amount)}</strong>
                </div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Amount Paid (₹)
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9.]*"
                    autoComplete="off"
                    autoFocus
                    placeholder="0"
                    value={cellInputAmount}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9.]/g, '');
                      const parts = clean.split('.');
                      setCellInputAmount(parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean);
                    }}
                    onFocus={(e) => e.target.select()}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      border: '1.5px solid #047857',
                      borderRadius: '4px',
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#047857',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setCellInputAmount(editingCell.account.monthly_amount.toString())}
                    className="btn-secondary"
                    style={{ fontSize: '11px', padding: '6px 8px', color: '#047857' }}
                  >
                    Full
                  </button>
                  <button
                    type="button"
                    onClick={() => setCellInputAmount('0')}
                    className="btn-secondary"
                    style={{ fontSize: '11px', padding: '6px 8px' }}
                  >
                    0
                  </button>
                </div>
              </div>

              {/* Payment Mode */}
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Payment Mode
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {(['Cash', 'Online', 'Cheque'] as RdPaymentMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCellInputMode(mode)}
                      style={{
                        flex: 1,
                        padding: '6px',
                        fontSize: '12px',
                        borderRadius: '4px',
                        border: `1px solid ${cellInputMode === mode ? '#047857' : '#CBD5E1'}`,
                        background: cellInputMode === mode ? '#ECFDF5' : '#FFFFFF',
                        color: cellInputMode === mode ? '#047857' : '#475569',
                        fontWeight: cellInputMode === mode ? 700 : 500,
                        cursor: 'pointer',
                      }}
                    >
                      {mode === 'Online' ? '🌐 Online' : mode === 'Cash' ? '💵 Cash' : '🏦 Cheque'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Note */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Remarks / Note
                </label>
                <input
                  type="text"
                  placeholder="Optional reference"
                  value={cellInputRemarks}
                  onChange={(e) => setCellInputRemarks(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    fontSize: '12px',
                  }}
                />
              </div>

              {/* Action buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setEditingCell(null)}
                  disabled={isCellSaving}
                  className="btn-secondary"
                  style={{ padding: '6px 14px', fontSize: '12px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveCell}
                  disabled={isCellSaving}
                  className="btn-primary"
                  style={{
                    padding: '6px 16px',
                    fontSize: '12px',
                    background: '#047857',
                    borderColor: '#065F46',
                    fontWeight: 700,
                  }}
                >
                  {isCellSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Batch Entry Modal */}
      {isQuickEntryOpen && (
        <RdQuickEntryModal
          isOpen={isQuickEntryOpen}
          onClose={() => setIsQuickEntryOpen(false)}
          scheme={scheme}
          accounts={accounts}
          initialMonthNumber={quickEntryMonth}
          installmentMatrix={installmentMatrix}
          onBatchSaveInstallments={onBatchSaveInstallments}
        />
      )}
    </div>
  );
};
