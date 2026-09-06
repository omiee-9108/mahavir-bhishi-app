import React from 'react';
import { Scheme } from '../../types';
import appLogo from '../assets/logo.jpg';
import {
  TableProperties,
  Users,
  Coins,
  FileSpreadsheet,
  Database,
  Plus,
  Printer,
  FileDown,
  Layers,
  Edit2,
  Calendar,
  FolderOpen,
} from 'lucide-react';
import { formatINR } from '../utils/currency';

interface NavbarProps {
  currentModule: 'bhishi' | 'rd';
  onSelectModule: (module: 'bhishi' | 'rd') => void;
  schemes: Scheme[];
  activeScheme: Scheme | null;
  activeSchemeId: string;
  onSelectScheme: (id: string) => void;
  onOpenNewSchemeModal: () => void;
  onOpenEditSchemeModal: () => void;
  activeTab: 'register' | 'members' | 'payouts' | 'reports' | 'backup';
  onSelectTab: (tab: 'register' | 'members' | 'payouts' | 'reports' | 'backup') => void;
  onExportExcel: () => void;
  onPrint: () => void;
  memberCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentModule,
  onSelectModule,
  schemes,
  activeScheme,
  activeSchemeId,
  onSelectScheme,
  onOpenNewSchemeModal,
  onOpenEditSchemeModal,
  activeTab,
  onSelectTab,
  onExportExcel,
  onPrint,
  memberCount,
}) => {
  return (
    <header className="no-print" style={{ background: '#FFFFFF', borderBottom: '1px solid #CBD5E1' }}>
      {/* Top Bar: Brand, Module Switcher, Scheme Selector, Quick Actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 20px', borderBottom: '1px solid #E2E8F0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img
              src={appLogo}
              alt="Mahavir Bhishi Logo"
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                boxShadow: '0 2px 8px rgba(30, 58, 138, 0.22)',
                border: '1.5px solid #E2E8F0',
                objectFit: 'cover',
              }}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: '15px', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '8px', letterSpacing: '-0.2px' }}>
                MAHAVIR FINANCIAL LEDGER
                <span style={{ fontSize: '10px', background: '#EFF6FF', color: '#1E40AF', padding: '1px 6px', borderRadius: '3px', border: '1px solid #BFDBFE', fontWeight: 600 }}>
                  Offline
                </span>
              </div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>
                {currentModule === 'bhishi' ? 'Weekly Bhishi Savings & Payout System' : 'Monthly Recurring Deposit (RD) System'}
              </div>
            </div>
          </div>

          <div style={{ height: '24px', width: '1px', background: '#CBD5E1', margin: '0 2px' }} />

          {/* Top Level Module Switcher (Totally Separated) */}
          <div
            style={{
              display: 'flex',
              background: '#F1F5F9',
              padding: '3px',
              borderRadius: '6px',
              border: '1px solid #CBD5E1',
            }}
          >
            <button
              onClick={() => onSelectModule('bhishi')}
              style={{
                padding: '5px 12px',
                fontSize: '12px',
                fontWeight: currentModule === 'bhishi' ? 700 : 500,
                background: currentModule === 'bhishi' ? '#1E40AF' : 'transparent',
                color: currentModule === 'bhishi' ? '#FFFFFF' : '#475569',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                transition: 'all 0.15s ease',
              }}
            >
              🤝 Weekly Bhishi
            </button>
            <button
              onClick={() => onSelectModule('rd')}
              style={{
                padding: '5px 12px',
                fontSize: '12px',
                fontWeight: currentModule === 'rd' ? 700 : 500,
                background: currentModule === 'rd' ? '#047857' : 'transparent',
                color: currentModule === 'rd' ? '#FFFFFF' : '#475569',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                transition: 'all 0.15s ease',
              }}
            >
              🏦 Monthly RD
            </button>
          </div>

          {currentModule === 'bhishi' && (
            <>
              <div style={{ height: '24px', width: '1px', background: '#CBD5E1', margin: '0 2px' }} />

              {/* Bhishi Scheme Selector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={15} color="#64748B" />
                <select
                  value={activeSchemeId}
                  onChange={(e) => onSelectScheme(e.target.value)}
                  style={{
                    background: '#FFFFFF',
                    color: '#1E293B',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    padding: '5px 10px',
                    fontSize: '13px',
                    fontWeight: 600,
                    outline: 'none',
                    cursor: 'pointer',
                    minWidth: '200px',
                  }}
                >
                  {schemes.length === 0 && <option value="">No Schemes Created</option>}
                  {schemes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.total_weeks} Wk)
                    </option>
                  ))}
                </select>

                <button
                  onClick={onOpenNewSchemeModal}
                  title="Create New Bhishi Scheme"
                  className="btn-primary"
                  style={{ padding: '5px 10px', fontSize: '12px' }}
                >
                  <Plus size={13} /> New Scheme
                </button>

                {activeScheme && (
                  <button
                    onClick={onOpenEditSchemeModal}
                    title="Edit Scheme Settings"
                    className="btn-secondary"
                    style={{ padding: '5px 8px', fontSize: '12px', color: '#475569' }}
                  >
                    <Edit2 size={12} /> Edit
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right quick actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {currentModule === 'bhishi' && activeScheme && (
            <>
              <button
                onClick={onExportExcel}
                title="Export entire register and totals to Excel (.xlsx)"
                className="btn-secondary"
                style={{ fontSize: '12px', padding: '5px 10px' }}
              >
                <FileSpreadsheet size={13} color="#166534" /> Export Excel
              </button>

              <button
                onClick={onPrint}
                title="Print physical paper register layout"
                className="btn-secondary"
                style={{ fontSize: '12px', padding: '5px 10px' }}
              >
                <Printer size={13} color="#475569" /> Print
              </button>
            </>
          )}

          <button
            onClick={() => {
              if (window.electronAPI?.openAppFolder) {
                window.electronAPI.openAppFolder();
              }
            }}
            title="Open Mahavir Bhishi Project & Data Folder in Finder"
            className="btn-secondary"
            style={{ fontSize: '12px', padding: '5px 10px', color: '#1E40AF', borderColor: '#BFDBFE', background: '#EFF6FF' }}
          >
            <FolderOpen size={13} color="#1E40AF" /> Open Folder
          </button>
        </div>
      </div>

      {/* Second Row: Navigation Tabs and Active Scheme Metadata (for Bhishi) */}
      {currentModule === 'bhishi' && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px', background: '#F8FAFC' }}>
          <div style={{ display: 'flex', gap: '2px' }}>
            <button
              onClick={() => onSelectTab('register')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 14px',
                fontSize: '13px',
                fontWeight: activeTab === 'register' ? 600 : 500,
                color: activeTab === 'register' ? '#1E40AF' : '#64748B',
                borderBottom: activeTab === 'register' ? '2px solid #1E40AF' : '2px solid transparent',
                background: 'transparent',
                borderTop: 'none',
                borderLeft: 'none',
                borderRight: 'none',
                cursor: 'pointer',
              }}
            >
              <TableProperties size={15} /> Contribution Register
            </button>

            <button
              onClick={() => onSelectTab('members')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 14px',
                fontSize: '13px',
                fontWeight: activeTab === 'members' ? 600 : 500,
                color: activeTab === 'members' ? '#1E40AF' : '#64748B',
                borderBottom: activeTab === 'members' ? '2px solid #1E40AF' : '2px solid transparent',
                background: 'transparent',
                borderTop: 'none',
                borderLeft: 'none',
                borderRight: 'none',
                cursor: 'pointer',
              }}
            >
              <Users size={15} /> Members ({memberCount})
            </button>

            <button
              onClick={() => onSelectTab('payouts')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 14px',
                fontSize: '13px',
                fontWeight: activeTab === 'payouts' ? 600 : 500,
                color: activeTab === 'payouts' ? '#1E40AF' : '#64748B',
                borderBottom: activeTab === 'payouts' ? '2px solid #1E40AF' : '2px solid transparent',
                background: 'transparent',
                borderTop: 'none',
                borderLeft: 'none',
                borderRight: 'none',
                cursor: 'pointer',
              }}
            >
              <Coins size={15} /> Payouts & Interest
            </button>

            <button
              onClick={() => onSelectTab('reports')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 14px',
                fontSize: '13px',
                fontWeight: activeTab === 'reports' ? 600 : 500,
                color: activeTab === 'reports' ? '#1E40AF' : '#64748B',
                borderBottom: activeTab === 'reports' ? '2px solid #1E40AF' : '2px solid transparent',
                background: 'transparent',
                borderTop: 'none',
                borderLeft: 'none',
                borderRight: 'none',
                cursor: 'pointer',
              }}
            >
              <FileSpreadsheet size={15} /> Reports & Passbook
            </button>

            <button
              onClick={() => onSelectTab('backup')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 14px',
                fontSize: '13px',
                fontWeight: activeTab === 'backup' ? 600 : 500,
                color: activeTab === 'backup' ? '#1E40AF' : '#64748B',
                borderBottom: activeTab === 'backup' ? '2px solid #1E40AF' : '2px solid transparent',
                background: 'transparent',
                borderTop: 'none',
                borderLeft: 'none',
                borderRight: 'none',
                cursor: 'pointer',
              }}
            >
              <Database size={15} /> Data & Backup
            </button>
          </div>

          {activeScheme && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', color: '#64748B' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Calendar size={12} /> Starts: <strong style={{ color: '#334155' }}>{activeScheme.start_date}</strong>
              </span>
              <span>•</span>
              <span>Cycle: <strong style={{ color: '#334155' }}>{activeScheme.total_weeks} Weeks</strong></span>
              <span>•</span>
              <span>Enrolled: <strong style={{ color: '#1E40AF' }}>{memberCount} Members</strong></span>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
