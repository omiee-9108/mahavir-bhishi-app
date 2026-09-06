import React, { useState, useMemo, useEffect } from 'react';
import { RdScheme, RdAccount, RdInstallment, RdSettlement, RdPaymentMode } from '../../../types';
import {
  Search,
  Plus,
  Calendar,
  Clock,
  Coins,
  BookOpen,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Bell,
  Phone,
  User,
  ShieldCheck,
  ChevronRight,
  Sparkles,
  Layers,
  ArrowRight,
  DollarSign,
  FileSpreadsheet,
  Zap,
  X,
} from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { formatDate, formatShortDate, getTodayDate } from '../../utils/date';
import {
  calculateRdMaturity,
  getRdMaturityStatus,
  generateMemberMonthSchedule,
  MemberMonthMeta,
} from '../../utils/rdCalculations';

interface RdMemberListViewProps {
  scheme: RdScheme;
  accounts: RdAccount[];
  installmentMatrix: Map<string, RdInstallment>;
  accountTotals: Record<string, number>;
  settlementMap: Map<string, RdSettlement>;
  onSaveInstallment: (data: Omit<RdInstallment, 'id' | 'updated_at'>) => Promise<any>;
  onOpenPassbook: (account: RdAccount) => void;
  onOpenSettlement: (account: RdAccount) => void;
  onOpenEditAccount: (account: RdAccount) => void;
  onOpenCreateAccount: () => void;
  onOpenQuickEntry: () => void;
  onDeleteAccount: (id: string) => Promise<any>;
}

