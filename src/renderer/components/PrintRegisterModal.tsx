import React, { useState } from 'react';
import { Scheme } from '../../types';
import { Printer, X, FileSpreadsheet, CheckCircle2, Calendar, FileText } from 'lucide-react';

export type PrintSectionOption = 'all' | 'summary' | number;

interface PrintRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  scheme: Scheme;
  totalWeeks: number;
  selectedSection: PrintSectionOption;
  onSelectSection: (section: PrintSectionOption) => void;
  onConfirmPrint: (section: PrintSectionOption) => void;
}

export const PrintRegisterModal: React.FC<PrintRegisterModalProps> = ({
  isOpen,
  onClose,
  scheme,
  totalWeeks,
  selectedSection,
  onSelectSection,
  onConfirmPrint,
}) => {
  const [localSelection, setLocalSelection] = useState<PrintSectionOption>(selectedSection);

  if (!isOpen) return null;

  const CHUNK_SIZE = 13;
  const numChunks = Math.ceil(totalWeeks / CHUNK_SIZE);
  const quarters = Array.from({ length: numChunks }, (_, i) => {
    const startWk = i * CHUNK_SIZE + 1;
    const endWk = Math.min((i + 1) * CHUNK_SIZE, totalWeeks);
    return { index: i, label: `Quarter ${i + 1} (Weeks ${startWk} to ${endWk})`, startWk, endWk };
  });

  const handlePrint = () => {
    onSelectSection(localSelection);
    onConfirmPrint(localSelection);
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 100 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '560px',
          padding: '24px',
          borderRadius: '8px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
        }}
      >
        {/* Modal Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '6px',
                background: '#EFF6FF',
                border: '1px solid #BFDBFE',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#1E40AF',
              }}
            >
              <Printer size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '17px', fontWeight: 700, color: '#1E293B', margin: 0 }}>
                Print Weekly Register & PDF
              </h2>
              <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>
                {scheme.name} • {totalWeeks} Weeks Cycle
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94A3B8',
              cursor: 'pointer',
              padding: '4px',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Description / Instruction */}
        <p style={{ fontSize: '13px', color: '#475569', marginBottom: '16px', lineHeight: '1.45' }}>
          Select which register period you would like to print or save as PDF. Tables are automatically formatted in <strong>Landscape</strong> with fixed, clean columns to ensure all amounts and dates fit without any wrapping or cutoff.
        </p>

        {/* Section Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', marginBottom: '20px' }}>
          {/* Complete Register Option */}
          <label
            onClick={() => setLocalSelection('all')}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              padding: '12px',
              borderRadius: '6px',
              border: localSelection === 'all' ? '2px solid #1E40AF' : '1px solid #CBD5E1',
              background: localSelection === 'all' ? '#EFF6FF' : '#FFFFFF',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <input
              type="radio"
              name="printOption"
              checked={localSelection === 'all'}
              onChange={() => setLocalSelection('all')}
              style={{ marginTop: '3px' }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontWeight: 700, fontSize: '13px', color: '#1E293B' }}>
                  Complete Register (All {totalWeeks} Weeks + Master Summary)
                </span>
                <span
                  style={{
                    fontSize: '10px',
                    background: '#DCFCE7',
                    color: '#15803D',
                    border: '1px solid #86EFAC',
                    padding: '1px 5px',
                    borderRadius: '3px',
                    fontWeight: 600,
                  }}
                >
                  Recommended
                </span>
              </div>
              <p style={{ fontSize: '11px', color: '#64748B', margin: '3px 0 0 0' }}>
                Prints all {quarters.length} quarterly periods in clean landscape tables followed by the master member balance sheet.
              </p>
            </div>
          </label>

          {/* Quarterly Options */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '8px',
            }}
          >
            {quarters.map((q) => (
              <label
                key={q.index}
                onClick={() => setLocalSelection(q.index)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '9px',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: localSelection === q.index ? '2px solid #1E40AF' : '1px solid #CBD5E1',
                  background: localSelection === q.index ? '#EFF6FF' : '#FFFFFF',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <input
                  type="radio"
                  name="printOption"
                  checked={localSelection === q.index}
                  onChange={() => setLocalSelection(q.index)}
                />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '12px', color: '#1E293B' }}>
                    {q.label}
                  </div>
                  <div style={{ fontSize: '10px', color: '#64748B' }}>
                    13-week landscape sheet
                  </div>
                </div>
              </label>
            ))}
          </div>

          {/* Master Summary Sheet Only */}
          <label
            onClick={() => setLocalSelection('summary')}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              padding: '12px',
              borderRadius: '6px',
              border: localSelection === 'summary' ? '2px solid #1E40AF' : '1px solid #CBD5E1',
              background: localSelection === 'summary' ? '#EFF6FF' : '#FFFFFF',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <input
              type="radio"
              name="printOption"
              checked={localSelection === 'summary'}
              onChange={() => setLocalSelection('summary')}
              style={{ marginTop: '3px' }}
            />
            <div style={{ flex: 1 }}>
              <span style={{ fontWeight: 700, fontSize: '13px', color: '#1E293B' }}>
                Master Member Balance Sheet Only
              </span>
              <p style={{ fontSize: '11px', color: '#64748B', margin: '3px 0 0 0' }}>
                A concise 1–2 page overview showing each member's weekly rate, target expected, total contributed, balance due, and pot payout status.
              </p>
            </div>
          </label>
        </div>

        {/* Pro Tip Callout */}
        <div
          style={{
            background: '#F8FAFC',
            border: '1px solid #E2E8F0',
            borderRadius: '6px',
            padding: '10px 14px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            fontSize: '11px',
            color: '#475569',
          }}
        >
          <Calendar size={14} color="#1E40AF" style={{ marginTop: '1px', flexShrink: 0 }} />
          <div>
            <strong>Print Settings Tip:</strong> In the print preview window, ensure destination is set to <em>Save as PDF</em> or your physical printer. Page orientation will automatically adjust to <strong>Landscape</strong>.
          </div>
        </div>

        {/* Modal Actions */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
            style={{ padding: '8px 16px', fontSize: '13px' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="btn-primary"
            style={{
              padding: '8px 18px',
              fontSize: '13px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#1E40AF',
              borderColor: '#1D4ED8',
            }}
          >
            <Printer size={15} /> Print / Save PDF
          </button>
        </div>
      </div>
    </div>
  );
};
