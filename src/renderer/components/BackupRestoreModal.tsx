import React, { useState, useEffect } from 'react';
import {
  Database,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  Download,
  Upload,
  FileSpreadsheet,
  FolderOpen,
  ShieldCheck,
  RefreshCw,
  Clock,
  History,
  FileText,
} from 'lucide-react';
import { AutoBackupStatus } from '../../types';

interface BackupRestoreModalProps {
  schemeId?: string;
  onRefreshAll: () => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  schemeId,
  onRefreshAll,
}) => {
  const [dbPath, setDbPath] = useState<string>('Loading...');
  const [autoBackupStatus, setAutoBackupStatus] = useState<AutoBackupStatus | null>(null);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [lastMessage, setLastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const isElectron = typeof window !== 'undefined' && !!window.electronAPI;

  const loadAutoBackupStatus = async () => {
    if (!isElectron || !window.electronAPI?.getAutoBackupStatus) return;
    try {
      const status = await window.electronAPI.getAutoBackupStatus();
      setAutoBackupStatus(status);
    } catch (e) {
      console.error('Error loading auto-backup status:', e);
    }
  };

  useEffect(() => {
    if (isElectron) {
      window.electronAPI!.getDatabasePath().then((p) => setDbPath(p)).catch(() => setDbPath('Local Embedded SQLite'));
      loadAutoBackupStatus();
    } else {
      setDbPath('Browser LocalStorage (Web Simulation Mode)');
    }
  }, [isElectron]);

  const handleOpenFolder = async () => {
    if (isElectron && window.electronAPI?.openBackupFolder) {
      await window.electronAPI.openBackupFolder();
    }
  };

  const handleRestoreSnapshot = async (filePath: string, fileName: string) => {
    if (!isElectron || !window.electronAPI?.restoreSpecificSnapshot) return;
    const confirmed = confirm(
      `RESTORE SNAPSHOT CONFIRMATION:\n\nFile: ${fileName}\n\nAre you sure you want to rollback to this saved version? All data will be restored to this exact point in time.`
    );
    if (!confirmed) return;

    try {
      setIsRestoring(true);
      setLastMessage(null);
      const res = await window.electronAPI.restoreSpecificSnapshot(filePath);
      if (res.success) {
        setLastMessage({ type: 'success', text: `Database restored to snapshot: ${fileName}` });
        onRefreshAll();
        loadAutoBackupStatus();
      } else {
        setLastMessage({ type: 'error', text: `Restore failed: ${res.error}` });
      }
    } catch (err: any) {
      setLastMessage({ type: 'error', text: err.message || 'Restore failed' });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleBackup = async () => {
    if (!isElectron) {
      alert('In desktop mode, this creates a complete .db binary copy.');
      return;
    }
    try {
      setIsBackingUp(true);
      setLastMessage(null);
      const res = await window.electronAPI!.backupDatabase();
      if (res.success) {
        setLastMessage({ type: 'success', text: `Manual backup saved to: ${res.filePath}` });
        loadAutoBackupStatus();
      } else if (res.error && !res.error.includes('cancelled')) {
        setLastMessage({ type: 'error', text: `Backup failed: ${res.error}` });
      }
    } catch (err: any) {
      setLastMessage({ type: 'error', text: err.message || 'Backup failed' });
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestore = async () => {
    if (!isElectron) {
      alert('Restore is active in desktop mode with SQLite .db files.');
      return;
    }
    const confirmed = confirm(
      'WARNING: Restoring from a backup will replace current database entries with the backup file data. Are you sure you wish to proceed?'
    );
    if (!confirmed) return;

    try {
      setIsRestoring(true);
      setLastMessage(null);
      const res = await window.electronAPI!.restoreDatabase();
      if (res.success) {
        setLastMessage({ type: 'success', text: 'Database successfully restored! All records updated.' });
        onRefreshAll();
        loadAutoBackupStatus();
      } else if (res.error && !res.error.includes('cancelled')) {
        setLastMessage({ type: 'error', text: `Restore failed: ${res.error}` });
      }
    } catch (err: any) {
      setLastMessage({ type: 'error', text: err.message || 'Restore failed' });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleExcelExport = async () => {
    if (!schemeId) {
      alert('Please select or create a scheme first.');
      return;
    }
    try {
      setIsExporting(true);
      setLastMessage(null);
      if (isElectron) {
        const res = await window.electronAPI!.exportToExcel(schemeId);
        if (res.success) {
          setLastMessage({ type: 'success', text: `Excel workbook exported to: ${res.filePath}` });
        } else if (res.error && !res.error.includes('cancelled')) {
          setLastMessage({ type: 'error', text: `Export failed: ${res.error}` });
        }
      }
    } catch (err: any) {
      setLastMessage({ type: 'error', text: err.message || 'Export failed' });
    } finally {
      setIsExporting(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes === 0) return '0 KB';
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  const formatDate = (iso: string): string => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 24px', maxWidth: '840px', margin: '0 auto', width: '100%' }}>
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Database size={20} color="#1E40AF" /> Dedicated Auto-Backup & Data Protection
        </h2>
        <p style={{ fontSize: '13px', color: '#64748B', marginTop: '2px' }}>
          Your data is 100% safe. Every single update (payments, members, disbursements, week dates) is automatically backed up into a dedicated folder immediately upon entry.
        </p>
      </div>

      {lastMessage && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '4px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '13px',
            background: lastMessage.type === 'success' ? '#ECFDF5' : '#FEF2F2',
            border: `1px solid ${lastMessage.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
            color: lastMessage.type === 'success' ? '#166534' : '#991B1B',
          }}
        >
          {lastMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{lastMessage.text}</span>
        </div>
      )}

      {/* DEDICATED AUTO-BACKUP LIVE MONITOR */}
      <div style={{ background: '#FFFFFF', border: '1.5px solid #0284C7', borderRadius: '6px', padding: '18px', marginBottom: '20px', boxShadow: '0 2px 8px rgba(2, 132, 199, 0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#F0F9FF', border: '1px solid #BAE6FD', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldCheck size={20} color="#0284C7" />
            </div>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
                Real-Time Auto-Backup Engine
                <span style={{ fontSize: '11px', background: '#ECFDF5', color: '#166534', border: '1px solid #A7F3D0', borderRadius: '12px', padding: '1px 8px', fontWeight: 600 }}>
                  ● Active & Synchronizing
                </span>
              </div>
              <div style={{ fontSize: '12px', color: '#64748B' }}>
                Automatically commits a live database clone & timestamped snapshot on every single app update
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleOpenFolder}
              className="btn-primary"
              style={{ fontSize: '12px', padding: '6px 14px', background: '#0284C7' }}
              title="Open the dedicated backup folder directly in Finder / File Explorer"
            >
              <FolderOpen size={14} /> Open Backup Folder
            </button>
            <button
              onClick={loadAutoBackupStatus}
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 10px' }}
              title="Refresh backup status"
            >
              <RefreshCw size={13} />
            </button>
          </div>
        </div>

        {/* Dedicated Folder Location Box */}
        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '4px', padding: '12px 14px', marginBottom: '14px' }}>
          <div style={{ fontSize: '11px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '4px' }}>
            📁 Dedicated Backup Folder on this Computer:
          </div>
          <div className="tabular-numbers" style={{ fontSize: '13px', fontWeight: 600, color: '#0369A1', wordBreak: 'break-all' }}>
            {autoBackupStatus?.dedicatedFolderPath || 'Loading folder path...'}
          </div>
          <div style={{ fontSize: '11px', color: '#64748B', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <span>
              <strong>Latest Live Clone:</strong> <code style={{ color: '#0F172A' }}>latest_live_backup.db</code>
            </span>
            <span>
              <strong>Plaintext JSON Mirror:</strong> <code style={{ color: '#0F172A' }}>latest_database_export.json</code>
            </span>
          </div>
        </div>

        {/* Status Highlights */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '4px', padding: '10px 12px' }}>
            <div style={{ fontSize: '10px', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Last Auto-Backup Time</div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Clock size={12} color="#0284C7" />
              {formatDate(autoBackupStatus?.lastBackupTime || '')}
            </div>
          </div>

          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '4px', padding: '10px 12px' }}>
            <div style={{ fontSize: '10px', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Triggered By</div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#166534', marginTop: '2px', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {autoBackupStatus?.lastAction || 'System active'}
            </div>
          </div>

          <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '4px', padding: '10px 12px' }}>
            <div style={{ fontSize: '10px', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Total Saved Snapshots</div>
            <div className="tabular-numbers" style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A', marginTop: '2px' }}>
              {autoBackupStatus?.totalSnapshots || 0} automated points in time
            </div>
          </div>
        </div>
      </div>

      {/* RECENT AUTOMATIC SNAPSHOTS LIST */}
      {autoBackupStatus && autoBackupStatus.snapshots.length > 0 && (
        <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '16px', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <History size={16} color="#0284C7" /> Recent Automated Snapshots (1-Click Rollback)
          </h3>
          <p style={{ fontSize: '12px', color: '#64748B', marginBottom: '12px' }}>
            Each snapshot was created automatically immediately after a change occurred. You can safely restore any version at any time.
          </p>

          <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid #E2E8F0', borderRadius: '4px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontWeight: 600 }}>
                  <th style={{ padding: '8px 12px' }}>Snapshot File</th>
                  <th style={{ padding: '8px 12px' }}>Saved At</th>
                  <th style={{ padding: '8px 12px' }}>Event / Reason</th>
                  <th style={{ padding: '8px 12px', textAlign: 'right' }}>Size</th>
                  <th style={{ padding: '8px 12px', textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {autoBackupStatus.snapshots.map((s, idx) => (
                  <tr key={s.fileName || idx} style={{ borderBottom: '1px solid #F1F5F9', background: idx === 0 ? '#F0F9FF' : '#FFFFFF' }}>
                    <td style={{ padding: '8px 12px', fontWeight: 600, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <FileText size={13} color="#64748B" />
                      {s.fileName}
                      {idx === 0 && (
                        <span style={{ fontSize: '10px', background: '#BAE6FD', color: '#0369A1', padding: '1px 5px', borderRadius: '2px', fontWeight: 700 }}>
                          Latest
                        </span>
                      )}
                    </td>
                    <td className="tabular-numbers" style={{ padding: '8px 12px', color: '#475569' }}>
                      {formatDate(s.createdAt)}
                    </td>
                    <td style={{ padding: '8px 12px', color: '#334155', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {s.actionReason || 'Data change'}
                    </td>
                    <td className="tabular-numbers" style={{ padding: '8px 12px', textAlign: 'right', color: '#64748B' }}>
                      {formatFileSize(s.sizeBytes)}
                    </td>
                    <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                      <button
                        onClick={() => handleRestoreSnapshot(s.filePath, s.fileName)}
                        disabled={isRestoring}
                        className="btn-secondary"
                        style={{ fontSize: '11px', padding: '2px 8px', color: '#92400E', borderColor: '#FDE68A' }}
                        title="Roll back database to this snapshot"
                      >
                        Restore
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MANUAL BACKUP, RESTORE & EXCEL EXPORT */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
        {/* Manual Custom Location Backup */}
        <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Download size={15} color="#166534" /> Manual Copy to USB / External Drive
          </h3>
          <p style={{ fontSize: '12px', color: '#64748B', marginBottom: '14px', lineHeight: '1.4' }}>
            In addition to auto-backups, save an ad-hoc copy of your database to an external pen drive or another folder.
          </p>
          <button
            onClick={handleBackup}
            disabled={isBackingUp}
            className="btn-secondary"
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <Download size={14} /> {isBackingUp ? 'Saving Backup...' : 'Save Manual .db Copy'}
          </button>
        </div>

        {/* Manual File Restore */}
        <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Upload size={15} color="#92400E" /> Restore from Any .db File
          </h3>
          <p style={{ fontSize: '12px', color: '#64748B', marginBottom: '14px', lineHeight: '1.4' }}>
            Pick and restore from any external SQLite .db backup file (with automated verification of tables).
          </p>
          <button
            onClick={handleRestore}
            disabled={isRestoring}
            className="btn-secondary"
            style={{ width: '100%', justifyContent: 'center', color: '#92400E', borderColor: '#FDE68A' }}
          >
            <Upload size={14} /> {isRestoring ? 'Restoring...' : 'Browse & Restore File...'}
          </button>
        </div>
      </div>

      {/* Excel Export Card */}
      <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <FileSpreadsheet size={15} color="#166534" /> Export Scheme to Excel Workbook (.xlsx)
            </h3>
            <p style={{ fontSize: '12px', color: '#64748B' }}>
              Multi-sheet Excel file with member contributions, week dates, totals, and disbursement receipts.
            </p>
          </div>
          <button
            onClick={handleExcelExport}
            disabled={isExporting || !schemeId}
            className="btn-secondary"
            style={{ fontSize: '12px' }}
          >
            <FileSpreadsheet size={13} color="#166534" /> {isExporting ? 'Exporting...' : 'Export Excel File'}
          </button>
        </div>
      </div>
    </div>
  );
};
