import React, { useState, useEffect } from 'react';
import { Calendar, Check, X, RefreshCw } from 'lucide-react';
import { formatDate, getTodayDate } from '../utils/date';

interface WeekDateModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetWeek: number | null; // If null, open in schedule manager mode
  totalWeeks: number;
  getWeekDate: (weekNumber: number) => string;
  onSaveWeekDate: (weekNumber: number, weekDate: string, cascade: boolean) => Promise<void>;
  onBulkSaveWeekDates: (weeks: { week_number: number; week_date: string }[]) => Promise<void>;
}

export const WeekDateModal: React.FC<WeekDateModalProps> = ({
  isOpen,
  onClose,
  targetWeek,
  totalWeeks,
  getWeekDate,
  onSaveWeekDate,
  onBulkSaveWeekDates,
}) => {
  const [activeTab, setActiveTab] = useState<'single' | 'schedule'>('single');
  const [singleDate, setSingleDate] = useState<string>('');
  const [cascade, setCascade] = useState<boolean>(true);
  const [scheduleDates, setScheduleDates] = useState<{ week_number: number; week_date: string }[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (targetWeek !== null) {
        setActiveTab('single');
        setSingleDate(getWeekDate(targetWeek) || getTodayDate());
        setCascade(true);
      } else {
        setActiveTab('schedule');
      }

      // Initialize all schedule dates
      const list: { week_number: number; week_date: string }[] = [];
      for (let i = 1; i <= totalWeeks; i++) {
        list.push({
          week_number: i,
          week_date: getWeekDate(i) || getTodayDate(),
        });
      }
      setScheduleDates(list);
    }
  }, [isOpen, targetWeek, totalWeeks, getWeekDate]);

  if (!isOpen) return null;

  const currentWeekNum = targetWeek || 1;

  const handleSingleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleDate) return;
    setIsSaving(true);
    try {
      await onSaveWeekDate(currentWeekNum, singleDate, cascade);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleScheduleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onBulkSaveWeekDates(scheduleDates);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleScheduleDateChange = (weekNum: number, newDate: string) => {
    setScheduleDates(prev =>
      prev.map(w => (w.week_number === weekNum ? { ...w, week_date: newDate } : w))
    );
  };

  const handleRecalculateFromWeek1 = () => {
    const base = scheduleDates.find(w => w.week_number === 1)?.week_date || getTodayDate();
    const baseDate = new Date(base);
    const updated = scheduleDates.map(w => {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + (w.week_number - 1) * 7);
      return {
        week_number: w.week_number,
        week_date: d.toISOString().slice(0, 10),
      };
    });
    setScheduleDates(updated);
  };

  const getDayName = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString('en-IN', { weekday: 'short' });
    } catch {
      return '';
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '16px',
        backdropFilter: 'blur(2px)',
      }}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '8px',
          width: '100%',
          maxWidth: activeTab === 'schedule' ? '620px' : '460px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
          border: '1px solid #CBD5E1',
          overflow: 'hidden',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid #E2E8F0',
            background: '#F8FAFC',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                background: '#EFF6FF',
                color: '#1E40AF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Calendar size={18} />
            </div>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#1E293B' }}>
                {activeTab === 'single' ? `Set Date for Week ${currentWeekNum}` : 'Manage Week Collection Schedule'}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>
                Admin-controlled draw & collection dates
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#64748B', cursor: 'pointer', padding: '4px' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Switcher */}
        <div style={{ display: 'flex', borderBottom: '1px solid #E2E8F0', background: '#F1F5F9' }}>
          <button
            onClick={() => setActiveTab('single')}
            style={{
              flex: 1,
              padding: '9px 12px',
              border: 'none',
              borderBottom: activeTab === 'single' ? '2px solid #1E40AF' : '2px solid transparent',
              background: activeTab === 'single' ? '#FFFFFF' : 'transparent',
              color: activeTab === 'single' ? '#1E40AF' : '#64748B',
              fontWeight: 700,
              fontSize: '12px',
              cursor: 'pointer',
            }}
          >
            Week {currentWeekNum} Date
          </button>
          <button
            onClick={() => setActiveTab('schedule')}
            style={{
              flex: 1,
              padding: '9px 12px',
              border: 'none',
              borderBottom: activeTab === 'schedule' ? '2px solid #1E40AF' : '2px solid transparent',
              background: activeTab === 'schedule' ? '#FFFFFF' : 'transparent',
              color: activeTab === 'schedule' ? '#1E40AF' : '#64748B',
              fontWeight: 700,
              fontSize: '12px',
              cursor: 'pointer',
            }}
          >
            All Weeks Schedule ({totalWeeks} Weeks)
          </button>
        </div>

        {/* Content Body */}
        {activeTab === 'single' ? (
          <form onSubmit={handleSingleSave} style={{ padding: '20px' }}>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                Date for Week {currentWeekNum} *
              </label>
              <input
                type="date"
                required
                value={singleDate}
                onChange={(e) => setSingleDate(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '6px',
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#1E293B',
                  outline: 'none',
                }}
              />
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '4px' }}>
                Selected: <strong>{formatDate(singleDate)}</strong> ({getDayName(singleDate)})
              </div>
            </div>

            {/* Quick Helper Shortcuts */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '18px' }}>
              <button
                type="button"
                onClick={() => setSingleDate(getTodayDate())}
                style={{
                  background: '#F1F5F9',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  color: '#334155',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                Set Today
              </button>
              {currentWeekNum > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const prev = getWeekDate(currentWeekNum - 1);
                    if (prev) {
                      const d = new Date(prev);
                      d.setDate(d.getDate() + 7);
                      setSingleDate(d.toISOString().slice(0, 10));
                    }
                  }}
                  style={{
                    background: '#F1F5F9',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    padding: '4px 10px',
                    fontSize: '11px',
                    color: '#334155',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  +7 Days from Week {currentWeekNum - 1}
                </button>
              )}
            </div>

            {/* Cascade Option */}
            {currentWeekNum < totalWeeks && (
              <div
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '6px',
                  padding: '12px',
                  marginBottom: '20px',
                }}
              >
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={cascade}
                    onChange={(e) => setCascade(e.target.checked)}
                    style={{ marginTop: '2px', cursor: 'pointer' }}
                  />
                  <div>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#1E293B' }}>
                      Auto-shift subsequent weeks (+7 days each)
                    </span>
                    <p style={{ fontSize: '11px', color: '#64748B', marginTop: '2px', lineHeight: 1.4 }}>
                      Automatically updates Week {currentWeekNum + 1} to Week {totalWeeks} sequentially starting 7 days after this date.
                    </p>
                  </div>
                </label>
              </div>
            )}

            {/* Footer Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary"
                style={{ fontSize: '13px', padding: '7px 16px' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="btn-primary"
                style={{ fontSize: '13px', padding: '7px 18px' }}
              >
                <Check size={15} /> {isSaving ? 'Saving...' : 'Save Week Date'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleScheduleSave} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            {/* Toolbar for Schedule */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 18px',
                background: '#F8FAFC',
                borderBottom: '1px solid #E2E8F0',
              }}
            >
              <span style={{ fontSize: '12px', color: '#64748B' }}>
                Set the exact collection date for each week independently:
              </span>
              <button
                type="button"
                onClick={handleRecalculateFromWeek1}
                title="Recalculate all subsequent dates as +7 days from Week 1"
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  padding: '3px 8px',
                  fontSize: '11px',
                  color: '#1E40AF',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <RefreshCw size={11} /> Reset +7 Days from Wk 1
              </button>
            </div>

            {/* Scrollable list of weeks */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '12px 18px', maxHeight: '420px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ background: '#F1F5F9', borderBottom: '1px solid #CBD5E1', color: '#475569', textAlign: 'left' }}>
                    <th style={{ padding: '6px 10px', width: '70px' }}>Week</th>
                    <th style={{ padding: '6px 10px' }}>Collection Date</th>
                    <th style={{ padding: '6px 10px', width: '90px' }}>Day</th>
                    <th style={{ padding: '6px 10px', width: '110px' }}>Formatted</th>
                  </tr>
                </thead>
                <tbody>
                  {scheduleDates.map((item) => (
                    <tr key={item.week_number} style={{ borderBottom: '1px solid #E2E8F0' }}>
                      <td style={{ padding: '7px 10px', fontWeight: 700, color: '#1E293B' }}>
                        Wk {item.week_number}
                      </td>
                      <td style={{ padding: '6px 10px' }}>
                        <input
                          type="date"
                          required
                          value={item.week_date}
                          onChange={(e) => handleScheduleDateChange(item.week_number, e.target.value)}
                          style={{
                            width: '100%',
                            maxWidth: '170px',
                            padding: '4px 8px',
                            border: '1px solid #CBD5E1',
                            borderRadius: '4px',
                            fontSize: '12px',
                            color: '#1E293B',
                            fontWeight: 600,
                          }}
                        />
                      </td>
                      <td style={{ padding: '7px 10px', color: '#64748B', fontWeight: 600 }}>
                        {getDayName(item.week_date)}
                      </td>
                      <td style={{ padding: '7px 10px', color: '#1E293B', fontWeight: 600 }}>
                        {formatDate(item.week_date)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer Buttons */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                padding: '12px 18px',
                borderTop: '1px solid #E2E8F0',
                background: '#F8FAFC',
              }}
            >
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary"
                style={{ fontSize: '13px', padding: '7px 16px' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="btn-primary"
                style={{ fontSize: '13px', padding: '7px 18px' }}
              >
                <Check size={15} /> {isSaving ? 'Saving...' : 'Save All Week Dates'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
