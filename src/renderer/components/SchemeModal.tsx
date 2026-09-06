import React, { useState, useEffect } from 'react';
import { Scheme } from '../../types';
import { X, Check, Trash2 } from 'lucide-react';
import { getTodayDate } from '../utils/date';
import { parseAmount, formatINR } from '../utils/currency';

interface SchemeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<Scheme, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
  onUpdate?: (id: string, updates: Partial<Scheme>) => Promise<any>;
  onDelete?: (id: string) => Promise<any>;
  initialScheme?: Scheme | null;
}

export const SchemeModal: React.FC<SchemeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onUpdate,
  onDelete,
  initialScheme,
}) => {
  const [name, setName] = useState('');
  const [totalWeeksStr, setTotalWeeksStr] = useState('51');
  const [contributionAmount, setContributionAmount] = useState(1000);
  const [startDate, setStartDate] = useState(getTodayDate());
  const [status, setStatus] = useState<'active' | 'completed' | 'archived'>('active');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (initialScheme) {
      setName(initialScheme.name);
      setTotalWeeksStr(String(initialScheme.total_weeks || 51));
      setContributionAmount(initialScheme.contribution_amount);
      setStartDate(initialScheme.start_date);
      setStatus(initialScheme.status);
    } else {
      setName('');
      setTotalWeeksStr('51');
      setContributionAmount(1000);
      setStartDate(getTodayDate());
      setStatus('active');
    }
    setShowDeleteConfirm(false);
  }, [initialScheme, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedWeeks = Math.max(1, parseInt(totalWeeksStr, 10) || 51);

    try {
      setIsSubmitting(true);
      if (initialScheme && onUpdate) {
        await onUpdate(initialScheme.id, {
          name: name.trim(),
          total_weeks: parsedWeeks,
          contribution_amount: Number(contributionAmount),
          start_date: startDate,
          status,
        });
      } else {
        await onSave({
          name: name.trim(),
          frequency: 'weekly',
          total_weeks: parsedWeeks,
          contribution_amount: Number(contributionAmount),
          start_date: startDate,
          status,
        });
      }
      onClose();
    } catch (err: any) {
      alert('Error saving scheme: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!initialScheme || !onDelete) return;
    try {
      setIsSubmitting(true);
      await onDelete(initialScheme.id);
      onClose();
    } catch (err: any) {
      alert('Error deleting scheme: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '480px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B' }}>
            {initialScheme ? 'Edit Scheme Settings' : 'Create New Bhishi Scheme'}
          </h3>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#64748B', cursor: 'pointer' }}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '18px' }}>
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
              Scheme Name / Group Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Diwali Bhishi 2026, Weekly 1000 Group"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 10px',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                fontSize: '13px',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Total Weeks (Cycle Length) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                required
                className="tabular-numbers"
                placeholder="51"
                value={totalWeeksStr}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9]/g, '');
                  setTotalWeeksStr(val);
                }}
                onFocus={(e) => e.target.select()}
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  fontSize: '13px',
                }}
              />
              <span style={{ fontSize: '11px', color: '#64748B' }}>e.g. 50 or 51 weeks</span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Cycle Start Date *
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

          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
              Scheme Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              style={{
                width: '100%',
                padding: '7px 10px',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                fontSize: '13px',
              }}
            >
              <option value="active">Active (Ongoing)</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '10px 12px', marginBottom: '18px', fontSize: '12px', color: '#475569' }}>
            <div>Frequency: <strong>Weekly Only</strong></div>
            <div style={{ marginTop: '3px', color: '#1E40AF' }}>
              Individual Payment Amounts: <strong>Enter custom weekly amounts per member in the Members tab.</strong>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            {initialScheme && onDelete ? (
              showDeleteConfirm ? (
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', color: '#991B1B' }}>Confirm delete?</span>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isSubmitting}
                    style={{
                      background: '#991B1B',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '3px',
                      padding: '4px 8px',
                      fontSize: '11px',
                      cursor: 'pointer',
                    }}
                  >
                    Yes, Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="btn-secondary"
                    style={{ padding: '4px 8px', fontSize: '11px' }}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="btn-secondary"
                  style={{ color: '#991B1B', borderColor: '#FECACA' }}
                >
                  <Trash2 size={13} /> Delete
                </button>
              )
            ) : <div />}

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary"
              >
                <Check size={14} /> {initialScheme ? 'Update Scheme' : 'Create Scheme'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
