import React, { useState, useMemo } from 'react';
import { Scheme, Member, Contribution, Payout } from '../../types';
import {
  FileSpreadsheet,
  AlertTriangle,
  Printer,
  Coins,
} from 'lucide-react';
import { formatINR } from '../utils/currency';
import { formatDate } from '../utils/date';

interface ReportsViewProps {
  scheme: Scheme;
  members: Member[];
  contributions: Contribution[];
  payouts: Payout[];
  rowTotals: Record<string, number>;
  expectedGrandTotal: number;
  memberExpectedTotals: Record<string, number>;
  getMemberWeeklyExpected: (m: Member) => number;
  grandTotal: number;
  totalPaidOut: number;
  turnsGivenCount: number;
  onPrintPassbook: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  scheme,
  members,
  contributions,
  payouts,
  rowTotals,
  expectedGrandTotal,
  memberExpectedTotals,
  getMemberWeeklyExpected,
  grandTotal,
  totalPaidOut,
  turnsGivenCount,
  onPrintPassbook,
}) => {
  const [selectedMemberId, setSelectedMemberId] = useState<string>(members[0]?.id || '');
  const [reportTab, setReportTab] = useState<'overview' | 'defaulters' | 'passbook'>('overview');

  const netCashInHand = grandTotal - totalPaidOut;
  const turnsRemaining = members.length - turnsGivenCount;

  // Total Admin Commission / Fees Collected (From given member payouts)
  const totalAdminCommissionCollected = useMemo(() => {
    return payouts
      .filter((p) => p.status === 'given')
      .reduce((acc, p) => acc + (p.admin_fee || 0), 0);
  }, [payouts]);

  // Expected Total Admin Commission for full cycle (1 week commitment from all enrolled members)
  const expectedTotalCommission = useMemo(() => {
    return members.reduce((acc, m) => acc + getMemberWeeklyExpected(m), 0);
  }, [members, getMemberWeeklyExpected]);

  const pendingCommission = Math.max(0, expectedTotalCommission - totalAdminCommissionCollected);

  const defaulters = useMemo(() => {
    return members
      .map((m) => {
        const totalPaid = rowTotals[m.id] || 0;
        const weeklyRate = getMemberWeeklyExpected(m);
        const mExpected = memberExpectedTotals[m.id] || (scheme.total_weeks * weeklyRate);
        const deficit = mExpected - totalPaid;
        return {
          member: m,
          weeklyRate,
          mExpected,
          totalPaid,
          deficit,
        };
      })
      .filter((d) => d.deficit > 0)
      .sort((a, b) => b.deficit - a.deficit);
  }, [members, rowTotals, memberExpectedTotals, scheme, getMemberWeeklyExpected]);

  const activeMember = useMemo(() => {
    return members.find((m) => m.id === selectedMemberId) || members[0] || null;
  }, [members, selectedMemberId]);

  const memberLedger = useMemo(() => {
    if (!activeMember) return [];
    const weeksList = Array.from({ length: scheme.total_weeks }, (_, i) => i + 1);
    return weeksList.map((w) => {
      const c = contributions.find((item) => item.member_id === activeMember.id && item.week_number === w);
      return {
        week: w,
        expected: scheme.contribution_amount,
        amountPaid: c ? c.amount_paid : 0,
        status: c ? c.status : 'unpaid',
        datePaid: c ? c.date_paid : '-',
        remarks: c?.remarks || '',
      };
    });
  }, [activeMember, scheme, contributions]);

  const activeMemberPayout = useMemo(() => {
    if (!activeMember) return null;
    return payouts.find((p) => p.member_id === activeMember.id) || null;
  }, [activeMember, payouts]);

  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 24px' }}>
      {/* Sub-tab navigation */}
      <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileSpreadsheet size={20} color="#1E40AF" /> Financial Reports & Member Passbook
          </h2>
          <p style={{ fontSize: '13px', color: '#64748B', marginTop: '2px' }}>
            Audit totals, collection progress, pending dues, and member ledgers.
          </p>
        </div>

        <div style={{ display: 'flex', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '2px' }}>
          <button
            onClick={() => setReportTab('overview')}
            style={{
              background: reportTab === 'overview' ? '#EFF6FF' : 'transparent',
              color: reportTab === 'overview' ? '#1E40AF' : '#64748B',
              border: 'none',
              borderRadius: '3px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Scheme Overview
          </button>
          <button
            onClick={() => setReportTab('defaulters')}
            style={{
              background: reportTab === 'defaulters' ? '#FFFBEB' : 'transparent',
              color: reportTab === 'defaulters' ? '#92400E' : '#64748B',
              border: 'none',
              borderRadius: '3px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Pending Dues ({defaulters.length})
          </button>
          <button
            onClick={() => setReportTab('passbook')}
            style={{
              background: reportTab === 'passbook' ? '#EFF6FF' : 'transparent',
              color: reportTab === 'passbook' ? '#1E40AF' : '#64748B',
              border: 'none',
              borderRadius: '3px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Member Passbook
          </button>
        </div>
      </div>

      {/* TAB 1: OVERVIEW METRICS */}
      {reportTab === 'overview' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px', marginBottom: '20px' }}>
            <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>Total Collected</div>
              <div className="tabular-numbers" style={{ fontSize: '20px', fontWeight: 700, color: '#166534', marginTop: '4px' }}>
                {formatINR(grandTotal)}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                Across {members.length} enrolled members
              </div>
            </div>

            <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>Total Disbursed</div>
              <div className="tabular-numbers" style={{ fontSize: '20px', fontWeight: 700, color: '#1E40AF', marginTop: '4px' }}>
                {formatINR(totalPaidOut)}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                Across {turnsGivenCount} member payouts
              </div>
            </div>

            <div style={{ background: '#FFFDF5', border: '1px solid #FDE68A', borderRadius: '4px', padding: '14px', boxShadow: '0 1px 3px rgba(180,83,9,0.06)' }}>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#B45309', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Coins size={13} color="#B45309" /> Commission Generated
              </div>
              <div className="tabular-numbers" style={{ fontSize: '20px', fontWeight: 800, color: '#92400E', marginTop: '4px' }}>
                {formatINR(totalAdminCommissionCollected)}
              </div>
              <div style={{ fontSize: '11px', color: '#B45309', marginTop: '2px' }}>
                Expected: {formatINR(expectedTotalCommission)} total
              </div>
            </div>

            <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>Net Balance in Hand</div>
              <div className="tabular-numbers" style={{ fontSize: '20px', fontWeight: 700, color: netCashInHand >= 0 ? '#1E293B' : '#991B1B', marginTop: '4px' }}>
                {formatINR(netCashInHand)}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                Collected minus Disbursements
              </div>
            </div>

            <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>Disbursement Progress</div>
              <div className="tabular-numbers" style={{ fontSize: '20px', fontWeight: 700, color: '#1E293B', marginTop: '4px' }}>
                {turnsGivenCount} / {members.length}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                {turnsRemaining} turns remaining
              </div>
            </div>
          </div>

          {/* Scheme Parameters Table */}
          <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '18px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B', marginBottom: '12px' }}>
              Scheme Specifications Summary
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #E2E8F0' }}>
                <span style={{ color: '#64748B' }}>Scheme Name:</span>
                <strong style={{ color: '#1E293B' }}>{scheme.name}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #E2E8F0' }}>
                <span style={{ color: '#64748B' }}>Frequency:</span>
                <strong style={{ color: '#1E293B' }}>Weekly Only</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #E2E8F0' }}>
                <span style={{ color: '#64748B' }}>Cycle Length:</span>
                <strong style={{ color: '#1E293B' }}>{scheme.total_weeks} Weeks</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #E2E8F0' }}>
                <span style={{ color: '#64748B' }}>Enrolled Members:</span>
                <strong style={{ color: '#1E40AF' }}>{members.length} Members</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #E2E8F0' }}>
                <span style={{ color: '#64748B' }}>Start Date:</span>
                <strong style={{ color: '#1E293B' }}>{formatDate(scheme.start_date)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #E2E8F0' }}>
                <span style={{ color: '#64748B' }}>Weekly Pot / Pool:</span>
                <strong style={{ color: '#166534' }}>{formatINR(expectedTotalCommission)} / wk</strong>
              </div>
            </div>
          </div>

          {/* Commission & Admin Revenue Breakdown Section */}
          <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '18px', marginTop: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Coins size={17} color="#B45309" /> Total Commission & Admin Earnings
              </h3>
              <span style={{ fontSize: '11px', background: '#FEF3C7', color: '#92400E', border: '1px solid #FDE68A', padding: '2px 8px', borderRadius: '12px', fontWeight: 600 }}>
                Rule: 1 Week Commitment Retained as Admin Fee
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: '16px' }}>
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '4px', padding: '12px' }}>
                <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>Commission Realized So Far</div>
                <div className="tabular-numbers" style={{ fontSize: '18px', fontWeight: 700, color: '#15803D', marginTop: '4px' }}>
                  {formatINR(totalAdminCommissionCollected)}
                </div>
                <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                  Deducted across {turnsGivenCount} settled member payouts
                </div>
              </div>

              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '4px', padding: '12px' }}>
                <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>Expected Total Commission</div>
                <div className="tabular-numbers" style={{ fontSize: '18px', fontWeight: 700, color: '#1E40AF', marginTop: '4px' }}>
                  {formatINR(expectedTotalCommission)}
                </div>
                <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                  Full cycle (1 week from all {members.length} enrolled members)
                </div>
              </div>

              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '4px', padding: '12px' }}>
                <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>Pending Commission to Realize</div>
                <div className="tabular-numbers" style={{ fontSize: '18px', fontWeight: 700, color: pendingCommission > 0 ? '#B45309' : '#15803D', marginTop: '4px' }}>
                  {formatINR(pendingCommission)}
                </div>
                <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                  From remaining {turnsRemaining} member disbursements
                </div>
              </div>
            </div>

            <div style={{ fontSize: '12px', color: '#64748B', background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '10px 14px', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <span>
                💡 <strong>Admin Fee Logic:</strong> During each payout disbursement in <em>Payouts & Interest</em>, 1 week's commitment money is automatically deducted as the admin's commission fees.
              </span>
              <span className="tabular-numbers" style={{ fontWeight: 600, color: '#1E293B' }}>
                Pool Weekly Commitment: {formatINR(expectedTotalCommission)} / wk
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DEFAULTERS / PENDING DUES */}
      {reportTab === 'defaulters' && (
        <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid #CBD5E1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC' }}>
            <h3 style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertTriangle size={15} color="#92400E" /> Deficit Balance Ledger ({defaulters.length} Members)
            </h3>
            <span className="tabular-numbers" style={{ fontSize: '12px', color: '#991B1B', fontWeight: 700 }}>
              Total Pending Dues: {formatINR(defaulters.reduce((acc, d) => acc + d.deficit, 0))}
            </span>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: '#F1F5F9', borderBottom: '1px solid #CBD5E1', color: '#475569', textAlign: 'left' }}>
                <th style={{ padding: '8px 14px' }}>Sr. No.</th>
                <th style={{ padding: '8px 14px' }}>Member Name</th>
                <th style={{ padding: '8px 14px', textAlign: 'right' }}>Agreed / Wk</th>
                <th style={{ padding: '8px 14px' }}>Phone</th>
                <th style={{ padding: '8px 14px', textAlign: 'right' }}>Total Paid</th>
                <th style={{ padding: '8px 14px', textAlign: 'right' }}>Target Total</th>
                <th style={{ padding: '8px 14px', textAlign: 'right' }}>Pending Dues</th>
              </tr>
            </thead>
            <tbody>
              {defaulters.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '30px', color: '#166534' }}>
                    All members have fully completed their weekly contributions. No pending dues.
                  </td>
                </tr>
              ) : (
                defaulters.map((d) => (
                  <tr key={d.member.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td className="tabular-numbers" style={{ padding: '9px 14px', fontWeight: 600, color: '#64748B' }}>
                      #{d.member.serial_number || d.member.turn_week}
                    </td>
                    <td style={{ padding: '9px 14px', fontWeight: 600, color: '#1E293B' }}>
                      {d.member.name}
                    </td>
                    <td className="tabular-numbers" style={{ padding: '9px 14px', textAlign: 'right', fontWeight: 600, color: '#1E40AF' }}>
                      {formatINR(d.weeklyRate)}/wk
                    </td>
                    <td style={{ padding: '9px 14px', color: '#64748B' }}>
                      {d.member.phone || '-'}
                    </td>
                    <td className="tabular-numbers" style={{ padding: '9px 14px', textAlign: 'right', fontWeight: 600, color: '#166534' }}>
                      {formatINR(d.totalPaid)}
                    </td>
                    <td className="tabular-numbers" style={{ padding: '9px 14px', textAlign: 'right', color: '#64748B' }}>
                      {formatINR(d.mExpected)}
                    </td>
                    <td className="tabular-numbers" style={{ padding: '9px 14px', textAlign: 'right', fontWeight: 700, color: '#991B1B' }}>
                      {formatINR(d.deficit)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: MEMBER PASSBOOK */}
      {reportTab === 'passbook' && activeMember && (
        <div>
          {/* Member Picker & Print button */}
          <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Select Member:</label>
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                style={{
                  background: '#FFFFFF',
                  color: '#1E293B',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  padding: '6px 10px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  minWidth: '220px',
                }}
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    Sr. #{m.serial_number || m.turn_week} - {m.name} ({formatINR(getMemberWeeklyExpected(m))}/wk)
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={onPrintPassbook}
              className="btn-primary"
              style={{ fontSize: '12px' }}
            >
              <Printer size={13} /> Print Passbook Statement
            </button>
          </div>

          {/* Printable Statement Sheet */}
          <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            {/* Header */}
            <div style={{ borderBottom: '2px solid #CBD5E1', paddingBottom: '14px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#1E293B' }}>
                  {scheme.name} — INDIVIDUAL MEMBER LEDGER
                </h3>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                  Sr. #{activeMember.serial_number || activeMember.turn_week} • <strong>{activeMember.name}</strong> • Agreed: <strong>{formatINR(getMemberWeeklyExpected(activeMember))}/wk</strong> • Target Total: <strong>{formatINR(memberExpectedTotals[activeMember.id] || (scheme.total_weeks * getMemberWeeklyExpected(activeMember)))}</strong>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>Total Contributed</div>
                <div className="tabular-numbers" style={{ fontSize: '18px', fontWeight: 800, color: '#166534' }}>
                  {formatINR(rowTotals[activeMember.id] || 0)}
                </div>
              </div>
            </div>

            {/* Payout Slip if paid */}
            {activeMemberPayout && (
              <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '4px', padding: '12px', marginBottom: '16px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#1E40AF', marginBottom: '4px' }}>
                  Disbursement Receipt (Sr. #{activeMemberPayout.turn_week})
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', fontSize: '12px' }}>
                  <div>
                    <span style={{ color: '#64748B' }}>Total Paid:</span>{' '}
                    <strong className="tabular-numbers" style={{ color: '#1E293B' }}>{formatINR(activeMemberPayout.total_paid_so_far)}</strong>
                  </div>
                  {activeMemberPayout.admin_fee !== undefined && activeMemberPayout.admin_fee > 0 && (
                    <div>
                      <span style={{ color: '#64748B' }}>Admin Fee (1 Wk):</span>{' '}
                      <strong className="tabular-numbers" style={{ color: '#B91C1C' }}>
                        -{formatINR(activeMemberPayout.admin_fee)}
                      </strong>
                    </div>
                  )}
                  <div>
                    <span style={{ color: '#64748B' }}>Interest:</span>{' '}
                    <strong className="tabular-numbers" style={{ color: '#92400E' }}>
                      {activeMemberPayout.interest_percentage ? `${activeMemberPayout.interest_percentage}% ` : ''}
                      (+{formatINR(activeMemberPayout.interest_amount)})
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748B' }}>Final Payout:</span>{' '}
                    <strong className="tabular-numbers" style={{ color: '#1E40AF' }}>{formatINR(activeMemberPayout.final_payout_amount)}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748B' }}>Date:</span>{' '}
                    <strong style={{ color: '#1E293B' }}>{formatDate(activeMemberPayout.payout_date)}</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Week-by-Week Table */}
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #CBD5E1', color: '#475569', textAlign: 'left' }}>
                  <th style={{ padding: '7px 10px' }}>Week</th>
                  <th style={{ padding: '7px 10px' }}>Standard Expected</th>
                  <th style={{ padding: '7px 10px', textAlign: 'right' }}>Amount Paid</th>
                  <th style={{ padding: '7px 10px' }}>Status</th>
                  <th style={{ padding: '7px 10px' }}>Date Paid</th>
                  <th style={{ padding: '7px 10px' }}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {memberLedger.map((row) => (
                  <tr key={row.week} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td className="tabular-numbers" style={{ padding: '7px 10px', fontWeight: 600, color: '#64748B' }}>
                      Week {row.week}
                    </td>
                    <td className="tabular-numbers" style={{ padding: '7px 10px', color: '#64748B' }}>
                      {formatINR(row.expected)}
                    </td>
                    <td className="tabular-numbers" style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 700, color: row.amountPaid > 0 ? '#166534' : '#94A3B8' }}>
                      {row.amountPaid > 0 ? formatINR(row.amountPaid) : '0'}
                    </td>
                    <td style={{ padding: '7px 10px' }}>
                      <span
                        className={`tabular-numbers ${row.status === 'paid' ? 'badge-paid' : row.status === 'partial' ? 'badge-partial' : 'badge-unpaid'}`}
                        style={{
                          padding: '1px 5px',
                          borderRadius: '3px',
                          fontSize: '10px',
                          fontWeight: 600,
                        }}
                      >
                        {row.status === 'paid' ? '✓ PAID' : row.status === 'partial' ? '~ PARTIAL' : '— UNPAID'}
                      </span>
                    </td>
                    <td style={{ padding: '7px 10px', color: '#64748B' }}>
                      {formatDate(row.datePaid)}
                    </td>
                    <td style={{ padding: '7px 10px', color: '#64748B' }}>
                      {row.remarks || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
