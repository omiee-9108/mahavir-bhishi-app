import React, { useState, useMemo, useCallback } from 'react';
import { Scheme, Member, Contribution } from '../../types';
import { CellEditorDialog } from './CellEditorDialog';
import { WeekDateModal } from './WeekDateModal';
import { QuickContributionModal } from './QuickContributionModal';
import { formatINR, formatNumber } from '../utils/currency';
import { formatShortDate } from '../utils/date';
import {
  Search,
  Check,
  Minus,
  Zap,
  Phone,
  Calendar,
  Printer,
} from 'lucide-react';
import { PrintRegisterModal, PrintSectionOption } from './PrintRegisterModal';

interface RegisterRowProps {
  member: Member;
  weeks: number[];
  contributionMatrix: Map<string, Contribution>;
  memberTotal: number;
  balance: number;
  payout?: any;
  weeklyRate: number;
  onCellClick: (member: Member, weekNumber: number) => void;
  onOpenPayoutForMember: (member: Member) => void;
}

const areRowsEqual = (prev: RegisterRowProps, next: RegisterRowProps): boolean => {
  if (prev.member !== next.member) return false;
  if (prev.memberTotal !== next.memberTotal) return false;
  if (prev.balance !== next.balance) return false;
  if (prev.payout !== next.payout) return false;
  if (prev.weeklyRate !== next.weeklyRate) return false;
  if (prev.weeks !== next.weeks && prev.weeks.length !== next.weeks.length) return false;
  if (prev.contributionMatrix !== next.contributionMatrix) {
    for (const w of next.weeks) {
      if (prev.contributionMatrix.get(`${prev.member.id}_${w}`) !== next.contributionMatrix.get(`${next.member.id}_${w}`)) {
        return false;
      }
    }
  }
  return true;
};

