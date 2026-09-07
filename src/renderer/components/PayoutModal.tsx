import React, { useState, useEffect, useMemo } from 'react';
import { Scheme, Member, Payout, PayoutStatus } from '../../types';
import {
  Coins,
  CheckCircle,
  Trash2,
  Receipt,
} from 'lucide-react';
import { formatINR, parseAmount } from '../utils/currency';
import { getTodayDate, formatDate } from '../utils/date';

interface PayoutModalProps {
  scheme: Scheme;
  members: Member[];
  payouts: Payout[];
  rowTotals: Record<string, number>;
  selectedMember?: Member | null;
  onSelectMember?: (member: Member | null) => void;
  onSavePayout: (data: Omit<Payout, 'id' | 'updated_at'>) => Promise<any>;
  onDeletePayout: (id: string) => Promise<any>;
}

export const PayoutModal: React.FC<PayoutModalProps> = ({
  scheme,
  members,
  payouts,
  rowTotals,
  selectedMember: propMember,
  onSelectMember,
  onSavePayout,
  onDeletePayout,
}) => {
  const [selectedMemberId, setSelectedMemberId] = useState<string>(() => {
    if (propMember) return propMember.id;
    if (members.length > 0) return members[0].id;
    return '';
  });
  const [baseAmount, setBaseAmount] = useState<number>(0);
  const [adminFee, setAdminFee] = useState<number>(0);
  const [interestPercent, setInterestPercent] = useState<number>(0);
  const [payoutDate, setPayoutDate] = useState<string>(getTodayDate());
  const [status, setStatus] = useState<PayoutStatus>('given');
  const [notes, setNotes] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  // Track propMember so we only sync when propMember changes externally
  const prevPropMemberIdRef = React.useRef<string | undefined>(propMember?.id);

  useEffect(() => {
    if (propMember && propMember.id !== prevPropMemberIdRef.current) {
      setSelectedMemberId(propMember.id);
      prevPropMemberIdRef.current = propMember.id;
    }
  }, [propMember]);

  useEffect(() => {
    if (members.length > 0 && !selectedMemberId) {
      setSelectedMemberId(members[0].id);
    }
  }, [members, selectedMemberId]);

  const handleSelectMemberId = (id: string) => {
    setSelectedMemberId(id);
    const m = members.find((item) => item.id === id) || null;
    if (onSelectMember) {
      onSelectMember(m);
    }
  };

  const activeMember = useMemo(() => {
    return members.find((m) => m.id === selectedMemberId) || null;
  }, [members, selectedMemberId]);

  const existingPayout = useMemo(() => {
    if (!activeMember) return null;
    return payouts.find((p) => p.member_id === activeMember.id) || null;
  }, [payouts, activeMember]);

  const memberContributedSoFar = useMemo(() => {
    if (!activeMember) return 0;
    return rowTotals[activeMember.id] || 0;
  }, [activeMember, rowTotals]);

  // 1 week money kept as admin fee
  const oneWeekMoney = useMemo(() => {
    if (!activeMember) return 0;
    if (activeMember.weekly_commitment && activeMember.weekly_commitment > 0) {
      return activeMember.weekly_commitment;
    }
    if (scheme.contribution_amount && scheme.contribution_amount > 0) {
      return scheme.contribution_amount;
    }
    if (scheme.total_weeks > 0 && baseAmount > 0) {
      return Math.round(baseAmount / scheme.total_weeks);
    }
    return 0;
  }, [activeMember, scheme, baseAmount]);

  useEffect(() => {
    if (existingPayout) {
      setBaseAmount(existingPayout.total_paid_so_far);
      setAdminFee(existingPayout.admin_fee !== undefined ? existingPayout.admin_fee : oneWeekMoney);
      const netBase = Math.max(0, existingPayout.total_paid_so_far - (existingPayout.admin_fee !== undefined ? existingPayout.admin_fee : oneWeekMoney));
      if (existingPayout.interest_percentage !== undefined && existingPayout.interest_percentage > 0) {
        setInterestPercent(existingPayout.interest_percentage);
      } else if (netBase > 0) {
        setInterestPercent(parseFloat(((existingPayout.interest_amount / netBase) * 100).toFixed(2)));
      } else {
        setInterestPercent(0);
      }
      setPayoutDate(existingPayout.payout_date || getTodayDate());
      setStatus(existingPayout.status);
      setNotes(existingPayout.notes || '');
    } else if (activeMember) {
      const paid = rowTotals[activeMember.id] || 0;
      const rate = (activeMember.weekly_commitment && activeMember.weekly_commitment > 0) ? activeMember.weekly_commitment : (scheme.contribution_amount || 0);
      const target = rate * scheme.total_weeks;
      setBaseAmount(paid > 0 ? paid : target);
      setAdminFee(rate);
      setInterestPercent(0);
      setPayoutDate(getTodayDate());
      setStatus('given');
      setNotes('');
    }
  }, [existingPayout, activeMember, rowTotals, scheme.total_weeks, scheme.contribution_amount, oneWeekMoney]);

  const sanitizedBaseAmount = Number.isFinite(baseAmount) ? Math.max(0, baseAmount) : 0;
  const sanitizedAdminFee = Number.isFinite(adminFee) ? Math.max(0, adminFee) : 0;
  const sanitizedInterestPercent = Number.isFinite(interestPercent) ? Math.max(0, interestPercent) : 0;

  // Interest calculated on (Principal / Base Amount - Admin Fee)
  const netPrincipalForInterest = Math.max(0, sanitizedBaseAmount - sanitizedAdminFee);

  const interestAmount = useMemo(() => {
    return Math.round((netPrincipalForInterest * sanitizedInterestPercent) / 100);
  }, [netPrincipalForInterest, sanitizedInterestPercent]);

  const finalPayoutAmount = useMemo(() => {
    return Math.max(0, sanitizedBaseAmount - sanitizedAdminFee + interestAmount);
  }, [sanitizedBaseAmount, sanitizedAdminFee, interestAmount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMember || isSaving) return;

    if (!Number.isFinite(sanitizedBaseAmount) || !Number.isFinite(finalPayoutAmount)) {
      alert('Please enter valid numeric amounts.');
      return;
    }

    try {
      setIsSaving(true);
      await onSavePayout({
        scheme_id: scheme.id,
        member_id: activeMember.id,
        turn_week: activeMember.turn_week,
        total_paid_so_far: sanitizedBaseAmount,
        interest_percentage: sanitizedInterestPercent,
        interest_amount: interestAmount,
        admin_fee: sanitizedAdminFee,
        final_payout_amount: finalPayoutAmount,
        payout_date: payoutDate,
        status,
        notes: notes.trim(),
      });
      alert(`Payout of ${formatINR(finalPayoutAmount)} (Base: ${formatINR(sanitizedBaseAmount)} - 1 Wk Fee: ${formatINR(sanitizedAdminFee)} + ${sanitizedInterestPercent}% Interest: ${formatINR(interestAmount)}) recorded for ${activeMember.name}!`);
    } catch (err: any) {
      alert('Error recording payout: ' + (err?.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to remove this payout record?')) {
      await onDeletePayout(id);
    }
  };

  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 24px' }}>
      <div style={{ marginBottom: '16px' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Coins size={20} color="#1E40AF" /> Member Payouts & Interest Disbursement
        </h2>
        <p style={{ fontSize: '13px', color: '#64748B', marginTop: '2px' }}>
          Total paid is read from the register. Enter the manual flat interest amount; the app sums the final payout.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '20px', alignItems: 'start' }}>
        {/* Left Side: Payout Entry Form */}
        <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Receipt size={16} color="#1E40AF" /> Disbursement Voucher
          </h3>

          <form onSubmit={handleSubmit}>
            {/* Member Selector */}
            <div style={{ marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>
                  Select Member (By Sr. No.) *
                </label>
                <span style={{ fontSize: '11px', color: '#64748B' }}>
                  {members.length} members enrolled
                </span>
              </div>

              <select
                value={selectedMemberId}
                onChange={(e) => handleSelectMemberId(e.target.value)}
                style={{
                  width: '100%',
                  background: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  padding: '7px 10px',
                  color: '#1E293B',
                  fontSize: '13px',
                  fontWeight: 600,
                  outline: 'none',
                }}
              >
                {[...members]
                  .sort((a, b) => (a.serial_number || a.turn_week || 0) - (b.serial_number || b.turn_week || 0))
                  .map((m) => {
                    const hasPayout = payouts.some((p) => p.member_id === m.id);
                    return (
                      <option key={m.id} value={m.id}>
                        Sr. #{m.serial_number || m.turn_week}: {m.name} {hasPayout ? '(✓ Disbursed)' : ''} (Paid: {formatINR(rowTotals[m.id] || 0)})
                      </option>
                    );
                  })}
              </select>
            </div>

            {/* Arithmetic Breakdown Ledger Card */}
            {activeMember && (
              <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '14px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '12px', color: '#64748B' }}>
                  <span>Serial Number:</span>
                  <strong style={{ color: '#1E293B' }}>#{activeMember.serial_number || activeMember.turn_week}</strong>
                </div>

                {/* 1. Base Amount Field */}
                <div style={{ marginBottom: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#166534' }}>
                      1. Principal / Base Amount (₹) *
                    </label>
                    <span style={{ fontSize: '11px', color: '#64748B' }}>
                      Paid so far: {formatINR(memberContributedSoFar)}
                    </span>
                  </div>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <span style={{ position: 'absolute', left: '10px', fontSize: '15px', fontWeight: 700, color: '#166534' }}>₹</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      pattern="[0-9.]*"
                      autoComplete="off"
                      required
                      className="tabular-numbers"
                      value={baseAmount === 0 ? '' : String(baseAmount)}
                      onChange={(e) => {
                        const clean = e.target.value.replace(/[^0-9.]/g, '');
                        const parts = clean.split('.');
                        const sanitized = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean;
                        setBaseAmount(parseFloat(sanitized) || 0);
                      }}
                      onFocus={(e) => e.target.select()}
                      placeholder="0"
                      style={{
                        width: '100%',
                        background: '#FFFFFF',
                        border: '2px solid #CBD5E1',
                        borderRadius: '4px',
                        padding: '8px 12px 8px 24px',
                        color: '#166534',
                        fontSize: '16px',
                        fontWeight: 700,
                      }}
                    />
                  </div>
                </div>

                <div style={{ borderTop: '1px dashed #CBD5E1', margin: '10px 0' }} />

                {/* 2. Admin Fees (1 Week Money) Deduction Field */}
                <div style={{ marginBottom: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#B91C1C' }}>
                      2. Admin Fee (1 Week Money Kept as Commission) (-)
                    </label>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        type="button"
                        onClick={() => setAdminFee(oneWeekMoney)}
                        style={{
                          padding: '1px 6px',
                          fontSize: '10px',
                          borderRadius: '3px',
                          border: '1px solid #FECACA',
                          background: '#FEF2F2',
                          color: '#B91C1C',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                        title="Set to standard 1 week contribution"
                      >
                        ✓ 1 Wk (₹{oneWeekMoney})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminFee(0)}
                        style={{
                          padding: '1px 6px',
                          fontSize: '10px',
                          borderRadius: '3px',
                          border: '1px solid #CBD5E1',
                          background: '#F8FAFC',
                          color: '#64748B',
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                        title="Waive admin fee"
                      >
                        ₹0 (Waive)
                      </button>
                    </div>
                  </div>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <span style={{ position: 'absolute', left: '10px', fontSize: '15px', fontWeight: 700, color: '#B91C1C' }}>- ₹</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      pattern="[0-9.]*"
                      autoComplete="off"
                      className="tabular-numbers"
                      value={adminFee === 0 ? '' : String(adminFee)}
                      onChange={(e) => {
                        const clean = e.target.value.replace(/[^0-9.]/g, '');
                        const parts = clean.split('.');
                        const sanitized = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean;
                        setAdminFee(parseFloat(sanitized) || 0);
                      }}
                      onFocus={(e) => e.target.select()}
                      placeholder="0"
                      style={{
                        width: '100%',
                        background: '#FFFFFF',
                        border: '2px solid #FCA5A5',
                        borderRadius: '4px',
                        padding: '8px 12px 8px 32px',
                        color: '#B91C1C',
                        fontSize: '16px',
                        fontWeight: 700,
                      }}
                    />
                  </div>
                  <div style={{ fontSize: '10px', color: '#64748B', marginTop: '3px' }}>
                    Standard 1 week contribution: <strong>{formatINR(oneWeekMoney)}</strong> (Deducted from final payout)
                  </div>
                </div>

                <div style={{ borderTop: '1px dashed #CBD5E1', margin: '10px 0' }} />

                {/* 3. Manual Percentage Interest Field */}
                <div style={{ marginBottom: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#92400E' }}>
                      3. Interest Rate (%) *
                    </label>
                    <span style={{ fontSize: '11px', color: '#64748B' }}>Typed by admin</span>
                  </div>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type="text"
                      inputMode="decimal"
                      pattern="[0-9.]*"
                      autoComplete="off"
                      className="tabular-numbers"
                      value={interestPercent === 0 ? '' : String(interestPercent)}
                      onChange={(e) => {
                        const clean = e.target.value.replace(/[^0-9.]/g, '');
                        const parts = clean.split('.');
                        const sanitized = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean;
                        setInterestPercent(parseFloat(sanitized) || 0);
                      }}
                      onFocus={(e) => e.target.select()}
                      placeholder="0"
                      style={{
                        width: '100%',
                        background: '#FFFFFF',
                        border: '2px solid #CBD5E1',
                        borderRadius: '4px',
                        padding: '8px 30px 8px 12px',
                        color: '#92400E',
                        fontSize: '16px',
                        fontWeight: 700,
                      }}
                    />
                    <span style={{ position: 'absolute', right: '12px', fontSize: '16px', fontWeight: 800, color: '#92400E' }}>
                      %
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '12px', background: '#FEF3C7', padding: '6px 10px', borderRadius: '4px', border: '1px solid #FDE68A' }}>
                    <span style={{ color: '#92400E', fontWeight: 600 }}>Calculated Interest in ₹:</span>
                    <strong className="tabular-numbers" style={{ color: '#92400E', fontSize: '14px' }}>
                      +{formatINR(interestAmount)} ({interestPercent}% of {formatINR(netPrincipalForInterest)})
                    </strong>
                  </div>
                </div>

                <div style={{ borderTop: '1px solid #CBD5E1', margin: '12px 0' }} />

                {/* Final Auto-Summed Payout */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#EFF6FF', padding: '10px 12px', borderRadius: '4px', border: '1px solid #BFDBFE' }}>
                  <div>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#1E40AF', fontWeight: 700, letterSpacing: '0.4px' }}>
                      Final Total Payout Disbursed
                    </div>
                    <div className="tabular-numbers" style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                      {formatINR(baseAmount)} (Base) - {formatINR(adminFee)} (1 Wk Fee) + {formatINR(interestAmount)} (Int on Net Base)
                    </div>
                  </div>
                  <div className="tabular-numbers" style={{ fontSize: '18px', fontWeight: 800, color: '#1E40AF' }}>
                    {formatINR(finalPayoutAmount)}
                  </div>
                </div>
              </div>
            )}

            {/* Payout Date & Status */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Payout Date *
                </label>
                <input
                  type="date"
                  required
                  value={payoutDate}
                  onChange={(e) => setPayoutDate(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    fontSize: '13px',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Disbursement Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    fontSize: '13px',
                  }}
                >
                  <option value="given">✓ Given (Disbursed)</option>
                  <option value="pending">⏳ Pending (Scheduled)</option>
                </select>
              </div>
            </div>

            {/* Notes */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Voucher / Mode Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Given in cash, bank transfer ref #..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  fontSize: '13px',
                }}
              />
            </div>

            <button
              type="submit"
              disabled={isSaving || !activeMember}
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '9px' }}
            >
              <CheckCircle size={15} /> Record Payout Voucher
            </button>
          </form>
        </div>

        {/* Right Side: Payout History Table */}
        <div>
          <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid #CBD5E1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC', flexWrap: 'wrap', gap: '8px' }}>
              <h3 style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>
                Recorded Disbursements ({payouts.length} / {members.length})
              </h3>
              <div style={{ display: 'flex', gap: '8px', fontSize: '11px', flexWrap: 'wrap' }}>
                <span className="tabular-numbers" style={{ color: '#475569', fontWeight: 600 }}>
                  Base: {formatINR(payouts.reduce((a, b) => a + b.total_paid_so_far, 0))}
                </span>
                <span className="tabular-numbers" style={{ color: '#B91C1C', fontWeight: 600 }}>
                  Fee: -{formatINR(payouts.reduce((a, b) => a + (b.admin_fee || 0), 0))}
                </span>
                <span className="tabular-numbers" style={{ color: '#92400E', fontWeight: 600 }}>
                  Int: +{formatINR(payouts.reduce((a, b) => a + b.interest_amount, 0))}
                </span>
                <span className="tabular-numbers" style={{ color: '#166534', fontWeight: 700 }}>
                  Total: {formatINR(payouts.reduce((a, b) => a + b.final_payout_amount, 0))}
                </span>
              </div>
            </div>

            <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
              {payouts.length === 0 ? (
                <div style={{ padding: '30px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>
                  No payouts recorded yet. Select a member on the left and enter interest to save the first payout record.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ background: '#F1F5F9', borderBottom: '1px solid #CBD5E1', color: '#475569', textAlign: 'left' }}>
                      <th style={{ padding: '8px 10px' }}>Sr. No.</th>
                      <th style={{ padding: '8px 10px' }}>Member</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Base Amount</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Admin Fee (1 Wk)</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Interest</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Final Payout</th>
                      <th style={{ padding: '8px 10px' }}>Status</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((p) => {
                      const member = members.find((m) => m.id === p.member_id);
                      const isRowSelected = p.member_id === selectedMemberId;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => handleSelectMemberId(p.member_id)}
                          style={{
                            borderBottom: '1px solid #E2E8F0',
                            cursor: 'pointer',
                            background: isRowSelected ? '#EFF6FF' : '#FFFFFF',
                            transition: 'background 0.15s ease',
                          }}
                          title="Click to load and edit this member's payout voucher"
                        >
                          <td className="tabular-numbers" style={{ padding: '8px 10px', fontWeight: 600, color: '#64748B' }}>
                            #{member?.serial_number || p.turn_week}
                          </td>
                          <td style={{ padding: '8px 10px' }}>
                            <div style={{ fontWeight: 600, color: '#1E293B' }}>{member?.name || 'Unknown'}</div>
                            <div style={{ fontSize: '10px', color: '#64748B' }}>{formatDate(p.payout_date)}</div>
                          </td>
                          <td className="tabular-numbers" style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 600, color: '#1E293B' }}>
                            {formatINR(p.total_paid_so_far)}
                          </td>
                          <td className="tabular-numbers" style={{ padding: '8px 10px', textAlign: 'right', color: '#B91C1C', fontWeight: 600 }}>
                            {p.admin_fee ? `-${formatINR(p.admin_fee)}` : '₹0'}
                          </td>
                          <td className="tabular-numbers" style={{ padding: '8px 10px', textAlign: 'right', color: '#92400E' }}>
                            {p.interest_percentage !== undefined && p.interest_percentage > 0 ? (
                              <div>
                                <span style={{ fontWeight: 700 }}>{p.interest_percentage}%</span>
                                <div style={{ fontSize: '10px', color: '#64748B' }}>+{formatINR(p.interest_amount)}</div>
                              </div>
                            ) : (
                              `+${formatINR(p.interest_amount)}`
                            )}
                          </td>
                          <td className="tabular-numbers" style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700, color: '#166534' }}>
                            {formatINR(p.final_payout_amount)}
                          </td>
                          <td style={{ padding: '8px 10px' }}>
                            <span
                              style={{
                                padding: '2px 5px',
                                borderRadius: '3px',
                                fontSize: '10px',
                                fontWeight: 600,
                                background: p.status === 'given' ? '#ECFDF5' : '#FFFBEB',
                                color: p.status === 'given' ? '#166534' : '#92400E',
                                border: `1px solid ${p.status === 'given' ? '#A7F3D0' : '#FDE68A'}`,
                              }}
                            >
                              {p.status === 'given' ? 'Given' : 'Pending'}
                            </span>
                          </td>
                          <td style={{ padding: '8px 10px', textAlign: 'right' }}>
                            <button
                              onClick={() => handleDelete(p.id)}
                              title="Delete payout entry"
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#991B1B',
                                cursor: 'pointer',
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
