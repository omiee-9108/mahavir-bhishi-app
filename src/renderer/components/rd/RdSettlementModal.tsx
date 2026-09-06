import React, { useState, useMemo } from 'react';
import { RdScheme, RdAccount, RdSettlement, RdSettlementType, RdPaymentMode } from '../../../types';
import { X, Coins, CheckCircle2, AlertCircle } from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { getTodayDate, formatDate } from '../../utils/date';
import { calculateRdMaturity, calculateMaturityDate } from '../../utils/rdCalculations';

interface RdSettlementModalProps {
  isOpen: boolean;
  onClose: () => void;
  scheme: RdScheme;
  account: RdAccount | null;
  accountTotalPaid: number;
  existingSettlement?: RdSettlement | null;
  onSaveSettlement: (data: Omit<RdSettlement, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
}

export const RdSettlementModal: React.FC<RdSettlementModalProps> = ({
  isOpen,
  onClose,
  scheme,
  account,
  accountTotalPaid,
  existingSettlement,
  onSaveSettlement,
}) => {
  if (!isOpen || !account) return null;

  const [settlementType, setSettlementType] = useState<RdSettlementType>(
    existingSettlement?.settlement_type || 'maturity'
  );
  const [settlementDate, setSettlementDate] = useState<string>(
    existingSettlement?.settlement_date || getTodayDate()
  );

  const tenure = account.tenure_months >= 12 ? account.tenure_months : scheme.tenure_months >= 12 ? scheme.tenure_months : 12;

  const computeInterestForRate = (r: number) => {
    const mat = calculateRdMaturity(
      account.monthly_amount,
      tenure,
      r,
      'simple'
    );
    const ratio = mat.principal > 0 ? accountTotalPaid / mat.principal : 0;
    return Math.round(mat.interest * ratio);
  };

  const [interestRateStr, setInterestRateStr] = useState<string>(
    account.interest_rate ? String(account.interest_rate) : '0'
  );
  const interestRate = parseFloat(interestRateStr) || 0;

  const [interestAmount, setInterestAmount] = useState<number>(
    existingSettlement?.total_interest_paid ?? computeInterestForRate(account.interest_rate || 0)
  );
  const [penaltyStr, setPenaltyStr] = useState<string>(
    existingSettlement?.penalty_deducted ? String(existingSettlement.penalty_deducted) : ''
  );
  const penaltyDeducted = parseFloat(penaltyStr) || 0;

  const [paymentMode, setPaymentMode] = useState<RdPaymentMode>(
    existingSettlement?.payment_mode || 'Cash'
  );
  const [remarks, setRemarks] = useState<string>(existingSettlement?.remarks || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const sanitizedPrincipal = Number.isFinite(accountTotalPaid) ? Math.max(0, accountTotalPaid) : 0;
  const sanitizedInterest = Number.isFinite(interestAmount) ? Math.max(0, interestAmount) : 0;
  const sanitizedPenalty = Number.isFinite(penaltyDeducted) ? Math.max(0, penaltyDeducted) : 0;

  // Final Payout calculation
  const finalPayout = Math.max(0, sanitizedPrincipal + sanitizedInterest - sanitizedPenalty);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!Number.isFinite(finalPayout)) {
      setError('Please enter valid numeric settlement amounts.');
      return;
    }
    try {
      setIsSubmitting(true);
      setError('');
      await onSaveSettlement({
        rd_scheme_id: scheme.id,
        account_id: account.id,
        settlement_date: settlementDate,
        settlement_type: settlementType,
        total_principal_paid: sanitizedPrincipal,
        total_interest_paid: sanitizedInterest,
        penalty_deducted: sanitizedPenalty,
        final_settlement_amount: finalPayout,
        payment_mode: paymentMode,
        remarks: remarks.trim(),
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save settlement voucher');
    } finally {
      setIsSubmitting(false);
    }
  };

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
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '8px',
          width: '100%',
          maxWidth: '520px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
          overflow: 'hidden',
          border: '1px solid #CBD5E1',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Coins size={20} color="#FDE047" />
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                RD Account Settlement Voucher
              </h3>
              <div style={{ fontSize: '11px', color: '#BFDBFE' }}>
                A/C: {account.account_number} — {account.member_name} • Maturity Date: {formatDate(calculateMaturityDate(account.start_date || scheme.start_date, tenure))}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer', padding: '4px' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ padding: '20px' }}>
          {error && (
            <div
              style={{
                background: '#FEF2F2',
                border: '1px solid #FCA5A5',
                color: '#991B1B',
                borderRadius: '6px',
                padding: '10px 12px',
                fontSize: '12px',
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <AlertCircle size={15} /> {error}
            </div>
          )}

          {/* Settlement Type Selector */}
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
              Settlement Type
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  setSettlementType('maturity');
                  const r = account.interest_rate || 0;
                  setInterestRateStr(String(r));
                  setInterestAmount(computeInterestForRate(r));
                  setPenaltyStr('');
                }}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '4px',
                  border: `1.5px solid ${settlementType === 'maturity' ? '#166534' : '#CBD5E1'}`,
                  background: settlementType === 'maturity' ? '#ECFDF5' : '#FFFFFF',
                  color: settlementType === 'maturity' ? '#166534' : '#475569',
                  fontWeight: settlementType === 'maturity' ? 700 : 500,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                ✓ Maturity Completion
              </button>
              <button
                type="button"
                onClick={() => setSettlementType('premature')}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '4px',
                  border: `1.5px solid ${settlementType === 'premature' ? '#D97706' : '#CBD5E1'}`,
                  background: settlementType === 'premature' ? '#FFFBEB' : '#FFFFFF',
                  color: settlementType === 'premature' ? '#B45309' : '#475569',
                  fontWeight: settlementType === 'premature' ? 700 : 500,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                ⚠ Premature Closure
              </button>
            </div>
          </div>

          {/* Date & Payment Mode */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Disbursement Date
              </label>
              <input
                type="date"
                required
                value={settlementDate}
                onChange={(e) => setSettlementDate(e.target.value)}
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
                Disbursement Mode
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as RdPaymentMode)}
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  fontSize: '13px',
                  background: '#FFFFFF',
                }}
              >
                <option value="Cash">💵 Cash</option>
                <option value="Online">🌐 Online / UPI / NEFT</option>
                <option value="Cheque">🏦 Cheque</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Calculations Breakdown */}
          <div
            style={{
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '6px',
              padding: '14px 18px',
              marginBottom: '16px',
            }}
          >
            {/* Principal Paid */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', fontSize: '13px' }}>
              <span style={{ color: '#475569' }}>Total Principal Deposited:</span>
              <strong className="tabular-numbers" style={{ color: '#1E293B' }}>
                {formatINR(accountTotalPaid)}
              </strong>
            </div>

            {/* Interest Rate & Computed Interest */}
            <div style={{ marginBottom: '10px', background: '#F0FDF4', padding: '10px 12px', borderRadius: '6px', border: '1px solid #A7F3D0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#166534' }}>
                  Admin Interest Rate (% p.a.):
                </span>
                {/* Preset Chips */}
                <div style={{ display: 'flex', gap: '4px' }}>
                  {[0, 6, 8, 10, 12, 14].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setInterestRateStr(String(r));
                        setInterestAmount(computeInterestForRate(r));
                      }}
                      style={{
                        padding: '1px 6px',
                        fontSize: '10px',
                        borderRadius: '3px',
                        border: `1px solid ${interestRate === r ? '#047857' : '#CBD5E1'}`,
                        background: interestRate === r ? '#047857' : '#FFFFFF',
                        color: interestRate === r ? '#FFFFFF' : '#475569',
                        fontWeight: interestRate === r ? 700 : 500,
                        cursor: 'pointer',
                      }}
                    >
                      {r}%
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9.]*"
                    autoComplete="off"
                    value={interestRateStr}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9.]/g, '');
                      const parts = clean.split('.');
                      const sanitized = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean;
                      setInterestRateStr(sanitized);
                      const r = parseFloat(sanitized) || 0;
                      setInterestAmount(computeInterestForRate(r));
                    }}
                    onFocus={(e) => e.target.select()}
                    style={{
                      width: '75px',
                      padding: '4px 6px',
                      border: '1.5px solid #047857',
                      borderRadius: '4px',
                      fontSize: '13px',
                      fontWeight: 700,
                      color: '#047857',
                      background: '#FFFFFF',
                    }}
                  />
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#047857' }}>%</span>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '11px', color: '#166534', fontWeight: 600 }}>Interest Added: </span>
                  <strong className="tabular-numbers" style={{ fontSize: '15px', color: '#166534' }}>
                    + {formatINR(interestAmount)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Deductions if any */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', fontSize: '13px' }}>
              <span style={{ color: '#DC2626' }}>Penalty / Deductions (-):</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span>₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9.]*"
                  autoComplete="off"
                  placeholder="0"
                  value={penaltyStr}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9.]/g, '');
                    const parts = clean.split('.');
                    setPenaltyStr(parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean);
                  }}
                  onFocus={(e) => e.target.select()}
                  style={{
                    width: '110px',
                    padding: '4px 6px',
                    border: '1px solid #FCA5A5',
                    borderRadius: '4px',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#DC2626',
                    textAlign: 'right',
                    background: '#FFFFFF',
                  }}
                />
              </div>
            </div>

            <div style={{ borderTop: '1.5px dashed #CBD5E1', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B' }}>
                Final Settlement Amount:
              </span>
              <strong className="tabular-numbers" style={{ fontSize: '20px', fontWeight: 800, color: '#1E40AF' }}>
                {formatINR(finalPayout)}
              </strong>
            </div>
          </div>

          {/* Remarks */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
              Remarks / Transaction Reference
            </label>
            <input
              type="text"
              placeholder="e.g. Paid in full via GPay or cash receipt #124"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 10px',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                fontSize: '13px',
              }}
            />
          </div>

          {/* Buttons */}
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
                background: '#1E40AF',
                borderColor: '#1D4ED8',
                fontWeight: 700,
              }}
            >
              {isSubmitting ? 'Recording...' : '✓ Confirm & Disburse Payout'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
