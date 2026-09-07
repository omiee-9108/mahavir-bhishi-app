import React, { useMemo } from 'react';
import { RdScheme, RdAccount, RdInstallment } from '../../../types';
import { X, Printer, BookOpen, CheckCircle2, AlertCircle } from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { generateMonthLabels, calculateRdMaturity, calculateMaturityDate } from '../../utils/rdCalculations';
import appLogo from '../../assets/logo.jpg';

interface RdPassbookModalProps {
  isOpen: boolean;
  onClose: () => void;
  scheme: RdScheme;
  account: RdAccount | null;
  installmentMatrix: Map<string, RdInstallment>;
}

export const RdPassbookModal: React.FC<RdPassbookModalProps> = ({
  isOpen,
  onClose,
  scheme,
  account,
  installmentMatrix,
}) => {
  if (!isOpen || !account) return null;

  const accTenure = account.tenure_months >= 12 ? account.tenure_months : scheme.tenure_months >= 12 ? scheme.tenure_months : 12;

  const months = useMemo(() => {
    return generateMonthLabels(account.start_date || scheme.start_date, accTenure);
  }, [account.start_date, scheme.start_date, accTenure]);

  // Ledger records
  const ledger = useMemo(() => {
    let runningBalance = 0;
    let paidMonthsCount = 0;

    const rows = months.map((m) => {
      const inst = installmentMatrix.get(`${account.id}_${m.monthNumber}`);
      const amt = inst ? inst.amount_paid : 0;
      runningBalance += amt;
      const isPaid = inst?.status === 'paid' || amt >= account.monthly_amount;
      if (amt > 0) paidMonthsCount++;

      return {
        monthNumber: m.monthNumber,
        monthLabel: m.monthLabel,
        dueDate: m.dueDate,
        paidDate: inst?.paid_date || '',
        amountPaid: amt,
        mode: inst?.mode || 'Cash',
        status: inst?.status || (amt > 0 ? 'paid' : 'unpaid'),
        remarks: inst?.remarks || '',
        runningBalance,
      };
    });

    return { rows, totalDeposited: runningBalance, paidMonthsCount };
  }, [months, account, installmentMatrix]);

  // Maturity calculations
  const matCalc = useMemo(() => {
    return calculateRdMaturity(
      account.monthly_amount,
      accTenure,
      account.interest_rate,
      'simple'
    );
  }, [account.monthly_amount, accTenure, account.interest_rate]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="modal-overlay printable-modal"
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
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '8px',
          width: '100%',
          maxWidth: '850px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          overflow: 'hidden',
          border: '1px solid #CBD5E1',
        }}
      >
        {/* Modal Top Bar (Hidden on print) */}
        <div
          className="no-print"
          style={{
            padding: '12px 20px',
            background: '#047857',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BookOpen size={18} />
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>
              Member RD Passbook Statement: {account.account_number}
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={handlePrint}
              className="btn-primary"
              style={{
                padding: '5px 12px',
                fontSize: '12px',
                background: '#FFFFFF',
                color: '#047857',
                borderColor: '#FFFFFF',
                fontWeight: 700,
              }}
            >
              <Printer size={13} /> Print Passbook
            </button>
            <button
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                borderRadius: '4px',
                padding: '5px',
                color: '#FFFFFF',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable / Printable Passbook Body */}
        <div
          id="printable-rd-passbook"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '28px 32px',
            background: '#FFFFFF',
            color: '#1E293B',
          }}
        >
          {/* Organization Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '2px solid #047857', paddingBottom: '16px', marginBottom: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <img
                src={appLogo}
                alt="Logo"
                style={{ width: '48px', height: '48px', borderRadius: '50%', border: '1.5px solid #CBD5E1', objectFit: 'cover' }}
              />
              <div>
                <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#047857', letterSpacing: '-0.3px' }}>
                  MAHAVIR RECURRING DEPOSIT
                </h1>
                <div style={{ fontSize: '12px', color: '#475569', fontWeight: 500 }}>
                  Official Member Passbook & Deposit Ledger
                </div>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <span
                style={{
                  background: '#ECFDF5',
                  color: '#047857',
                  border: '1.5px solid #A7F3D0',
                  borderRadius: '4px',
                  padding: '4px 10px',
                  fontWeight: 800,
                  fontSize: '14px',
                }}
              >
                {account.account_number}
              </span>
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '4px' }}>
                Opened: {formatDate(account.start_date)}
              </div>
            </div>
          </div>

          {/* Account & Member Details Box */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1.2fr 1fr',
              gap: '16px',
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '6px',
              padding: '14px 18px',
              marginBottom: '20px',
              fontSize: '12px',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 700, marginBottom: '6px' }}>
                Account Holder Information
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '100px 1fr', gap: '4px' }}>
                <span style={{ color: '#64748B' }}>Member Name:</span>
                <strong style={{ color: '#1E293B', fontSize: '13px' }}>{account.member_name}</strong>

                <span style={{ color: '#64748B' }}>Contact / Mobile:</span>
                <span>{account.phone || '—'}</span>

                <span style={{ color: '#64748B' }}>Address:</span>
                <span>{account.address || '—'}</span>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 700, marginBottom: '6px' }}>
                Scheme Terms & Specification
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: '4px' }}>
                <span style={{ color: '#64748B' }}>Scheme Name:</span>
                <strong style={{ color: '#1E293B' }}>{scheme.name}</strong>

                <span style={{ color: '#64748B' }}>Monthly Deposit:</span>
                <strong className="tabular-numbers" style={{ color: '#047857' }}>
                  {formatINR(account.monthly_amount)} / month
                </strong>

                <span style={{ color: '#64748B' }}>Duration / Tenure:</span>
                <strong style={{ color: '#047857' }}>
                  {Math.floor(accTenure / 12) > 0 ? `${Math.floor(accTenure / 12)} Year${Math.floor(accTenure / 12) > 1 ? 's' : ''} ` : ''}
                  ({accTenure} Months)
                </strong>

                <span style={{ color: '#64748B' }}>Interest:</span>
                <span>{account.interest_rate > 0 ? `${account.interest_rate}% p.a.` : 'Admin Manual Interest'}</span>

                <span style={{ color: '#64748B' }}>Maturity Date:</span>
                <strong style={{ color: '#1E40AF' }}>{formatDate(calculateMaturityDate(account.start_date || scheme.start_date, accTenure))}</strong>
              </div>
            </div>
          </div>

          {/* Key Financial Metrics Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr 1.2fr',
              gap: '12px',
              marginBottom: '20px',
            }}
          >
            <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '10px 14px' }}>
              <div style={{ fontSize: '11px', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
                Months Completed
              </div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#1E293B', marginTop: '2px' }}>
                {ledger.paidMonthsCount} / {accTenure}
              </div>
            </div>

            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '6px', padding: '10px 14px' }}>
              <div style={{ fontSize: '11px', color: '#166534', textTransform: 'uppercase', fontWeight: 600 }}>
                Principal Deposited
              </div>
              <div className="tabular-numbers" style={{ fontSize: '18px', fontWeight: 800, color: '#047857', marginTop: '2px' }}>
                {formatINR(ledger.totalDeposited)}
              </div>
            </div>

            <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '6px', padding: '10px 14px' }}>
              <div style={{ fontSize: '11px', color: '#1E40AF', textTransform: 'uppercase', fontWeight: 600 }}>
                Est. Total Interest
              </div>
              <div className="tabular-numbers" style={{ fontSize: '18px', fontWeight: 800, color: '#1E40AF', marginTop: '2px' }}>
                + {formatINR(matCalc.interest)}
              </div>
            </div>

            <div style={{ background: 'linear-gradient(135deg, #047857 0%, #065F46 100%)', color: '#FFFFFF', borderRadius: '6px', padding: '10px 14px' }}>
              <div style={{ fontSize: '11px', color: '#A7F3D0', textTransform: 'uppercase', fontWeight: 700 }}>
                Expected Maturity Value
              </div>
              <div className="tabular-numbers" style={{ fontSize: '20px', fontWeight: 800, marginTop: '2px' }}>
                {formatINR(matCalc.maturityAmount)}
              </div>
            </div>
          </div>

          {/* Deposit Installment Ledger Table */}
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', border: '1px solid #CBD5E1' }}>
            <thead>
              <tr style={{ background: '#F1F5F9', borderBottom: '1.5px solid #CBD5E1', textAlign: 'left', color: '#334155' }}>
                <th style={{ padding: '8px 12px', width: '50px' }}>Month</th>
                <th style={{ padding: '8px 12px', width: '110px' }}>Month Label</th>
                <th style={{ padding: '8px 12px', width: '95px' }}>Paid Date</th>
                <th style={{ padding: '8px 12px', width: '90px' }}>Mode</th>
                <th style={{ padding: '8px 12px', textAlign: 'right' }}>Deposit Amount</th>
                <th style={{ padding: '8px 12px', textAlign: 'right' }}>Running Balance</th>
                <th style={{ padding: '8px 12px', width: '80px', textAlign: 'center' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {ledger.rows.map((row) => (
                <tr
                  key={row.monthNumber}
                  style={{
                    borderBottom: '1px solid #E2E8F0',
                    background: row.amountPaid > 0 ? '#FFFFFF' : '#F8FAFC',
                  }}
                >
                  <td className="tabular-numbers" style={{ padding: '7px 12px', fontWeight: 600, color: '#475569' }}>
                    #{row.monthNumber}
                  </td>
                  <td style={{ padding: '7px 12px', fontWeight: 600, color: '#1E293B' }}>
                    {row.monthLabel}
                  </td>
                  <td style={{ padding: '7px 12px', color: '#64748B' }}>
                    {row.paidDate ? formatDate(row.paidDate) : '—'}
                  </td>
                  <td style={{ padding: '7px 12px', color: '#475569' }}>
                    {row.amountPaid > 0 ? row.mode : '—'}
                  </td>
                  <td className="tabular-numbers" style={{ padding: '7px 12px', textAlign: 'right', fontWeight: 700, color: row.amountPaid > 0 ? '#047857' : '#94A3B8' }}>
                    {row.amountPaid > 0 ? formatINR(row.amountPaid) : '—'}
                  </td>
                  <td className="tabular-numbers" style={{ padding: '7px 12px', textAlign: 'right', fontWeight: 600, color: '#1E293B' }}>
                    {formatINR(row.runningBalance)}
                  </td>
                  <td style={{ padding: '7px 12px', textAlign: 'center' }}>
                    {row.amountPaid >= account.monthly_amount ? (
                      <span style={{ color: '#166534', fontWeight: 700, fontSize: '11px' }}>✓ Paid</span>
                    ) : row.amountPaid > 0 ? (
                      <span style={{ color: '#92400E', fontWeight: 700, fontSize: '11px' }}>~ Partial</span>
                    ) : (
                      <span style={{ color: '#94A3B8', fontSize: '11px' }}>— Due</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ background: '#F8FAFC', borderTop: '2px solid #CBD5E1', fontWeight: 700 }}>
                <td colSpan={4} style={{ padding: '9px 12px', textAlign: 'right', color: '#475569' }}>
                  TOTAL DEPOSITED PRINCIPAL:
                </td>
                <td className="tabular-numbers" style={{ padding: '9px 12px', textAlign: 'right', fontSize: '13px', color: '#047857' }}>
                  {formatINR(ledger.totalDeposited)}
                </td>
                <td className="tabular-numbers" style={{ padding: '9px 12px', textAlign: 'right', fontSize: '13px', color: '#1E293B' }}>
                  {formatINR(ledger.totalDeposited)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>

          {/* Signature & Authorization Section */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '40px', paddingTop: '20px', borderTop: '1px dashed #CBD5E1' }}>
            <div style={{ fontSize: '11px', color: '#64748B' }}>
              <div>Computer Generated Passbook Statement</div>
              <div>Mahavir Bhishi & Recurring Deposit Ledger System</div>
            </div>

            <div style={{ textAlign: 'center' }}>
              <div style={{ width: '160px', borderBottom: '1px solid #1E293B', marginBottom: '6px' }} />
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#1E293B' }}>Authorized Signatory</div>
              <div style={{ fontSize: '10px', color: '#64748B' }}>Mahavir Recurring Deposit</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