export const RdMemberListView: React.FC<RdMemberListViewProps> = ({
  scheme,
  accounts,
  installmentMatrix,
  accountTotals,
  settlementMap,
  onSaveInstallment,
  onOpenPassbook,
  onOpenSettlement,
  onOpenEditAccount,
  onOpenCreateAccount,
  onOpenQuickEntry,
  onDeleteAccount,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'due7' | 'active' | 'settled'>('all');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(accounts[0]?.id || '');

  // Quick Inline Month Payment Modal
  const [editingMonth, setEditingMonth] = useState<{
    account: RdAccount;
    monthMeta: MemberMonthMeta;
    existingInstallment?: RdInstallment;
  } | null>(null);
  const [cellAmountStr, setCellAmountStr] = useState('');
  const [cellDate, setCellDate] = useState(getTodayDate());
  const [cellMode, setCellMode] = useState<RdPaymentMode>('Cash');
  const [cellRemarks, setCellRemarks] = useState('');
  const [isSavingMonth, setIsSavingMonth] = useState(false);

  // Maintain valid selected account if accounts change
  useEffect(() => {
    if (accounts.length > 0) {
      const exists = accounts.some((a) => a.id === selectedAccountId);
      if (!exists) {
        setSelectedAccountId(accounts[0].id);
      }
    } else {
      setSelectedAccountId('');
    }
  }, [accounts, selectedAccountId]);

  // Compute maturity status map for all accounts
  const accountMaturityMap = useMemo(() => {
    const map: Record<string, ReturnType<typeof getRdMaturityStatus>> = {};
    accounts.forEach((acc) => {
      const accTenure = acc.tenure_months >= 12 ? acc.tenure_months : scheme.tenure_months >= 12 ? scheme.tenure_months : 12;
      map[acc.id] = getRdMaturityStatus(acc.start_date, accTenure, acc.status);
    });
    return map;
  }, [accounts, scheme.tenure_months]);

  // Filter accounts
  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      const term = searchTerm.toLowerCase().trim();
      const matchSearch =
        !term ||
        acc.member_name.toLowerCase().includes(term) ||
        acc.account_number.toLowerCase().includes(term) ||
        (acc.phone && acc.phone.includes(term));

      if (!matchSearch) return false;

      const mat = accountMaturityMap[acc.id];
      if (filterMode === 'due7') {
        return mat?.isDueInOneWeek || mat?.isDueToday || mat?.isOverdue;
      }
      if (filterMode === 'active') {
        return acc.status !== 'matured' && acc.status !== 'closed';
      }
      if (filterMode === 'settled') {
        return acc.status === 'matured' || acc.status === 'closed';
      }
      return true;
    });
  }, [accounts, searchTerm, filterMode, accountMaturityMap]);

  // Count due in 7 days
  const dueIn7DaysCount = useMemo(() => {
    return accounts.filter((a) => {
      const m = accountMaturityMap[a.id];
      return (m?.isDueInOneWeek || m?.isDueToday || m?.isOverdue) && a.status !== 'matured' && a.status !== 'closed';
    }).length;
  }, [accounts, accountMaturityMap]);

  // Currently selected account
  const selectedAccount = useMemo(() => {
    return accounts.find((a) => a.id === selectedAccountId) || accounts[0] || null;
  }, [accounts, selectedAccountId]);

  // Selected account calculations & timeline
  const selectedAccountDetails = useMemo(() => {
    if (!selectedAccount) return null;

    const accTenure =
      selectedAccount.tenure_months >= 12
        ? selectedAccount.tenure_months
        : scheme.tenure_months >= 12
        ? scheme.tenure_months
        : 12;

    const maturityStatus = accountMaturityMap[selectedAccount.id];
    const totalPaid = accountTotals[selectedAccount.id] || 0;
    const targetPrincipal = selectedAccount.monthly_amount * accTenure;

    const calc = calculateRdMaturity(
      selectedAccount.monthly_amount,
      accTenure,
      selectedAccount.interest_rate || 0,
      'simple'
    );

    const schedule = generateMemberMonthSchedule(selectedAccount.start_date, accTenure);

    // Count paid months
    const instRecord: Record<number, RdInstallment> = {};
    let paidMonthsCount = 0;
    schedule.forEach((m) => {
      const inst = installmentMatrix.get(`${selectedAccount.id}_${m.monthIndex}`);
      if (inst) {
        instRecord[m.monthIndex] = inst;
        if (inst.amount_paid >= selectedAccount.monthly_amount) {
          paidMonthsCount++;
        }
      }
    });

    const isComplete = totalPaid >= targetPrincipal && targetPrincipal > 0;
    const progressPercent = targetPrincipal > 0 ? Math.min(100, Math.round((totalPaid / targetPrincipal) * 100)) : 0;

    const yrs = Math.floor(accTenure / 12);
    const remMo = accTenure % 12;
    const tenureLabel = yrs > 0 ? (remMo > 0 ? `${yrs} Year${yrs > 1 ? 's' : ''} ${remMo} Mo` : `${yrs} Year${yrs > 1 ? 's' : ''}`) : `${accTenure} Months`;

    return {
      accTenure,
      tenureLabel,
      maturityStatus,
      totalPaid,
      targetPrincipal,
      calc,
      schedule,
      paidMonthsCount,
      isComplete,
      progressPercent,
      instRecord,
    };
  }, [selectedAccount, scheme.tenure_months, accountMaturityMap, accountTotals, installmentMatrix]);

  // Open Month Edit Modal
  const handleOpenMonthEdit = (account: RdAccount, monthMeta: MemberMonthMeta) => {
    const existing = installmentMatrix.get(`${account.id}_${monthMeta.monthIndex}`);
    setEditingMonth({ account, monthMeta, existingInstallment: existing });
    setCellAmountStr(existing ? (existing.amount_paid > 0 ? String(existing.amount_paid) : '') : String(account.monthly_amount));
    setCellDate(existing?.paid_date || getTodayDate());
    setCellMode(existing?.mode || 'Cash');
    setCellRemarks(existing?.remarks || '');
  };

  // Submit Month Edit Modal
  const handleSaveMonthPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMonth) return;

    const parsedAmount = parseFloat(cellAmountStr) || 0;
    const isPaid = parsedAmount >= editingMonth.account.monthly_amount;
    const isPartial = parsedAmount > 0 && parsedAmount < editingMonth.account.monthly_amount;
    const status = isPaid ? 'paid' : isPartial ? 'partial' : 'unpaid';

    try {
      setIsSavingMonth(false);
      await onSaveInstallment({
        rd_scheme_id: scheme.id,
        account_id: editingMonth.account.id,
        month_number: editingMonth.monthMeta.monthIndex,
        month_label: editingMonth.monthMeta.monthLabel,
        due_date: editingMonth.monthMeta.dueDate,
        paid_date: parsedAmount > 0 ? cellDate : undefined,
        amount_due: editingMonth.account.monthly_amount,
        amount_paid: parsedAmount,
        penalty_amount: 0,
        status,
        mode: parsedAmount > 0 ? cellMode : 'Cash',
        remarks: cellRemarks.trim(),
      });
      setEditingMonth(null);
    } catch (err: any) {
      alert('Error saving payment: ' + (err.message || String(err)));
    } finally {
      setIsSavingMonth(false);
    }
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#F8FAFC' }}>
      {/* 1-Week Maturity Advance Alert Top Bar */}
      {dueIn7DaysCount > 0 && (
        <div
          style={{
            background: '#FEF3C7',
            borderBottom: '1.5px solid #F59E0B',
            padding: '10px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: '#FDE68A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#B45309',
              }}
            >
              <Bell size={18} />
            </div>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#92400E' }}>
                🔔 {dueIn7DaysCount} Member RD Account{dueIn7DaysCount > 1 ? 's' : ''} Matures Within 1 Week!
              </div>
              <div style={{ fontSize: '11px', color: '#B45309' }}>
                Immediate action required: Check member maturity dates, verify interest computations, and disburse payouts.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={() => setFilterMode('due7')}
              style={{
                padding: '5px 12px',
                background: '#D97706',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '4px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              View Due Accounts ({dueIn7DaysCount})
            </button>
            {filterMode === 'due7' && (
              <button
                onClick={() => setFilterMode('all')}
                style={{
                  padding: '5px 8px',
                  background: 'transparent',
                  color: '#92400E',
                  border: '1px solid #D97706',
                  borderRadius: '4px',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Clear Filter
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Two-Panel Responsive Container */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* LEFT PANEL: Member Directory List */}
        <div
          style={{
            width: '360px',
            minWidth: '320px',
            maxWidth: '420px',
            background: '#FFFFFF',
            borderRight: '1px solid #CBD5E1',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* List Search & Controls */}
          <div style={{ padding: '14px 16px', borderBottom: '1px solid #E2E8F0', background: '#FAFAFA' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <User size={16} color="#047857" /> Members ({accounts.length})
              </div>
              <button
                onClick={onOpenCreateAccount}
                className="btn-primary"
                style={{
                  padding: '5px 10px',
                  fontSize: '11px',
                  background: '#047857',
                  borderColor: '#065F46',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Plus size={12} /> Add Member
              </button>
            </div>

            {/* Search Input */}
            <div style={{ position: 'relative', marginBottom: '10px' }}>
              <Search size={14} color="#64748B" style={{ position: 'absolute', left: '10px', top: '9px' }} />
              <input
                type="text"
                placeholder="Search member, A/C #, phone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: '100%',
                  padding: '6px 10px 6px 30px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '5px',
                  fontSize: '12px',
                  outline: 'none',
                }}
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '7px',
                    background: 'none',
                    border: 'none',
                    color: '#94A3B8',
                    cursor: 'pointer',
                    fontSize: '12px',
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                style={{
                  padding: '3px 8px',
                  fontSize: '11px',
                  borderRadius: '4px',
                  border: `1px solid ${filterMode === 'all' ? '#047857' : '#E2E8F0'}`,
                  background: filterMode === 'all' ? '#ECFDF5' : '#FFFFFF',
                  color: filterMode === 'all' ? '#047857' : '#64748B',
                  fontWeight: filterMode === 'all' ? 700 : 500,
                  cursor: 'pointer',
                }}
              >
                All ({accounts.length})
              </button>

              {dueIn7DaysCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterMode('due7')}
                  style={{
                    padding: '3px 8px',
                    fontSize: '11px',
                    borderRadius: '4px',
                    border: `1.5px solid ${filterMode === 'due7' ? '#D97706' : '#FDE68A'}`,
                    background: filterMode === 'due7' ? '#FEF3C7' : '#FFFBEB',
                    color: '#B45309',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px',
                  }}
                >
                  <Bell size={10} /> Due 7d ({dueIn7DaysCount})
                </button>
              )}

              <button
                type="button"
                onClick={() => setFilterMode('active')}
                style={{
                  padding: '3px 8px',
                  fontSize: '11px',
                  borderRadius: '4px',
                  border: `1px solid ${filterMode === 'active' ? '#047857' : '#E2E8F0'}`,
                  background: filterMode === 'active' ? '#ECFDF5' : '#FFFFFF',
                  color: filterMode === 'active' ? '#047857' : '#64748B',
                  fontWeight: filterMode === 'active' ? 700 : 500,
                  cursor: 'pointer',
                }}
              >
                Active
              </button>

              <button
                type="button"
                onClick={() => setFilterMode('settled')}
                style={{
                  padding: '3px 8px',
                  fontSize: '11px',
                  borderRadius: '4px',
                  border: `1px solid ${filterMode === 'settled' ? '#1E40AF' : '#E2E8F0'}`,
                  background: filterMode === 'settled' ? '#EFF6FF' : '#FFFFFF',
                  color: filterMode === 'settled' ? '#1E40AF' : '#64748B',
                  fontWeight: filterMode === 'settled' ? 700 : 500,
                  cursor: 'pointer',
                }}
              >
                Settled
              </button>
            </div>
          </div>

          {/* Member Card Scroll List */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
            {filteredAccounts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: '#94A3B8', fontSize: '13px' }}>
                No members match the selected filter.
              </div>
            ) : (
              filteredAccounts.map((acc) => {
                const isSelected = acc.id === selectedAccountId;
                const mat = accountMaturityMap[acc.id];
                const totalPaid = accountTotals[acc.id] || 0;
                const accTenure = acc.tenure_months >= 12 ? acc.tenure_months : scheme.tenure_months >= 12 ? scheme.tenure_months : 12;
                const targetPrincipal = acc.monthly_amount * accTenure;
                const progressPct = targetPrincipal > 0 ? Math.min(100, Math.round((totalPaid / targetPrincipal) * 100)) : 0;

                return (
                  <div
                    key={acc.id}
                    onClick={() => setSelectedAccountId(acc.id)}
                    style={{
                      background: isSelected ? '#F0FDF4' : '#FFFFFF',
                      border: `1.5px solid ${isSelected ? '#047857' : '#E2E8F0'}`,
                      borderRadius: '8px',
                      padding: '12px 14px',
                      marginBottom: '8px',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      boxShadow: isSelected ? '0 2px 5px rgba(4, 120, 87, 0.15)' : '0 1px 2px rgba(0,0,0,0.03)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span
                        className="tabular-numbers"
                        style={{
                          fontSize: '11px',
                          fontWeight: 800,
                          color: '#047857',
                          background: '#ECFDF5',
                          border: '1px solid #A7F3D0',
                          padding: '1px 6px',
                          borderRadius: '4px',
                        }}
                      >
                        {acc.account_number}
                      </span>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {/* Maturity Status Badge */}
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            color: mat.badgeColor,
                            background: mat.badgeBg,
                            border: `1px solid ${mat.badgeBorder}`,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                        >
                          {mat.isDueInOneWeek && <Bell size={10} />}
                          {mat.badgeLabel}
                        </span>

                        {/* Quick Delete Button */}
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (
                              window.confirm(
                                `Delete member "${acc.member_name}" (${acc.account_number})?\n\nAll recorded installments for this member will also be deleted.`
                              )
                            ) {
                              try {
                                await onDeleteAccount(acc.id);
                              } catch (err: any) {
                                alert('Failed to delete member: ' + (err?.message || err));
                              }
                            }
                          }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#94A3B8',
                            cursor: 'pointer',
                            padding: '2px 4px',
                            borderRadius: '3px',
                            display: 'flex',
                            alignItems: 'center',
                            transition: 'color 0.15s ease',
                          }}
                          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = '#DC2626')}
                          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = '#94A3B8')}
                          title={`Delete ${acc.member_name}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                    {/* Member Name */}
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B', marginBottom: '2px' }}>
                      {acc.member_name}
                    </div>

                    {/* Monthly Deposit & Duration */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#64748B', marginBottom: '8px' }}>
                      <span>
                        Deposit: <strong style={{ color: '#047857' }}>{formatINR(acc.monthly_amount)}</strong>/mo
                      </span>
                      <span>Matures: <strong>{formatShortDate(mat.maturityDate)}</strong></span>
                    </div>

                    {/* Progress Bar */}
                    <div style={{ background: '#E2E8F0', height: '5px', borderRadius: '3px', overflow: 'hidden', marginBottom: '4px' }}>
                      <div
                        style={{
                          width: `${progressPct}%`,
                          height: '100%',
                          background: progressPct >= 100 ? '#10B981' : '#047857',
                          borderRadius: '3px',
                        }}
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#64748B' }}>
                      <span>Paid: {formatINR(totalPaid)}</span>
                      <span>Target: {formatINR(targetPrincipal)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Dynamic Member Dossier & Date-to-Date Timeline */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', background: '#F8FAFC' }}>
          {!selectedAccount || !selectedAccountDetails ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', color: '#94A3B8' }}>
              <User size={48} color="#CBD5E1" style={{ marginBottom: '12px' }} />
              <div style={{ fontSize: '16px', fontWeight: 600 }}>Select a Member</div>
              <div style={{ fontSize: '13px' }}>Click any member from the left list to inspect personal details, dates, and payment history.</div>
            </div>
          ) : (
            <div style={{ padding: '24px 28px', maxWidth: '1100px', width: '100%', margin: '0 auto' }}>
              {/* Member Dossier Header Card */}
              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  padding: '20px 24px',
                  marginBottom: '16px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
                  {/* Left Identity Details */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div
                      style={{
                        width: '52px',
                        height: '52px',
                        borderRadius: '50%',
                        background: '#ECFDF5',
                        border: '2px solid #A7F3D0',
                        color: '#047857',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '20px',
                        fontWeight: 800,
                      }}
                    >
                      {selectedAccount.member_name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#1E293B', margin: 0 }}>
                          {selectedAccount.member_name}
                        </h2>
                        <span
                          className="tabular-numbers"
                          style={{
                            background: '#047857',
                            color: '#FFFFFF',
                            fontSize: '12px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '4px',
                          }}
                        >
                          {selectedAccount.account_number}
                        </span>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            color: selectedAccountDetails.maturityStatus.badgeColor,
                            background: selectedAccountDetails.maturityStatus.badgeBg,
                            border: `1px solid ${selectedAccountDetails.maturityStatus.badgeBorder}`,
                            padding: '2px 8px',
                            borderRadius: '4px',
                          }}
                        >
                          {selectedAccountDetails.maturityStatus.badgeLabel}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13px', color: '#64748B', flexWrap: 'wrap' }}>
                        {selectedAccount.phone && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Phone size={13} color="#047857" /> {selectedAccount.phone}
                          </span>
                        )}
                        {selectedAccount.nominee_name && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <ShieldCheck size={13} color="#1E40AF" /> Nominee: {selectedAccount.nominee_name}{' '}
                            {selectedAccount.nominee_relation ? `(${selectedAccount.nominee_relation})` : ''}
                          </span>
                        )}
                        {selectedAccount.address && (
                          <span>📍 {selectedAccount.address}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Action Buttons */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      onClick={onOpenQuickEntry}
                      className="btn-primary"
                      style={{
                        padding: '7px 14px',
                        fontSize: '12px',
                        background: '#047857',
                        borderColor: '#065F46',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontWeight: 700,
                      }}
                      title="Open Fast Batch Collection Window"
                    >
                      <Zap size={14} /> Quick Entry
                    </button>

                    <button
                      onClick={() => onOpenSettlement(selectedAccount)}
                      className="btn-secondary"
                      style={{
                        padding: '7px 14px',
                        fontSize: '12px',
                        color: '#1E40AF',
                        borderColor: '#BFDBFE',
                        background: '#EFF6FF',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                      title="Settle Maturity or Premature Closure"
                    >
                      <Coins size={14} /> Settle Maturity
                    </button>

                    <button
                      onClick={() => onOpenPassbook(selectedAccount)}
                      className="btn-secondary"
                      style={{
                        padding: '7px 12px',
                        fontSize: '12px',
                        color: '#047857',
                        borderColor: '#A7F3D0',
                        background: '#ECFDF5',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      title="Open Full Member RD Passbook & Statement"
                    >
                      <BookOpen size={13} /> Passbook
                    </button>

                    <button
                      onClick={() => onOpenEditAccount(selectedAccount)}
                      style={{
                        background: '#F1F5F9',
                        border: '1px solid #CBD5E1',
                        borderRadius: '4px',
                        padding: '7px 10px',
                        fontSize: '12px',
                        color: '#334155',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      title="Edit Account Details"
                    >
                      <Edit2 size={13} /> Edit
                    </button>

                    <button
                      onClick={async () => {
                        if (
                          window.confirm(
                            `Are you sure you want to delete member account "${selectedAccount.member_name}" (${selectedAccount.account_number})?\n\nAll installments and records for this member will be permanently deleted.`
                          )
                        ) {
                          try {
                            await onDeleteAccount(selectedAccount.id);
                          } catch (err: any) {
                            alert('Failed to delete member: ' + (err?.message || err));
                          }
                        }
                      }}
                      style={{
                        background: '#FEF2F2',
                        border: '1px solid #FECACA',
                        borderRadius: '4px',
                        padding: '7px 10px',
                        fontSize: '12px',
                        color: '#DC2626',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      title="Delete Member Account"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              </div>

              {/* 1-Week Maturity Alert Banner (If Applicable) */}
              {(selectedAccountDetails.maturityStatus.isDueInOneWeek ||
                selectedAccountDetails.maturityStatus.isDueToday ||
                selectedAccountDetails.maturityStatus.isOverdue) && (
                <div
                  style={{
                    background: '#FFFBEB',
                    border: '1.5px solid #F59E0B',
                    borderRadius: '8px',
                    padding: '14px 18px',
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '14px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        background: '#FDE68A',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#92400E',
                      }}
                    >
                      <Bell size={20} />
                    </div>
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 800, color: '#92400E' }}>
                        🔔 Maturity Alert: {selectedAccount.member_name}'s RD{' '}
                        {selectedAccountDetails.maturityStatus.isDueToday
                          ? 'Matures TODAY!'
                          : selectedAccountDetails.maturityStatus.isDueInOneWeek
                          ? `Matures in ${selectedAccountDetails.maturityStatus.daysRemaining} days!`
                          : 'Has Reached Maturity!'}
                      </div>
                      <div style={{ fontSize: '12px', color: '#B45309' }}>
                        Maturity Date: <strong>{formatDate(selectedAccountDetails.maturityStatus.maturityDate)}</strong>. Estimated Payout:{' '}
                        <strong>{formatINR(selectedAccountDetails.calc.maturityAmount)}</strong>.
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => onOpenSettlement(selectedAccount)}
                    style={{
                      padding: '8px 16px',
                      background: '#D97706',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '5px',
                      fontSize: '13px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Coins size={15} /> Settle Account Now
                  </button>
                </div>
              )}

              {/* Four Key Dates & Specs Metric Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                {/* 1. Start Date */}
                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px 16px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>
                    <Calendar size={12} style={{ display: 'inline', marginRight: '4px' }} /> RD Started On
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: '#1E293B' }}>
                    {formatDate(selectedAccount.start_date)}
                  </div>
                  <div style={{ fontSize: '11px', color: '#047857', marginTop: '2px' }}>Month 1 Inception Date</div>
                </div>

                {/* 2. Duration / Tenure */}
                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px 16px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>
                    <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} /> Agreed Duration
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: '#1E293B' }}>
                    {selectedAccountDetails.tenureLabel}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                    {selectedAccountDetails.accTenure} Total Installments
                  </div>
                </div>

                {/* 3. Maturity Date */}
                <div
                  style={{
                    background: selectedAccountDetails.maturityStatus.isDueInOneWeek ? '#FFFBEB' : '#FFFFFF',
                    border: `1.5px solid ${selectedAccountDetails.maturityStatus.isDueInOneWeek ? '#F59E0B' : '#E2E8F0'}`,
                    borderRadius: '8px',
                    padding: '12px 16px',
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>
                    🏁 Maturity Date
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: selectedAccountDetails.maturityStatus.badgeColor }}>
                    {formatDate(selectedAccountDetails.maturityStatus.maturityDate)}
                  </div>
                  <div style={{ fontSize: '11px', color: selectedAccountDetails.maturityStatus.badgeColor, marginTop: '2px', fontWeight: 600 }}>
                    {selectedAccountDetails.maturityStatus.badgeLabel}
                  </div>
                </div>

                {/* 4. Monthly Deposit */}
                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px 16px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>
                    💰 Monthly Deposit
                  </div>
                  <div className="tabular-numbers" style={{ fontSize: '18px', fontWeight: 800, color: '#047857' }}>
                    {formatINR(selectedAccount.monthly_amount)}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>Per calendar month</div>
                </div>
              </div>

              {/* Financial Progress & Interest Summary Banner */}
              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  padding: '16px 20px',
                  marginBottom: '20px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>
                    Installment Progress ({selectedAccountDetails.paidMonthsCount} of {selectedAccountDetails.accTenure} Months Paid)
                  </span>
                  <span className="tabular-numbers" style={{ fontSize: '13px', fontWeight: 800, color: '#047857' }}>
                    {formatINR(selectedAccountDetails.totalPaid)} / {formatINR(selectedAccountDetails.targetPrincipal)} ({selectedAccountDetails.progressPercent}%)
                  </span>
                </div>

                {/* Progress Bar */}
                <div style={{ background: '#E2E8F0', height: '8px', borderRadius: '4px', overflow: 'hidden', marginBottom: '14px' }}>
                  <div
                    style={{
                      width: `${selectedAccountDetails.progressPercent}%`,
                      height: '100%',
                      background: selectedAccountDetails.progressPercent >= 100 ? '#10B981' : '#047857',
                      borderRadius: '4px',
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>

                {/* Financial 4-Pillar Summary */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                  <div style={{ background: '#F8FAFC', padding: '10px 14px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>Total Paid So Far</div>
                    <div className="tabular-numbers" style={{ fontSize: '15px', fontWeight: 800, color: '#047857' }}>
                      {formatINR(selectedAccountDetails.totalPaid)}
                    </div>
                  </div>

                  <div style={{ background: '#F8FAFC', padding: '10px 14px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>Remaining Balance</div>
                    <div className="tabular-numbers" style={{ fontSize: '15px', fontWeight: 800, color: '#991B1B' }}>
                      {formatINR(Math.max(0, selectedAccountDetails.targetPrincipal - selectedAccountDetails.totalPaid))}
                    </div>
                  </div>

                  <div style={{ background: '#F8FAFC', padding: '10px 14px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>
                      Est. Interest ({selectedAccount.interest_rate || 0}% p.a.)
                    </div>
                    <div className="tabular-numbers" style={{ fontSize: '15px', fontWeight: 800, color: '#166534' }}>
                      + {formatINR(selectedAccountDetails.calc.interest)}
                    </div>
                  </div>

                  <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '10px 14px', borderRadius: '6px' }}>
                    <div style={{ fontSize: '11px', color: '#047857', fontWeight: 600 }}>Total Maturity Value</div>
                    <div className="tabular-numbers" style={{ fontSize: '16px', fontWeight: 800, color: '#047857' }}>
                      {formatINR(selectedAccountDetails.calc.maturityAmount)}
                    </div>
                  </div>
                </div>
              </div>

              {/* DYNAMIC TIMELINE TABLE (From Start Date to End Date) */}
              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  overflow: 'hidden',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                }}
              >
                <div
                  style={{
                    padding: '14px 18px',
                    borderBottom: '1px solid #E2E8F0',
                    background: '#F8FAFC',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#1E293B', margin: 0 }}>
                      📅 Monthly Installment Schedule ({formatDate(selectedAccount.start_date)} to{' '}
                      {formatDate(selectedAccountDetails.maturityStatus.maturityDate)})
                    </h3>
                    <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                      Dynamic timeline automatically generated from this member's start date to maturity. Instant sync with Quick Entry.
                    </div>
                  </div>

                  <button
                    onClick={onOpenQuickEntry}
                    className="btn-primary"
                    style={{
                      padding: '5px 12px',
                      fontSize: '11px',
                      background: '#047857',
                      borderColor: '#065F46',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <Zap size={12} /> Fast Quick Entry
                  </button>
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead style={{ background: '#F1F5F9', borderBottom: '1px solid #CBD5E1' }}>
                    <tr style={{ color: '#475569', textAlign: 'left', fontSize: '12px' }}>
                      <th style={{ padding: '10px 14px', width: '90px' }}>Month</th>
                      <th style={{ padding: '10px 14px', width: '110px' }}>Cycle Period</th>
                      <th style={{ padding: '10px 14px', width: '110px' }}>Due Date</th>
                      <th style={{ padding: '10px 14px', textAlign: 'right', width: '110px' }}>Agreed Amount</th>
                      <th style={{ padding: '10px 14px', textAlign: 'right', width: '120px' }}>Amount Paid</th>
                      <th style={{ padding: '10px 14px', textAlign: 'center', width: '90px' }}>Status</th>
                      <th style={{ padding: '10px 14px', width: '110px' }}>Payment Date</th>
                      <th style={{ padding: '10px 14px', width: '90px' }}>Mode</th>
                      <th style={{ padding: '10px 14px' }}>Remarks</th>
                      <th style={{ padding: '10px 14px', textAlign: 'center', width: '90px' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedAccountDetails.schedule.map((m) => {
                      const inst = selectedAccountDetails.instRecord[m.monthIndex];
                      const paid = inst?.amount_paid || 0;
                      const isPaid = paid >= selectedAccount.monthly_amount;
                      const isPartial = paid > 0 && paid < selectedAccount.monthly_amount;
                      const isDue = paid === 0;

                      return (
                        <tr
                          key={m.monthIndex}
                          style={{
                            borderBottom: '1px solid #F1F5F9',
                            background: m.isMaturityMonth
                              ? '#FFFBEB'
                              : isPaid
                              ? '#FFFFFF'
                              : isPartial
                              ? '#FFFDF5'
                              : '#FAFAFA',
                          }}
                        >
                          {/* Month Index */}
                          <td style={{ padding: '10px 14px', fontWeight: 700, color: '#1E293B' }}>
                            Month {m.monthIndex}{' '}
                            {m.isMaturityMonth && (
                              <span
                                style={{
                                  fontSize: '10px',
                                  background: '#F59E0B',
                                  color: '#FFFFFF',
                                  padding: '1px 4px',
                                  borderRadius: '3px',
                                  marginLeft: '4px',
                                  fontWeight: 800,
                                }}
                              >
                                MATURITY
                              </span>
                            )}
                          </td>

                          {/* Cycle Month Label */}
                          <td style={{ padding: '10px 14px', fontWeight: 600, color: '#334155' }}>
                            {m.monthLabel}
                          </td>

                          {/* Due Date */}
                          <td style={{ padding: '10px 14px', color: '#64748B' }}>
                            {formatShortDate(m.dueDate)}
                          </td>

                          {/* Agreed Monthly Amount */}
                          <td className="tabular-numbers" style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 600, color: '#64748B' }}>
                            {formatINR(selectedAccount.monthly_amount)}
                          </td>

                          {/* Amount Paid */}
                          <td
                            className="tabular-numbers"
                            style={{
                              padding: '10px 14px',
                              textAlign: 'right',
                              fontWeight: 700,
                              color: isPaid ? '#047857' : isPartial ? '#B45309' : '#94A3B8',
                            }}
                          >
                            {paid > 0 ? formatINR(paid) : '—'}
                          </td>

                          {/* Status Badge */}
                          <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                            {isPaid ? (
                              <span
                                style={{
                                  background: '#ECFDF5',
                                  color: '#166534',
                                  border: '1px solid #A7F3D0',
                                  padding: '2px 7px',
                                  borderRadius: '4px',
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
                                  padding: '2px 7px',
                                  borderRadius: '4px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                }}
                              >
                                ⏳ Partial
                              </span>
                            ) : (
                              <span
                                style={{
                                  background: '#F1F5F9',
                                  color: '#64748B',
                                  border: '1px solid #CBD5E1',
                                  padding: '2px 7px',
                                  borderRadius: '4px',
                                  fontSize: '11px',
                                  fontWeight: 500,
                                }}
                              >
                                Due
                              </span>
                            )}
                          </td>

                          {/* Payment Date */}
                          <td style={{ padding: '10px 14px', color: '#475569', fontSize: '12px' }}>
                            {inst?.paid_date ? formatShortDate(inst.paid_date) : '—'}
                          </td>

                          {/* Mode */}
                          <td style={{ padding: '10px 14px', fontSize: '12px' }}>
                            {inst?.mode ? (
                              <span style={{ color: inst.mode === 'Online' ? '#1E40AF' : '#047857', fontWeight: 600 }}>
                                {inst.mode === 'Online' ? '🌐 Online' : inst.mode === 'Cash' ? '💵 Cash' : '🏦 Cheque'}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>

                          {/* Remarks */}
                          <td style={{ padding: '10px 14px', color: '#64748B', fontSize: '12px' }}>
                            {inst?.remarks || '—'}
                          </td>

                          {/* Quick Pay / Edit Action */}
                          <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => handleOpenMonthEdit(selectedAccount, m)}
                              style={{
                                padding: '3px 8px',
                                fontSize: '11px',
                                fontWeight: 700,
                                borderRadius: '4px',
                                cursor: 'pointer',
                                border: isPaid ? '1px solid #CBD5E1' : '1px solid #047857',
                                background: isPaid ? '#FFFFFF' : '#ECFDF5',
                                color: isPaid ? '#475569' : '#047857',
                              }}
                            >
                              {isPaid ? 'Edit' : '+ Pay'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* QUICK INLINE MONTH PAYMENT MODAL */}
      {editingMonth && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '8px',
              width: '420px',
              maxWidth: '95%',
              padding: '20px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div>
                <h4 style={{ fontSize: '16px', fontWeight: 800, color: '#1E293B', margin: 0 }}>
                  Record Payment: Month {editingMonth.monthMeta.monthIndex} ({editingMonth.monthMeta.monthLabel})
                </h4>
                <div style={{ fontSize: '12px', color: '#64748B' }}>
                  {editingMonth.account.member_name} ({editingMonth.account.account_number})
                </div>
              </div>
              <button
                onClick={() => setEditingMonth(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMonthPayment}>
              {/* Amount */}
              <div style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#64748B', marginBottom: '4px' }}>
                  <span>Agreed Monthly:</span>
                  <strong>{formatINR(editingMonth.account.monthly_amount)}</strong>
                </div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Amount Paid (₹) *
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9.]*"
                    autoComplete="off"
                    autoFocus
                    placeholder="0"
                    value={cellAmountStr}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9.]/g, '');
                      const parts = clean.split('.');
                      setCellAmountStr(parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean);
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
                    onClick={() => setCellAmountStr(String(editingMonth.account.monthly_amount))}
                    style={{
                      padding: '7px 10px',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#047857',
                      background: '#ECFDF5',
                      border: '1px solid #A7F3D0',
                      borderRadius: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    Full
                  </button>
                  <button
                    type="button"
                    onClick={() => setCellAmountStr('')}
                    style={{
                      padding: '7px 8px',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#991B1B',
                      background: '#FEF2F2',
                      border: '1px solid #FECACA',
                      borderRadius: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Date */}
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Collection Date
                </label>
                <input
                  type="date"
                  value={cellDate}
                  onChange={(e) => setCellDate(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    fontSize: '12px',
                  }}
                />
              </div>

              {/* Mode */}
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Payment Mode
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {(['Cash', 'Online', 'Cheque'] as RdPaymentMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCellMode(mode)}
                      style={{
                        flex: 1,
                        padding: '6px 0',
                        fontSize: '12px',
                        borderRadius: '4px',
                        border: `1.5px solid ${cellMode === mode ? '#047857' : '#CBD5E1'}`,
                        background: cellMode === mode ? '#ECFDF5' : '#FFFFFF',
                        color: cellMode === mode ? '#047857' : '#475569',
                        fontWeight: cellMode === mode ? 700 : 500,
                        cursor: 'pointer',
                      }}
                    >
                      {mode === 'Online' ? '🌐 Online' : mode === 'Cash' ? '💵 Cash' : '🏦 Cheque'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Remarks */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Remarks / Note
                </label>
                <input
                  type="text"
                  placeholder="Optional reference"
                  value={cellRemarks}
                  onChange={(e) => setCellRemarks(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    fontSize: '12px',
                  }}
                />
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setEditingMonth(null)}
                  className="btn-secondary"
                  style={{ padding: '7px 14px', fontSize: '12px' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingMonth}
                  className="btn-primary"
                  style={{ padding: '7px 16px', fontSize: '12px', background: '#047857', borderColor: '#065F46' }}
                >
                  {isSavingMonth ? 'Saving...' : '✓ Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