const RegisterRow = React.memo<RegisterRowProps>(({
  member: m,
  weeks,
  contributionMatrix,
  memberTotal,
  balance,
  payout,
  weeklyRate,
  onCellClick,
  onOpenPayoutForMember,
}) => {
  return (
    <tr>
      {/* Sticky Column 1: Serial Number */}
      <td className="sticky-col-1 tabular-numbers" style={{ fontWeight: 700, color: '#1E293B' }}>
        #{m.serial_number || m.turn_week}
      </td>

      {/* Sticky Column 2: Member Name & Individual Rate */}
      <td className="sticky-col-2">
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontWeight: 600, color: '#1E293B' }}>{m.name}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px' }}>
            <span className="tabular-numbers" style={{ color: '#166534', background: '#ECFDF5', padding: '1px 4px', borderRadius: '2px', border: '1px solid #A7F3D0', fontWeight: 600 }}>
              {formatINR(weeklyRate)}/wk
            </span>
            {m.phone && (
              <span style={{ color: '#64748B', display: 'flex', alignItems: 'center', gap: '2px' }}>
                <Phone size={9} /> {m.phone}
              </span>
            )}
          </div>
        </div>
      </td>

      {/* Matrix Cells: Week 1 to N */}
      {weeks.map((w) => {
        const c = contributionMatrix.get(`${m.id}_${w}`);
        const amt = c ? c.amount_paid : 0;
        const status = c ? c.status : 'unpaid';

        let badgeClass = 'badge-unpaid';
        let icon = '—';
        if (amt > 0 && status === 'paid') {
          badgeClass = 'badge-paid';
          icon = '✓';
        } else if (amt > 0 && status === 'partial') {
          badgeClass = 'badge-partial';
          icon = '~';
        }

        return (
          <td
            key={w}
            className="reg-cell"
            onClick={() => onCellClick(m, w)}
            title={c?.remarks ? `Remarks: ${c.remarks}` : `Click to enter Week ${w} for ${m.name}`}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center' }}>
              <span
                className={`tabular-numbers ${badgeClass}`}
                style={{
                  padding: '1px 5px',
                  borderRadius: '3px',
                  fontSize: '12px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                }}
              >
                <span style={{ fontSize: '9px', opacity: 0.8 }}>{icon}</span>
                {amt > 0 ? formatNumber(amt) : '0'}
              </span>
              {c?.remarks && (
                <span style={{ fontSize: '9px', color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '78px' }}>
                  {c.remarks}
                </span>
              )}
            </div>
          </td>
        );
      })}

      {/* Row Total (Auto-calculated sum for this member) */}
      <td className="tabular-numbers" style={{ textAlign: 'right', fontWeight: 700, color: '#166534', background: '#F8FAFC' }}>
        {formatINR(memberTotal)}
      </td>

      {/* Balance / Deficit */}
      <td className="tabular-numbers" style={{ textAlign: 'right', fontWeight: 600, color: balance < 0 ? '#991B1B' : '#64748B', background: '#F8FAFC' }}>
        {balance < 0 ? `-${formatINR(Math.abs(balance))}` : '0'}
      </td>

      {/* Payout Status */}
      <td style={{ textAlign: 'center', background: '#F8FAFC' }}>
        {payout ? (
          <button
            className="no-print"
            onClick={() => onOpenPayoutForMember(m)}
            style={{
              background: payout.status === 'given' ? '#EFF6FF' : '#FFFBEB',
              color: payout.status === 'given' ? '#1E40AF' : '#92400E',
              border: `1px solid ${payout.status === 'given' ? '#BFDBFE' : '#FDE68A'}`,
              borderRadius: '3px',
              padding: '2px 6px',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {payout.status === 'given' ? '✓ Disbursed' : 'Pending'} ({formatINR(payout.final_payout_amount)})
          </button>
        ) : (
          <button
            className="no-print"
            onClick={() => onOpenPayoutForMember(m)}
            style={{
              background: '#FFFFFF',
              color: '#64748B',
              border: '1px dashed #CBD5E1',
              borderRadius: '3px',
              padding: '2px 6px',
              fontSize: '11px',
              cursor: 'pointer',
            }}
          >
            Give Pot
          </button>
        )}
      </td>
    </tr>
  );
}, areRowsEqual);

interface RegisterGridProps {
  scheme: Scheme;
  members: Member[];
  contributionMatrix: Map<string, Contribution>;
  rowTotals: Record<string, number>;
  colTotals: Record<number, number>;
  grandTotal: number;
  expectedGrandTotal: number;
  memberExpectedTotals: Record<string, number>;
  getMemberWeeklyExpected: (member: Member) => number;
  getWeekDate: (weekNumber: number) => string;
  onSetWeekDate: (weekNumber: number, weekDate: string, cascade: boolean) => Promise<any>;
  onBulkSetWeekDates: (weeks: { week_number: number; week_date: string }[]) => Promise<any>;
  onSaveContribution: (data: Omit<Contribution, 'id' | 'updated_at'>) => Promise<any>;
  onBatchSaveContributions: (contributions: Omit<Contribution, 'id' | 'updated_at'>[]) => Promise<any>;
  onFillWeekStandard: (weekNumber: number) => Promise<any>;
  onOpenPayoutForMember: (member: Member) => void;
  payoutMap: Map<string, any>;
  isPrintModalOpen?: boolean;
  onClosePrintModal?: () => void;
}

export const RegisterGrid: React.FC<RegisterGridProps> = ({
  scheme,
  members,
  contributionMatrix,
  rowTotals,
  colTotals,
  grandTotal,
  expectedGrandTotal,
  memberExpectedTotals,
  getMemberWeeklyExpected,
  getWeekDate,
  onSetWeekDate,
  onBulkSetWeekDates,
  onSaveContribution,
  onBatchSaveContributions,
  onFillWeekStandard,
  onOpenPayoutForMember,
  payoutMap,
  isPrintModalOpen,
  onClosePrintModal,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCell, setActiveCell] = useState<{ member: Member; weekNumber: number } | null>(null);
  const [confirmFillWeek, setConfirmFillWeek] = useState<number | null>(null);
  const [isQuickEntryOpen, setIsQuickEntryOpen] = useState(false);
  const [quickEntryWeek, setQuickEntryWeek] = useState<number>(1);
  const [weekDateModalOpen, setWeekDateModalOpen] = useState(false);
  const [targetWeekForDate, setTargetWeekForDate] = useState<number | null>(null);

  // Print Register & Landscape PDF States
  const [localPrintModalOpen, setLocalPrintModalOpen] = useState(false);
  const [printSection, setPrintSection] = useState<PrintSectionOption>('all');
  const isPrintOpen = isPrintModalOpen !== undefined ? isPrintModalOpen : localPrintModalOpen;

  const handleClosePrint = () => {
    if (onClosePrintModal) onClosePrintModal();
    setLocalPrintModalOpen(false);
  };

  const handleConfirmPrint = (section: PrintSectionOption) => {
    setPrintSection(section);
    handleClosePrint();
    setTimeout(() => {
      window.print();
    }, 150);
  };

  // Filter members based on search
  const filteredMembers = useMemo(() => {
    if (!searchTerm.trim()) return members;
    const term = searchTerm.toLowerCase();
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(term) ||
        (m.serial_number && m.serial_number.toString().includes(term)) ||
        m.turn_week.toString().includes(term) ||
        (m.phone && m.phone.includes(term))
    );
  }, [members, searchTerm]);

  // Weeks list
  const weeks = useMemo(() => {
    return Array.from({ length: scheme.total_weeks }, (_, i) => i + 1);
  }, [scheme.total_weeks]);

  // 13-week chunks for optimal A4 Landscape printing
  const CHUNK_SIZE = 13;
  const weekChunks = useMemo(() => {
    const chunks: { index: number; weeks: number[]; startWk: number; endWk: number }[] = [];
    for (let i = 0; i < weeks.length; i += CHUNK_SIZE) {
      const slice = weeks.slice(i, i + CHUNK_SIZE);
      chunks.push({
        index: Math.floor(i / CHUNK_SIZE),
        weeks: slice,
        startWk: slice[0],
        endWk: slice[slice.length - 1],
      });
    }
    return chunks;
  }, [weeks]);

  const currentContrib = useMemo(() => {
    if (!activeCell) return undefined;
    return contributionMatrix.get(`${activeCell.member.id}_${activeCell.weekNumber}`);
  }, [activeCell, contributionMatrix]);

  const handleCellClick = useCallback((member: Member, weekNumber: number) => {
    setActiveCell({ member, weekNumber });
  }, []);

  const handleBatchFill = async (weekNumber: number) => {
    await onFillWeekStandard(weekNumber);
    setConfirmFillWeek(null);
  };

  return (
    <div className="register-grid-outer" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '10px 18px', overflow: 'hidden', height: '100%' }}>
      {/* Control Bar: Search, Stats, Legend */}
      <div className="no-print" style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', gap: '14px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Member Search */}
          <div style={{ position: 'relative', width: '220px' }}>
            <Search size={14} color="#64748B" style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Search member or sr. no...."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                padding: '6px 8px 6px 30px',
                color: '#1E293B',
                fontSize: '13px',
              }}
            />
          </div>

          {/* Color & Symbol Legend */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11px', color: '#64748B' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span className="badge-paid" style={{ padding: '1px 5px', borderRadius: '3px', fontWeight: 600, fontSize: '10px' }}>✓ Paid</span>
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span className="badge-partial" style={{ padding: '1px 5px', borderRadius: '3px', fontWeight: 600, fontSize: '10px' }}>~ Partial</span>
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span className="badge-unpaid" style={{ padding: '1px 5px', borderRadius: '3px', fontWeight: 600, fontSize: '10px' }}>— Unpaid</span>
            </span>

            <button
              onClick={() => {
                setTargetWeekForDate(null);
                setWeekDateModalOpen(true);
              }}
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '4px 9px', marginLeft: '6px' }}
              title="Admin set / customize collection dates for all weeks"
            >
              <Calendar size={12} color="#1E40AF" /> Set Week Dates
            </button>

            <button
              onClick={() => {
                setQuickEntryWeek(1);
                setIsQuickEntryOpen(true);
              }}
              className="btn-primary"
              style={{
                fontSize: '11px',
                padding: '4px 11px',
                background: '#1E40AF',
                borderColor: '#1D4ED8',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                fontWeight: 700,
                boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
              }}
              title="Rapid week-by-week contribution recording"
            >
              <Zap size={13} color="#FDE047" /> Quick Entry
            </button>

            <button
              onClick={() => setLocalPrintModalOpen(true)}
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '4px 9px', display: 'flex', alignItems: 'center', gap: '5px' }}
              title="Print or Export PDF in Landscape without any column cutoff"
            >
              <Printer size={12} color="#1E40AF" /> Print Register / PDF
            </button>
          </div>
        </div>

        {/* Totals Summary Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '4px 12px', textAlign: 'right' }}>
            <div style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600, letterSpacing: '0.4px' }}>
              Total Collected
            </div>
            <div className="tabular-numbers" style={{ fontSize: '15px', fontWeight: 700, color: '#166534' }}>
              {formatINR(grandTotal)}
            </div>
          </div>
        </div>
      </div>

      {/* Main Register Matrix Sheet */}
      <div className="register-container" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        <table className="register-table">
          <thead>
            <tr>
              <th className="sticky-col-1" style={{ minWidth: '60px' }}>Sr. No.</th>
              <th className="sticky-col-2" style={{ minWidth: '180px' }}>Member Name</th>

              {/* Dynamic Week Columns with Admin-Set Dates */}
              {weeks.map((w) => {
                const wDate = getWeekDate(w);
                return (
                  <th key={w} style={{ minWidth: '95px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <span style={{ fontWeight: 700 }}>Wk {w}</span>
                        <button
                          className="no-print"
                          onClick={() => {
                            setTargetWeekForDate(w);
                            setWeekDateModalOpen(true);
                          }}
                          title={`Admin set date for Week ${w}`}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '1px',
                            display: 'flex',
                            alignItems: 'center',
                            color: '#1E40AF',
                          }}
                        >
                          <Calendar size={11} />
                        </button>
                      </div>

                      {/* Clickable Date Tag */}
                      <span
                        className="tabular-numbers"
                        onClick={() => {
                          setTargetWeekForDate(w);
                          setWeekDateModalOpen(true);
                        }}
                        title={`Click to set date for Week ${w}`}
                        style={{
                          fontSize: '10px',
                          color: '#1E40AF',
                          fontWeight: 600,
                          cursor: 'pointer',
                          background: '#EFF6FF',
                          border: '1px solid #BFDBFE',
                          borderRadius: '2px',
                          padding: '0 4px',
                          lineHeight: '16px',
                        }}
                      >
                        {formatShortDate(wDate)}
                      </span>

                      <button
                        className="no-print"
                        onClick={() => {
                          setQuickEntryWeek(w);
                          setIsQuickEntryOpen(true);
                        }}
                        title={`Open Quick Contribution Entry sheet for Week ${w}`}
                        style={{
                          background: '#EFF6FF',
                          border: '1px solid #BFDBFE',
                          color: '#1E40AF',
                          borderRadius: '3px',
                          padding: '2px 5px',
                          fontSize: '9px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '2px',
                          marginTop: '2px',
                        }}
                      >
                        <Zap size={9} color="#1E40AF" /> Quick
                      </button>
                    </div>
                  </th>
                );
              })}
              <th style={{ minWidth: '110px', background: '#E9ECEF', color: '#1E293B', fontWeight: 700 }}>Total Paid</th>
              <th style={{ minWidth: '95px', background: '#E9ECEF', color: '#475569' }}>Balance</th>
              <th style={{ minWidth: '110px', background: '#E9ECEF' }}>Payout Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredMembers.length === 0 ? (
              <tr>
                <td colSpan={weeks.length + 5} style={{ textAlign: 'center', padding: '30px', color: '#64748B' }}>
                  No members added yet. Go to the <strong>Members</strong> tab to add members or paste a list!
                </td>
              </tr>
            ) : (
              filteredMembers.map((m) => {
                const memberTotal = rowTotals[m.id] || 0;
                const mExpected = memberExpectedTotals[m.id] || (scheme.total_weeks * getMemberWeeklyExpected(m));
                const balance = memberTotal - mExpected;
                const payout = payoutMap.get(m.id);
                const weeklyRate = getMemberWeeklyExpected(m);

                return (
                  <RegisterRow
                    key={m.id}
                    member={m}
                    weeks={weeks}
                    contributionMatrix={contributionMatrix}
                    memberTotal={memberTotal}
                    balance={balance}
                    payout={payout}
                    weeklyRate={weeklyRate}
                    onCellClick={handleCellClick}
                    onOpenPayoutForMember={onOpenPayoutForMember}
                  />
                );
              })
            )}
          </tbody>

          {/* Footer: Week Totals & Grand Total (Auto-calculated) */}
          <tfoot>
            <tr>
              <td className="sticky-col-1">TOTALS</td>
              <td className="sticky-col-2">Weekly Collection</td>
              {weeks.map((w) => {
                const weekSum = colTotals[w] || 0;
                return (
                  <td key={w} className="tabular-numbers" style={{ textAlign: 'right', color: weekSum > 0 ? '#1E293B' : '#94A3B8' }}>
                    {weekSum > 0 ? formatNumber(weekSum) : '0'}
                  </td>
                );
              })}
              {/* Grand Total */}
              <td className="tabular-numbers" style={{ textAlign: 'right', color: '#166534', fontSize: '13px', fontWeight: 800 }}>
                {formatINR(grandTotal)}
              </td>
              <td className="tabular-numbers" style={{ textAlign: 'right', color: '#64748B' }}>
                {formatINR(expectedGrandTotal - grandTotal)}
              </td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* PRINT-ONLY CONTAINER: Formatted for Landscape Multi-Page Printing with no wrapping/cutoff */}
      <div className="print-only">
        {/* Render Chunked Weekly Tables */}
        {weekChunks
          .filter((chunk) => printSection === 'all' || printSection === chunk.index)
          .map((chunk) => {
            const isLastChunk = chunk.index === weekChunks.length - 1;
            return (
              <div key={chunk.index} className="print-section">
                <div className="print-header-banner">
                  <h1 className="print-header-title">
                    {scheme.name} — WEEKLY CONTRIBUTIONS REGISTER
                  </h1>
                  <div className="print-header-meta">
                    <strong>Quarter {chunk.index + 1} (Weeks {chunk.startWk} to {chunk.endWk})</strong> • Members: {members.length} • Cycle: {scheme.total_weeks} Weeks • Start Date: {scheme.start_date}
                  </div>
                </div>

                <table className="print-table">
                  <thead>
                    <tr>
                      <th style={{ width: '32px' }}>Sr.</th>
                      <th style={{ width: '130px', textAlign: 'left' }}>Member Name</th>
                      {chunk.weeks.map((w) => (
                        <th key={w} style={{ textAlign: 'center' }}>
                          <div>Wk {w}</div>
                          <div style={{ fontSize: '6.5pt', color: '#475569', fontWeight: 500 }}>
                            {formatShortDate(getWeekDate(w))}
                          </div>
                        </th>
                      ))}
                      <th style={{ width: '65px', textAlign: 'right' }}>
                        W{chunk.startWk}–{chunk.endWk}
                      </th>
                      {isLastChunk && (
                        <>
                          <th style={{ width: '70px', textAlign: 'right' }}>Total Paid</th>
                          <th style={{ width: '65px', textAlign: 'right' }}>Balance</th>
                          <th style={{ width: '75px', textAlign: 'center' }}>Pot Status</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => {
                      const weeklyRate = getMemberWeeklyExpected(m);
                      let chunkTotal = 0;
                      const memberTotal = rowTotals[m.id] || 0;
                      const mExpected = memberExpectedTotals[m.id] || (scheme.total_weeks * weeklyRate);
                      const balance = memberTotal - mExpected;
                      const payout = payoutMap.get(m.id);

                      return (
                        <tr key={m.id}>
                          <td style={{ textAlign: 'center', fontWeight: 700 }}>
                            #{m.serial_number || m.turn_week}
                          </td>
                          <td style={{ textAlign: 'left' }}>
                            <div style={{ fontWeight: 600, fontSize: '7.5pt' }}>{m.name}</div>
                            <div style={{ fontSize: '6.5pt', color: '#475569' }}>
                              ₹{weeklyRate}/wk {m.phone ? `• ${m.phone}` : ''}
                            </div>
                          </td>
                          {chunk.weeks.map((w) => {
                            const c = contributionMatrix.get(`${m.id}_${w}`);
                            const amt = c ? c.amount_paid : 0;
                            chunkTotal += amt;
                            const status = c ? c.status : 'unpaid';

                            let badgeClass = 'print-badge-unpaid';
                            let icon = '—';
                            if (amt > 0 && status === 'paid') {
                              badgeClass = 'print-badge-paid';
                              icon = '✓';
                            } else if (amt > 0 && status === 'partial') {
                              badgeClass = 'print-badge-partial';
                              icon = '~';
                            }

                            return (
                              <td key={w} style={{ textAlign: 'right' }}>
                                <span className={badgeClass}>
                                  {icon} {amt > 0 ? formatNumber(amt) : '0'}
                                </span>
                              </td>
                            );
                          })}
                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#166534' }}>
                            {formatNumber(chunkTotal)}
                          </td>
                          {isLastChunk && (
                            <>
                              <td style={{ textAlign: 'right', fontWeight: 700 }}>
                                {formatINR(memberTotal)}
                              </td>
                              <td style={{ textAlign: 'right', fontWeight: 600, color: balance < 0 ? '#991B1B' : '#64748B' }}>
                                {balance < 0 ? `-${formatINR(Math.abs(balance))}` : '0'}
                              </td>
                              <td style={{ textAlign: 'center', fontSize: '6.5pt' }}>
                                {payout ? (payout.status === 'given' ? `✓ Disbursed` : 'Pending') : '—'}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td style={{ textAlign: 'center' }}>TOTALS</td>
                      <td>Weekly Collection</td>
                      {chunk.weeks.map((w) => {
                        const weekSum = colTotals[w] || 0;
                        return (
                          <td key={w} style={{ textAlign: 'right' }}>
                            {weekSum > 0 ? formatNumber(weekSum) : '0'}
                          </td>
                        );
                      })}
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>
                        {formatNumber(
                          chunk.weeks.reduce((acc, w) => acc + (colTotals[w] || 0), 0)
                        )}
                      </td>
                      {isLastChunk && (
                        <>
                          <td style={{ textAlign: 'right', color: '#166534', fontWeight: 800 }}>
                            {formatINR(grandTotal)}
                          </td>
                          <td style={{ textAlign: 'right', color: '#991B1B' }}>
                            {formatINR(expectedGrandTotal - grandTotal)}
                          </td>
                          <td></td>
                        </>
                      )}
                    </tr>
                  </tfoot>
                </table>
              </div>
            );
          })}

        {/* Master Member Summary & Balance Sheet */}
        {(printSection === 'all' || printSection === 'summary') && (
          <div className="print-section">
            <div className="print-header-banner">
              <h1 className="print-header-title">
                {scheme.name} — MASTER MEMBER BALANCE & PAYOUT REGISTER
              </h1>
              <div className="print-header-meta">
                Members: {members.length} • Cycle: {scheme.total_weeks} Weeks • Start: {scheme.start_date} • Expected Total: {formatINR(expectedGrandTotal)} • Collected: {formatINR(grandTotal)}
              </div>
            </div>

            <table className="print-table">
              <thead>
                <tr>
                  <th style={{ width: '32px' }}>Sr.</th>
                  <th style={{ width: '160px', textAlign: 'left' }}>Member Name</th>
                  <th style={{ width: '90px', textAlign: 'left' }}>Phone</th>
                  <th style={{ width: '75px', textAlign: 'right' }}>Rate/Wk</th>
                  <th style={{ width: '85px', textAlign: 'right' }}>Target Expected</th>
                  <th style={{ width: '85px', textAlign: 'right' }}>Total Paid</th>
                  <th style={{ width: '85px', textAlign: 'right' }}>Balance Due</th>
                  <th style={{ textAlign: 'left' }}>Pot / Payout Status</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => {
                  const weeklyRate = getMemberWeeklyExpected(m);
                  const memberTotal = rowTotals[m.id] || 0;
                  const mExpected = memberExpectedTotals[m.id] || (scheme.total_weeks * weeklyRate);
                  const balance = memberTotal - mExpected;
                  const payout = payoutMap.get(m.id);

                  return (
                    <tr key={m.id}>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>
                        #{m.serial_number || m.turn_week}
                      </td>
                      <td style={{ fontWeight: 600 }}>{m.name}</td>
                      <td>{m.phone || '—'}</td>
                      <td style={{ textAlign: 'right' }}>{formatINR(weeklyRate)}/wk</td>
                      <td style={{ textAlign: 'right' }}>{formatINR(mExpected)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#166534' }}>
                        {formatINR(memberTotal)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: balance < 0 ? '#991B1B' : '#64748B' }}>
                        {balance < 0 ? `-${formatINR(Math.abs(balance))}` : '0'}
                      </td>
                      <td style={{ fontSize: '7pt' }}>
                        {payout ? (
                          payout.status === 'given' ? (
                            <span style={{ color: '#1E40AF', fontWeight: 600 }}>
                              ✓ Disbursed {formatINR(payout.final_payout_amount)} (Turn #{payout.turn_week})
                            </span>
                          ) : (
                            <span style={{ color: '#B45309', fontWeight: 600 }}>
                              Turn #{payout.turn_week} (Pending Disbursal)
                            </span>
                          )
                        ) : (
                          <span style={{ color: '#94A3B8' }}>Pending (Turn #{m.turn_week})</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td style={{ textAlign: 'center' }}>TOTALS</td>
                  <td colSpan={2}>Count: {members.length} Members</td>
                  <td style={{ textAlign: 'right' }}>
                    {formatINR(members.reduce((acc, m) => acc + getMemberWeeklyExpected(m), 0))}/wk
                  </td>
                  <td style={{ textAlign: 'right' }}>{formatINR(expectedGrandTotal)}</td>
                  <td style={{ textAlign: 'right', color: '#166534', fontWeight: 800 }}>
                    {formatINR(grandTotal)}
                  </td>
                  <td style={{ textAlign: 'right', color: '#991B1B', fontWeight: 700 }}>
                    {formatINR(expectedGrandTotal - grandTotal)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Print Options Modal */}
      <PrintRegisterModal
        isOpen={isPrintOpen}
        onClose={handleClosePrint}
        scheme={scheme}
        totalWeeks={scheme.total_weeks}
        selectedSection={printSection}
        onSelectSection={setPrintSection}
        onConfirmPrint={handleConfirmPrint}
      />

      {/* Cell Editor Modal */}
      {activeCell && (
        <CellEditorDialog
          isOpen={!!activeCell}
          onClose={() => setActiveCell(null)}
          member={activeCell.member}
          weekNumber={activeCell.weekNumber}
          currentContribution={currentContrib}
          standardAmount={getMemberWeeklyExpected(activeCell.member)}
          schemeId={scheme.id}
          defaultDate={getWeekDate(activeCell.weekNumber)}
          onSave={onSaveContribution}
        />
      )}

      {/* Admin Week Date Management Modal */}
      <WeekDateModal
        isOpen={weekDateModalOpen}
        onClose={() => setWeekDateModalOpen(false)}
        targetWeek={targetWeekForDate}
        totalWeeks={scheme.total_weeks}
        getWeekDate={getWeekDate}
        onSaveWeekDate={onSetWeekDate}
        onBulkSaveWeekDates={onBulkSetWeekDates}
      />

      {/* Quick Contribution Entry Modal */}
      {isQuickEntryOpen && (
        <QuickContributionModal
          isOpen={isQuickEntryOpen}
          onClose={() => setIsQuickEntryOpen(false)}
          scheme={scheme}
          members={members}
          initialWeekNumber={quickEntryWeek}
          contributionMatrix={contributionMatrix}
          getMemberWeeklyExpected={getMemberWeeklyExpected}
          getWeekDate={getWeekDate}
          onBatchSaveContributions={onBatchSaveContributions}
          onSetWeekDate={onSetWeekDate}
        />
      )}

      {/* Batch Fill Confirmation Dialog */}
      {confirmFillWeek !== null && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '400px', padding: '20px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#1E293B', marginBottom: '8px' }}>
              Quick Fill Week {confirmFillWeek}?
            </h3>
            <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '18px', lineHeight: '1.5' }}>
              This will record each member's agreed weekly amount (e.g. ₹500, ₹1,000, ₹2,000) as paid for all {members.length} members for Week {confirmFillWeek}.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                onClick={() => setConfirmFillWeek(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={() => handleBatchFill(confirmFillWeek)}
                className="btn-primary"
              >
                Confirm Fill
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
