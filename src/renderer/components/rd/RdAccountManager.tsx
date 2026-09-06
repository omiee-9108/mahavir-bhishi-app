import React, { useState, useMemo } from 'react';
import { RdScheme, RdAccount } from '../../../types';
import {
  Plus,
  Search,
  BookOpen,
  CheckCircle2,
  Trash2,
  Edit2,
  X,
  AlertCircle,
  Coins,
  Receipt,
  User,
  Phone,
  Calendar,
} from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { formatDate, formatShortDate, getTodayDate } from '../../utils/date';
import { calculateRdMaturity, calculateMaturityDate } from '../../utils/rdCalculations';

interface RdAccountManagerProps {
  scheme: RdScheme;
  accounts: RdAccount[];
  accountTotals: Record<string, number>;
  onCreateAccount: (data: Omit<RdAccount, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
  onUpdateAccount: (id: string, data: Partial<RdAccount>) => Promise<any>;
  onDeleteAccount: (id: string) => Promise<any>;
  onOpenPassbook: (account: RdAccount) => void;
  onOpenSettlement: (account: RdAccount) => void;
}

export const RdAccountManager: React.FC<RdAccountManagerProps> = ({
  scheme,
  accounts,
  accountTotals,
  onCreateAccount,
  onUpdateAccount,
  onDeleteAccount,
  onOpenPassbook,
  onOpenSettlement,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<RdAccount | null>(null);

  // Form State
  const [accountNumber, setAccountNumber] = useState('');
  const [memberName, setMemberName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('');
  const [monthlyAmountStr, setMonthlyAmountStr] = useState('1000');
  const [clientTenureMonthsStr, setClientTenureMonthsStr] = useState(String(scheme.tenure_months >= 12 ? scheme.tenure_months : 12));
  const [interestRateStr, setInterestRateStr] = useState('0');
  const [startDate, setStartDate] = useState(scheme.start_date || getTodayDate());
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const monthlyAmount = parseFloat(monthlyAmountStr) || 0;
  const clientTenureMonths = parseInt(clientTenureMonthsStr, 10) || 12;
  const interestRate = parseFloat(interestRateStr) || 0;

  // Auto-calculated maturity estimate live in form based on client duration and admin interest rate %
  const maturityPreview = useMemo(() => {
    const P = Math.max(0, monthlyAmount);
    const n = Math.max(12, clientTenureMonths);
    const principal = P * n;

    const calc = calculateRdMaturity(
      P,
      n,
      interestRate,
      'simple'
    );
    return {
      principal: calc.principal,
      interest: calc.interest,
      maturityAmount: calc.maturityAmount,
      rate: interestRate,
      tenureMonths: n,
    };
  }, [monthlyAmount, clientTenureMonths, interestRate]);

  // Suggested next account number
  const nextAccountNumber = useMemo(() => {
    if (accounts.length === 0) return 'RD-001';
    const nums = accounts
      .map((a) => {
        const match = a.account_number.match(/\d+/);
        return match ? parseInt(match[0], 10) : 0;
      })
      .filter((n) => !isNaN(n));
    const maxNum = nums.length > 0 ? Math.max(...nums) : 0;
    return `RD-${String(maxNum + 1).padStart(3, '0')}`;
  }, [accounts]);

  // Open modal for Create
  const handleOpenCreate = () => {
    setAccountToEdit(null);
    setAccountNumber(nextAccountNumber);
    setMemberName('');
    setPhone('');
    setAddress('');
    setNomineeName('');
    setNomineeRelation('');
    setMonthlyAmountStr('1000');
    const tenure = scheme.tenure_months >= 12 ? scheme.tenure_months : 12;
    setClientTenureMonthsStr(String(tenure));
    setInterestRateStr('0');
    setStartDate(scheme.start_date || getTodayDate());
    setNotes('');
    setFormError('');
    setIsModalOpen(true);
  };

  // Open modal for Edit
  const handleOpenEdit = (acc: RdAccount) => {
    setAccountToEdit(acc);
    setAccountNumber(acc.account_number);
    setMemberName(acc.member_name);
    setPhone(acc.phone || '');
    setAddress(acc.address || '');
    setNomineeName(acc.nominee_name || '');
    setNomineeRelation(acc.nominee_relation || '');
    setMonthlyAmountStr(String(acc.monthly_amount || ''));
    const tenure = acc.tenure_months >= 12 ? acc.tenure_months : scheme.tenure_months >= 12 ? scheme.tenure_months : 12;
    setClientTenureMonthsStr(String(tenure));
    setInterestRateStr(String(acc.interest_rate || 0));
    setStartDate(acc.start_date);
    setNotes(acc.notes || '');
    setFormError('');
    setIsModalOpen(true);
  };

  // Submit form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim()) {
      setFormError('Member name is required.');
      return;
    }
    if (!accountNumber.trim()) {
      setFormError('Account number is required.');
      return;
    }
    if (monthlyAmount <= 0) {
      setFormError('Monthly deposit amount must be greater than 0.');
      return;
    }
    if (clientTenureMonths < 12) {
      setFormError('Duration must be at least 12 months (1 Year). Recurring deposits cannot be less than 1 year.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError('');

      const savedRate = maturityPreview.rate;
      const savedMaturity = maturityPreview.maturityAmount;
      const savedTenure = maturityPreview.tenureMonths;

      if (accountToEdit) {
        await onUpdateAccount(accountToEdit.id, {
          account_number: accountNumber.trim(),
          member_name: memberName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          nominee_name: nomineeName.trim(),
          nominee_relation: nomineeRelation.trim(),
          monthly_amount: monthlyAmount,
          tenure_months: savedTenure,
          interest_rate: savedRate,
          expected_maturity_amount: savedMaturity,
          start_date: startDate,
          notes: notes.trim(),
        });
      } else {
        await onCreateAccount({
          rd_scheme_id: scheme.id,
          account_number: accountNumber.trim(),
          member_name: memberName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          nominee_name: nomineeName.trim(),
          nominee_relation: nomineeRelation.trim(),
          monthly_amount: monthlyAmount,
          tenure_months: savedTenure,
          interest_rate: savedRate,
          expected_maturity_amount: savedMaturity,
          start_date: startDate,
          status: 'active',
          notes: notes.trim(),
        });
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save RD account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter accounts
  const filteredAccounts = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return accounts.filter(
      (a) =>
        a.account_number.toLowerCase().includes(term) ||
        a.member_name.toLowerCase().includes(term) ||
        (a.phone && a.phone.includes(term)) ||
        (a.nominee_name && a.nominee_name.toLowerCase().includes(term))
    );
  }, [accounts, searchTerm]);

  return (
    <div style={{ padding: '20px', maxWidth: '1300px', margin: '0 auto' }}>
      {/* Top Action Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ position: 'relative', width: '280px' }}>
            <Search
              size={15}
              color="#94A3B8"
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Search account #, name, phone, nominee..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 10px 7px 32px',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                fontSize: '13px',
              }}
            />
          </div>

          <span style={{ fontSize: '13px', color: '#64748B' }}>
            Total Accounts: <strong>{accounts.length}</strong>
          </span>
        </div>

        <button
          onClick={handleOpenCreate}
          className="btn-primary"
          style={{
            padding: '8px 16px',
            fontSize: '13px',
            fontWeight: 700,
            background: '#047857',
            borderColor: '#065F46',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Plus size={16} /> Open New RD Account
        </button>
      </div>

      {/* Accounts Table */}
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '6px',
          border: '1px solid #CBD5E1',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #CBD5E1' }}>
            <tr style={{ color: '#475569', textAlign: 'left' }}>
              <th style={{ padding: '10px 14px' }}>A/C Number</th>
              <th style={{ padding: '10px 14px' }}>Member Name</th>
              <th style={{ padding: '10px 14px' }}>Phone / Contact</th>
              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Duration</th>
              <th style={{ padding: '10px 14px', textAlign: 'right' }}>Monthly Deposit</th>
              <th style={{ padding: '10px 14px', textAlign: 'right' }}>Paid So Far</th>
              <th style={{ padding: '10px 14px', textAlign: 'right' }}>Expected Maturity</th>
              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Maturity Date</th>
              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Status</th>
              <th style={{ padding: '10px 14px', textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredAccounts.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: '40px', color: '#64748B' }}>
                  {accounts.length === 0
                    ? 'No RD accounts opened in this scheme yet. Click "Open New RD Account" to get started!'
                    : 'No accounts match the search term.'}
                </td>
              </tr>
            ) : (
              filteredAccounts.map((acc) => {
                const accTenure = acc.tenure_months >= 12 ? acc.tenure_months : scheme.tenure_months >= 12 ? scheme.tenure_months : 12;
                const yrs = Math.floor(accTenure / 12);
                const remMo = accTenure % 12;
                const tenureLabel = yrs > 0 ? (remMo > 0 ? `${yrs}y ${remMo}m` : `${yrs} Year${yrs > 1 ? 's' : ''}`) : `${accTenure} Mo`;

                const paidSoFar = accountTotals[acc.id] || 0;
                const totalTargetPrincipal = acc.monthly_amount * accTenure;
                const isComplete = paidSoFar >= totalTargetPrincipal && totalTargetPrincipal > 0;

                return (
                  <tr
                    key={acc.id}
                    style={{
                      borderBottom: '1px solid #E2E8F0',
                      background: acc.status === 'matured' || acc.status === 'closed' ? '#F8FAFC' : '#FFFFFF',
                    }}
                  >
                    {/* A/C Number */}
                    <td style={{ padding: '10px 14px' }}>
                      <span
                        className="tabular-numbers"
                        style={{
                          fontWeight: 700,
                          color: '#047857',
                          background: '#ECFDF5',
                          border: '1px solid #A7F3D0',
                          padding: '2px 7px',
                          borderRadius: '4px',
                          fontSize: '12px',
                        }}
                      >
                        {acc.account_number}
                      </span>
                    </td>

                    {/* Member Name */}
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ fontWeight: 600, color: '#1E293B' }}>{acc.member_name}</div>
                    </td>

                    {/* Phone */}
                    <td style={{ padding: '10px 14px', color: '#64748B', fontSize: '12px' }}>
                      {acc.phone || '—'}
                    </td>

                    {/* Duration / Tenure */}
                    <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                      <span
                        style={{
                          background: '#F1F5F9',
                          color: '#334155',
                          border: '1px solid #CBD5E1',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ⏱ {tenureLabel}
                      </span>
                    </td>

                    {/* Monthly Deposit */}
                    <td className="tabular-numbers" style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 600, color: '#047857' }}>
                      {formatINR(acc.monthly_amount)} / mo
                    </td>

                    {/* Paid So Far */}
                    <td className="tabular-numbers" style={{ padding: '10px 14px', textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, color: isComplete ? '#166534' : '#1E293B' }}>
                        {formatINR(paidSoFar)}
                      </div>
                      <div style={{ fontSize: '10px', color: '#64748B' }}>
                        of {formatINR(totalTargetPrincipal)}
                      </div>
                    </td>

                    {/* Expected Maturity */}
                    <td className="tabular-numbers" style={{ padding: '10px 14px', textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, color: '#1E40AF' }}>
                        {formatINR(acc.expected_maturity_amount)}
                      </div>
                      <div style={{ fontSize: '10px', color: '#64748B' }}>
                        @ {acc.interest_rate}% p.a.
                      </div>
                    </td>

                    {/* Maturity Date */}
                    <td style={{ padding: '10px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '13px' }}>
                        📅 {formatDate(calculateMaturityDate(acc.start_date, accTenure))}
                      </div>
                      <div style={{ fontSize: '10px', color: '#64748B' }}>
                        Started {formatShortDate(acc.start_date)}
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                      {acc.status === 'matured' ? (
                        <span style={{ background: '#EFF6FF', color: '#1E40AF', border: '1px solid #BFDBFE', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', fontWeight: 700 }}>
                          ✓ Matured
                        </span>
                      ) : acc.status === 'closed' ? (
                        <span style={{ background: '#F1F5F9', color: '#64748B', border: '1px solid #CBD5E1', padding: '2px 7px', borderRadius: '4px', fontSize: '11px' }}>
                          Closed
                        </span>
                      ) : isComplete ? (
                        <span style={{ background: '#ECFDF5', color: '#166534', border: '1px solid #A7F3D0', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', fontWeight: 700 }}>
                          Ready to Settle
                        </span>
                      ) : (
                        <span style={{ background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', fontWeight: 600 }}>
                          Active
                        </span>
                      )}
                    </td>

                    {/* Action Buttons */}
                    <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        {/* Passbook button */}
                        <button
                          onClick={() => onOpenPassbook(acc)}
                          className="btn-secondary"
                          style={{
                            padding: '4px 8px',
                            fontSize: '11px',
                            color: '#047857',
                            borderColor: '#A7F3D0',
                            background: '#ECFDF5',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                          title="Open Member RD Passbook & Statement"
                        >
                          <BookOpen size={12} /> Passbook
                        </button>

                        {/* Settlement button */}
                        <button
                          onClick={() => onOpenSettlement(acc)}
                          className="btn-secondary"
                          style={{
                            padding: '4px 8px',
                            fontSize: '11px',
                            color: '#1E40AF',
                            borderColor: '#BFDBFE',
                            background: '#EFF6FF',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                          title="Settle Maturity or Premature Closure"
                        >
                          <Coins size={12} /> Settle
                        </button>

                        {/* Edit button */}
                        <button
                          onClick={() => handleOpenEdit(acc)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#475569',
                            cursor: 'pointer',
                            padding: '4px',
                          }}
                          title="Edit Account Details"
                        >
                          <Edit2 size={13} />
                        </button>

                        {/* Delete button */}
                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to delete Account ${acc.account_number} (${acc.member_name})?`)) {
                              onDeleteAccount(acc.id);
                            }
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#DC2626',
                            cursor: 'pointer',
                            padding: '4px',
                          }}
                          title="Delete Account"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Open or Edit RD Account */}
      {isModalOpen && (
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
            if (e.target === e.currentTarget && !isSubmitting) setIsModalOpen(false);
          }}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '8px',
              width: '100%',
              maxWidth: '560px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
              overflow: 'hidden',
              border: '1px solid #CBD5E1',
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '16px 20px',
                background: 'linear-gradient(135deg, #047857 0%, #065F46 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                  {accountToEdit ? `Edit Account: ${accountToEdit.account_number}` : 'Open New RD Account'}
                </h3>
                <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#A7F3D0' }}>
                  {scheme.name} ({scheme.tenure_months} Months)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={isSubmitting}
                style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} style={{ padding: '20px', maxHeight: '80vh', overflowY: 'auto' }}>
              {formError && (
                <div
                  style={{
                    background: '#FEF2F2',
                    border: '1px solid #FCA5A5',
                    color: '#991B1B',
                    borderRadius: '6px',
                    padding: '10px 12px',
                    fontSize: '12px',
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <AlertCircle size={15} /> {formError}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '12px', marginBottom: '14px' }}>
                {/* Account Number */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    A/C Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '7px 10px',
                      border: '1px solid #CBD5E1',
                      borderRadius: '4px',
                      fontSize: '13px',
                      fontWeight: 700,
                      color: '#047857',
                    }}
                  />
                </div>

                {/* Member Name */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Member Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Patil"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '7px 10px',
                      border: '1px solid #CBD5E1',
                      borderRadius: '4px',
                      fontSize: '13px',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                {/* Phone */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    placeholder="10-digit mobile"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '7px 10px',
                      border: '1px solid #CBD5E1',
                      borderRadius: '4px',
                      fontSize: '13px',
                    }}
                  />
                </div>

                {/* Opening Date */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Opening Date
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '7px 10px',
                      border: '1px solid #CBD5E1',
                      borderRadius: '4px',
                      fontSize: '13px',
                    }}
                  />
                </div>
              </div>

              {/* Client Duration / Tenure (How long the client wants to keep money) */}
              <div style={{ marginBottom: '14px', background: '#F8FAFC', padding: '10px 12px', border: '1px solid #E2E8F0', borderRadius: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Calendar size={13} color="#047857" />
                    Client Deposit Period / Duration *
                  </label>
                  <span style={{ fontSize: '11px', color: '#047857', fontWeight: 700 }}>
                    {Math.floor(clientTenureMonths / 12) > 0 ? `${Math.floor(clientTenureMonths / 12)} Year${Math.floor(clientTenureMonths / 12) > 1 ? 's' : ''} ` : ''}
                    ({clientTenureMonths} Months)
                  </span>
                </div>

                {/* Fast Year/Duration Preset Chips */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  {[
                    { label: '1 Year (12 Mo)', val: 12 },
                    { label: '2 Years (24 Mo)', val: 24 },
                    { label: '3 Years (36 Mo)', val: 36 },
                    { label: '4 Years (48 Mo)', val: 48 },
                    { label: '5 Years (60 Mo)', val: 60 },
                  ].map((preset) => (
                    <button
                      key={preset.val}
                      type="button"
                      onClick={() => setClientTenureMonthsStr(String(preset.val))}
                      style={{
                        padding: '4px 9px',
                        fontSize: '11px',
                        borderRadius: '4px',
                        border: `1.5px solid ${clientTenureMonths === preset.val ? '#047857' : '#CBD5E1'}`,
                        background: clientTenureMonths === preset.val ? '#ECFDF5' : '#FFFFFF',
                        color: clientTenureMonths === preset.val ? '#047857' : '#475569',
                        fontWeight: clientTenureMonths === preset.val ? 700 : 500,
                        cursor: 'pointer',
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Manual Months Input for Any Custom Duration */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#64748B' }}>Or custom duration:</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    required
                    className="tabular-numbers"
                    value={clientTenureMonthsStr}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      setClientTenureMonthsStr(val);
                    }}
                    onFocus={(e) => e.target.select()}
                    style={{
                      width: '80px',
                      padding: '4px 8px',
                      border: '1px solid #CBD5E1',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#1E293B',
                    }}
                  />
                  <span style={{ fontSize: '11px', color: '#64748B' }}>Months (No 6 months — Minimum 12 Months / 1 Year)</span>
                </div>
              </div>

              {/* Monthly Deposit Amount & Interest Rate */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Monthly Deposit (₹) *
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9.]*"
                    autoComplete="off"
                    required
                    className="tabular-numbers"
                    placeholder="1000"
                    value={monthlyAmountStr}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9.]/g, '');
                      const parts = clean.split('.');
                      setMonthlyAmountStr(parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean);
                    }}
                    onFocus={(e) => e.target.select()}
                    style={{
                      width: '100%',
                      padding: '7px 10px',
                      border: '1.5px solid #047857',
                      borderRadius: '4px',
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#047857',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Annual Interest Rate (% p.a.) *
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <input
                      type="text"
                      inputMode="decimal"
                      pattern="[0-9.]*"
                      autoComplete="off"
                      required
                      className="tabular-numbers"
                      placeholder="e.g. 8.0"
                      value={interestRateStr}
                      onChange={(e) => {
                        const clean = e.target.value.replace(/[^0-9.]/g, '');
                        const parts = clean.split('.');
                        setInterestRateStr(parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean);
                      }}
                      onFocus={(e) => e.target.select()}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        border: '1.5px solid #047857',
                        borderRadius: '4px',
                        fontSize: '14px',
                        fontWeight: 700,
                        color: '#047857',
                      }}
                    />
                    <span style={{ fontSize: '14px', fontWeight: 700, color: '#047857' }}>%</span>
                  </div>
                  {/* Quick Percentage Preset Chips */}
                  <div style={{ display: 'flex', gap: '5px', marginTop: '5px' }}>
                    {[0, 6, 8, 10, 12, 14].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setInterestRateStr(String(r))}
                        style={{
                          padding: '2px 8px',
                          fontSize: '11px',
                          borderRadius: '3px',
                          border: `1px solid ${interestRate === r ? '#047857' : '#CBD5E1'}`,
                          background: interestRate === r ? '#ECFDF5' : '#F8FAFC',
                          color: interestRate === r ? '#047857' : '#475569',
                          fontWeight: interestRate === r ? 700 : 500,
                          cursor: 'pointer',
                        }}
                      >
                        {r}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Maturity Preview Card */}
              <div
                style={{
                  background: '#F0FDF4',
                  border: '1.5px solid #A7F3D0',
                  borderRadius: '6px',
                  padding: '12px 16px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#166534', fontWeight: 700 }}>
                    📊 Expected Maturity Summary ({clientTenureMonths} Months)
                  </div>
                  <span style={{ fontSize: '10px', background: '#DCFCE7', color: '#15803D', padding: '1px 6px', borderRadius: '3px', fontWeight: 600 }}>
                    {interestRate}% p.a. Rate
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '8px', fontSize: '13px' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: '#475569' }}>Total Principal</div>
                    <strong className="tabular-numbers" style={{ color: '#1E293B' }}>
                      {formatINR(maturityPreview.principal)}
                    </strong>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: '#475569' }}>Admin Interest</div>
                    <strong className="tabular-numbers" style={{ color: '#047857' }}>
                      + {formatINR(maturityPreview.interest)}
                    </strong>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: '#475569' }}>Expected Maturity Payout</div>
                    <strong className="tabular-numbers" style={{ color: '#1E40AF', fontSize: '15px' }}>
                      {formatINR(maturityPreview.maturityAmount)}
                    </strong>
                  </div>
                </div>

                {/* Expected Maturity Date */}
                <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #A7F3D0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                  <span style={{ color: '#166534', fontWeight: 600 }}>
                    📅 Expected Maturity Date:
                  </span>
                  <strong style={{ color: '#166534', fontSize: '13px' }}>
                    {formatDate(calculateMaturityDate(startDate, clientTenureMonths))}
                  </strong>
                </div>
              </div>


              {/* Notes */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Remarks / Notes
                </label>
                <input
                  type="text"
                  placeholder="Optional notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '7px 10px',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    fontSize: '13px',
                  }}
                />
              </div>

              {/* Submit Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="btn-secondary"
                  style={{ padding: '8px 16px', fontSize: '13px' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary"
                  style={{
                    padding: '8px 20px',
                    fontSize: '13px',
                    background: '#047857',
                    borderColor: '#065F46',
                    fontWeight: 700,
                  }}
                >
                  {isSubmitting ? 'Saving...' : accountToEdit ? 'Save Changes' : 'Open Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
