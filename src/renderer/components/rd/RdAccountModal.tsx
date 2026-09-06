import React, { useState, useMemo, useEffect } from 'react';
import { RdScheme, RdAccount } from '../../../types';
import {
  X,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { formatDate, getTodayDate } from '../../utils/date';
import { calculateRdMaturity, calculateMaturityDate } from '../../utils/rdCalculations';

export interface RdAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  scheme: RdScheme;
  accounts: RdAccount[];
  accountToEdit: RdAccount | null;
  onCreateAccount: (data: Omit<RdAccount, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
  onUpdateAccount: (id: string, data: Partial<RdAccount>) => Promise<any>;
}

export const RdAccountModal: React.FC<RdAccountModalProps> = ({
  isOpen,
  onClose,
  scheme,
  accounts,
  accountToEdit,
  onCreateAccount,
  onUpdateAccount,
}) => {
  if (!isOpen) return null;

  // Next suggested account number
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

  const [accountNumber, setAccountNumber] = useState(accountToEdit?.account_number || nextAccountNumber);
  const [memberName, setMemberName] = useState(accountToEdit?.member_name || '');
  const [phone, setPhone] = useState(accountToEdit?.phone || '');
  const [address, setAddress] = useState(accountToEdit?.address || '');
  const [nomineeName, setNomineeName] = useState(accountToEdit?.nominee_name || '');
  const [nomineeRelation, setNomineeRelation] = useState(accountToEdit?.nominee_relation || '');
  const [monthlyAmountStr, setMonthlyAmountStr] = useState(accountToEdit ? String(accountToEdit.monthly_amount) : '1000');
  const [clientTenureMonthsStr, setClientTenureMonthsStr] = useState(
    accountToEdit
      ? String(accountToEdit.tenure_months >= 12 ? accountToEdit.tenure_months : 12)
      : String(scheme.tenure_months >= 12 ? scheme.tenure_months : 12)
  );
  const [interestRateStr, setInterestRateStr] = useState(accountToEdit ? String(accountToEdit.interest_rate || 0) : '0');
  const [startDate, setStartDate] = useState(accountToEdit?.start_date || scheme.start_date || getTodayDate());
  const [notes, setNotes] = useState(accountToEdit?.notes || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const monthlyAmount = parseFloat(monthlyAmountStr) || 0;
  const clientTenureMonths = parseInt(clientTenureMonthsStr, 10) || 12;
  const interestRate = parseFloat(interestRateStr) || 0;

  const maturityPreview = useMemo(() => {
    const P = Math.max(0, monthlyAmount);
    const n = Math.max(12, clientTenureMonths);
    const principal = P * n;

    const calc = calculateRdMaturity(P, n, interestRate, 'simple');
    return {
      principal: calc.principal,
      interest: calc.interest,
      maturityAmount: calc.maturityAmount,
      rate: interestRate,
      tenureMonths: n,
    };
  }, [monthlyAmount, clientTenureMonths, interestRate]);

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
      setFormError('Duration must be at least 12 months (1 Year).');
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

      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Failed to save RD account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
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
          width: '540px',
          maxWidth: '95%',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            background: '#047857',
            padding: '16px 20px',
            color: '#FFFFFF',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
              {accountToEdit ? 'Edit RD Member Account' : 'Open New RD Member Account'}
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#A7F3D0' }}>
              {scheme.name} ({scheme.tenure_months} Months)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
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

          {/* Client Duration / Tenure */}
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

            {/* Manual Months Input */}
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
              <span style={{ fontSize: '11px', color: '#64748B' }}>Months (Minimum 12 Months / 1 Year)</span>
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

            <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #A7F3D0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
              <span style={{ color: '#166534', fontWeight: 600 }}>
                📅 Expected Maturity Date:
              </span>
              <strong style={{ color: '#166534', fontSize: '13px' }}>
                {formatDate(calculateMaturityDate(startDate, clientTenureMonths))}
              </strong>
            </div>
          </div>

          {/* Nominee Details */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Nominee Name (Optional)
              </label>
              <input
                type="text"
                placeholder="Nominee full name"
                value={nomineeName}
                onChange={(e) => setNomineeName(e.target.value)}
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  fontSize: '13px',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Nominee Relationship
              </label>
              <input
                type="text"
                placeholder="e.g. Wife, Son, Mother"
                value={nomineeRelation}
                onChange={(e) => setNomineeRelation(e.target.value)}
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

          {/* Address */}
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
              Residential Address (Optional)
            </label>
            <input
              type="text"
              placeholder="City, Village or Street Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 10px',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                fontSize: '13px',
              }}
            />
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
              onClick={onClose}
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
  );
};
