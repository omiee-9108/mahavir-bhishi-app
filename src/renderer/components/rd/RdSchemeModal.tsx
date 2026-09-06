import React, { useState, useEffect } from 'react';
import { RdScheme } from '../../../types';
import { X, Calendar, Percent, Clock, AlertCircle } from 'lucide-react';
import { getTodayDate } from '../../utils/date';

interface RdSchemeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<RdScheme, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
  schemeToEdit?: RdScheme | null;
}

export const RdSchemeModal: React.FC<RdSchemeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  schemeToEdit,
}) => {
  const [name, setName] = useState('');
  const [tenureMonths, setTenureMonths] = useState(12);
  const [startDate, setStartDate] = useState(getTodayDate());
  const [status, setStatus] = useState<'active' | 'completed' | 'archived'>('active');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (schemeToEdit) {
      setName(schemeToEdit.name);
      setTenureMonths(schemeToEdit.tenure_months);
      setStartDate(schemeToEdit.start_date);
      setStatus(schemeToEdit.status);
    } else {
      setName('Mahavir 1-Year Monthly RD 2026');
      setTenureMonths(12);
      setStartDate(getTodayDate());
      setStatus('active');
    }
    setError('');
  }, [schemeToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a scheme name.');
      return;
    }
    if (tenureMonths < 12) {
      setError('Duration must be at least 12 months (1 Year). Recurring deposits cannot be less than 1 year.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');
      await onSave({
        name: name.trim(),
        tenure_months: tenureMonths,
        annual_interest_rate: schemeToEdit?.annual_interest_rate || 0,
        compounding_frequency: schemeToEdit?.compounding_frequency || 'simple',
        start_date: startDate,
        status,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save RD scheme');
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
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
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
              {schemeToEdit ? 'Edit Monthly RD Scheme' : 'Create Monthly Recurring Deposit Scheme'}
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#A7F3D0' }}>
              Set up a separate monthly recurring deposit scheme
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            style={{
              background: 'none',
              border: 'none',
              color: '#FFFFFF',
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              padding: '4px',
            }}
          >
            <X size={18} />
          </button>
        </div>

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
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <AlertCircle size={15} /> {error}
            </div>
          )}

          {/* Scheme Name */}
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
              Scheme Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mahavir 1-Year Monthly RD 2026"
              style={{
                width: '100%',
                padding: '8px 10px',
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                fontSize: '13px',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            {/* Tenure in Months */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} />
                Default Duration *
              </label>
              <select
                value={tenureMonths}
                onChange={(e) => setTenureMonths(parseInt(e.target.value))}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  fontSize: '13px',
                  fontWeight: 600,
                  background: '#FFFFFF',
                }}
              >
                <option value={12}>1 Year (12 Months)</option>
                <option value={24}>2 Years (24 Months)</option>
                <option value={36}>3 Years (36 Months)</option>
                <option value={48}>4 Years (48 Months)</option>
                <option value={60}>5 Years (60 Months)</option>
              </select>
            </div>

            {/* Start Date */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                <Calendar size={12} style={{ display: 'inline', marginRight: '4px' }} />
                Start Date (Month 1) *
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  fontSize: '13px',
                }}
              />
            </div>
          </div>

          {/* Form Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '22px' }}>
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
              {isSubmitting ? 'Saving...' : schemeToEdit ? 'Save Changes' : 'Create RD Scheme'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
