import React, { useState, useEffect, useRef } from 'react';
import { Member, Contribution, PaymentStatus } from '../../types';
import { X, Check } from 'lucide-react';
import { getTodayDate } from '../utils/date';
import { formatINR, parseAmount } from '../utils/currency';

interface CellEditorDialogProps {
  isOpen: boolean;
  onClose: () => void;
  member: Member | null;
  weekNumber: number;
  currentContribution?: Contribution;
  standardAmount: number;
  schemeId: string;
  defaultDate?: string;
  onSave: (data: Omit<Contribution, 'id' | 'updated_at'>) => Promise<void>;
}

export const CellEditorDialog: React.FC<CellEditorDialogProps> = ({
  isOpen,
  onClose,
  member,
  weekNumber,
  currentContribution,
  standardAmount,
  schemeId,
  defaultDate,
  onSave,
}) => {
  const [amount, setAmount] = useState<number>(standardAmount);
  const [amountStr, setAmountStr] = useState<string>(String(standardAmount || ''));
  const [status, setStatus] = useState<PaymentStatus>('paid');
  const [datePaid, setDatePaid] = useState<string>(defaultDate || getTodayDate());
  const [remarks, setRemarks] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (currentContribution) {
        const amt = Number(currentContribution.amount_paid || 0);
        setAmount(amt);
        setAmountStr(amt > 0 ? String(amt) : '');
        setStatus(currentContribution.status);
        setDatePaid(currentContribution.date_paid || defaultDate || getTodayDate());
        setRemarks(currentContribution.remarks || '');
      } else {
        const std = Number(standardAmount || 0);
        setAmount(std);
        setAmountStr(std > 0 ? String(std) : '');
        setStatus('paid');
        setDatePaid(defaultDate || getTodayDate());
        setRemarks('');
      }
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 50);
    }
  }, [isOpen, currentContribution, standardAmount]);

  if (!isOpen || !member) return null;

  const handleAmountChange = (rawVal: string) => {
    const clean = rawVal.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    const valStr = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean;
    setAmountStr(valStr);

    const num = parseFloat(valStr);
    const val = isNaN(num) || num < 0 ? 0 : num;
    setAmount(val);
    if (val === 0) {
      setStatus('unpaid');
    } else if (val < standardAmount) {
      setStatus('partial');
    } else {
      setStatus('paid');
    }
  };

  const handleQuickPreset = (presetAmount: number, presetStatus: PaymentStatus) => {
    setAmount(presetAmount);
    setAmountStr(presetAmount > 0 ? String(presetAmount) : '');
    setStatus(presetStatus);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const sanitizedAmt = Number.isFinite(amount) ? Math.max(0, amount) : 0;
    try {
      setIsSaving(true);
      await onSave({
        scheme_id: schemeId,
        member_id: member.id,
        week_number: weekNumber,
        amount_paid: sanitizedAmt,
        date_paid: datePaid,
        status,
        remarks: remarks.trim(),
      });
      onClose();
    } catch (err: any) {
      alert('Error saving entry: ' + (err?.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B' }}>
              Week {weekNumber} Contribution Entry
            </div>
            <div style={{ fontSize: '12px', color: '#64748B' }}>
              Sr. #{member.serial_number || member.turn_week} • <strong style={{ color: '#1E293B' }}>{member.name}</strong>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#64748B', cursor: 'pointer' }}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '18px' }}>
          {/* Amount Paid Field */}
          <div style={{ marginBottom: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>
                Amount Paid (₹) *
              </label>
              <span style={{ fontSize: '11px', color: '#1E40AF', fontWeight: 600 }}>
                Agreed / Wk: {formatINR(standardAmount)}
              </span>
            </div>
            <input
              ref={inputRef}
              type="text"
              inputMode="decimal"
              pattern="[0-9.]*"
              autoComplete="off"
              placeholder="0"
              required
              className="tabular-numbers"
              value={amountStr}
              onChange={(e) => handleAmountChange(e.target.value)}
              onFocus={(e) => e.target.select()}
              style={{
                width: '100%',
                background: '#FFFFFF',
                border: '2px solid #1E40AF',
                borderRadius: '4px',
                padding: '10px 12px',
                color: '#1E293B',
                fontSize: '18px',
                fontWeight: 700,
              }}
            />
          </div>

          {/* Status Selection with Icon & Text Pairing */}
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
              Payment Status (Color & Symbol Paired)
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setStatus('paid')}
                style={{
                  padding: '8px',
                  borderRadius: '4px',
                  border: status === 'paid' ? '2px solid #166534' : '1px solid #CBD5E1',
                  background: status === 'paid' ? '#ECFDF5' : '#FFFFFF',
                  color: status === 'paid' ? '#166534' : '#64748B',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ✓ Paid
              </button>
              <button
                type="button"
                onClick={() => setStatus('partial')}
                style={{
                  padding: '8px',
                  borderRadius: '4px',
                  border: status === 'partial' ? '2px solid #92400E' : '1px solid #CBD5E1',
                  background: status === 'partial' ? '#FFFBEB' : '#FFFFFF',
                  color: status === 'partial' ? '#92400E' : '#64748B',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ~ Partial
              </button>
              <button
                type="button"
                onClick={() => setStatus('unpaid')}
                style={{
                  padding: '8px',
                  borderRadius: '4px',
                  border: status === 'unpaid' ? '2px solid #991B1B' : '1px solid #CBD5E1',
                  background: status === 'unpaid' ? '#FEF2F2' : '#FFFFFF',
                  color: status === 'unpaid' ? '#991B1B' : '#64748B',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                — Unpaid
              </button>
            </div>
          </div>

          {/* Date Paid */}
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
              Date Paid
            </label>
            <input
              type="date"
              value={datePaid}
              onChange={(e) => setDatePaid(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 10px',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                fontSize: '13px',
              }}
            />
          </div>

          {/* Remarks */}
          <div style={{ marginBottom: '18px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
              Remarks / Transaction Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g., Paid cash, GPay, paid late"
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

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="btn-primary"
            >
              <Check size={14} /> Save Entry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
