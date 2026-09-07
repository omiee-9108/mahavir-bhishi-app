import React, { useState, useEffect } from 'react';
import { useBhishiData } from './hooks/useBhishiData';
import { Navbar } from './components/Navbar';
import { RegisterGrid } from './components/RegisterGrid';
import { MemberManager } from './components/MemberManager';
import { PayoutModal } from './components/PayoutModal';
import { ReportsView } from './components/ReportsView';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { SchemeModal } from './components/SchemeModal';
import { Member } from '../types';
import appLogo from './assets/logo.jpg';
import omtechLogo from './assets/omtech_logo.png';
import { TableProperties, Plus, Layers, ShieldCheck, Sparkles, Phone, Mail } from 'lucide-react';
import { formatINR } from './utils/currency';

import { RdModule } from './components/rd/RdModule';

export const App: React.FC = () => {
  const {
    schemes,
    activeScheme,
    activeSchemeId,
    setActiveSchemeId,
    members,
    contributions,
    payouts,
    contributionMatrix,
    payoutMap,
    rowTotals,
    colTotals,
    grandTotal,
    totalPaidOut,
    turnsGivenCount,
    getMemberWeeklyExpected,
    memberExpectedTotals,
    expectedGrandTotal,
    loading,
    createScheme,
    updateScheme,
    deleteScheme,
    createMember,
    bulkAddMembers,
    updateMember,
    deleteMember,
    saveContribution,
    batchSaveContributions,
    fillWeekStandard,
    savePayout,
    deletePayout,
    getWeekDate,
    setWeekDate,
    bulkSetWeekDates,
    refreshData,
  } = useBhishiData();

  const [currentModule, setCurrentModule] = useState<'bhishi' | 'rd'>('bhishi');
  const [activeTab, setActiveTab] = useState<'register' | 'members' | 'payouts' | 'reports' | 'backup'>('register');
  const [isNewSchemeModalOpen, setIsNewSchemeModalOpen] = useState(false);
  const [isEditSchemeModalOpen, setIsEditSchemeModalOpen] = useState(false);
  const [payoutTargetMember, setPayoutTargetMember] = useState<Member | null>(null);

  const handleOpenPayoutForMember = (member: Member) => {
    setPayoutTargetMember(member);
    setActiveTab('payouts');
  };

  const handleExportExcel = async () => {
    if (!activeScheme) return;
    if (window.electronAPI) {
      const res = await window.electronAPI.exportToExcel(activeScheme.id);
      if (res.success) {
        alert(`Exported successfully to: ${res.filePath}`);
      } else if (res.error && !res.error.includes('cancelled')) {
        alert('Export failed: ' + res.error);
      }
    } else {
      alert('Desktop export is active in Electron.');
    }
  };

  const [isPrintRegisterModalOpen, setIsPrintRegisterModalOpen] = useState(false);

  const handlePrint = () => {
    if (currentModule === 'bhishi' && activeTab === 'register') {
      setIsPrintRegisterModalOpen(true);
    } else {
      window.print();
    }
  };

  useEffect(() => {
    document.title = currentModule === 'rd'
      ? 'Mahavir Recurring Deposit (RD) - Monthly Savings Ledger'
      : 'Mahavir Bhishi - Offline Digital Ledger';
  }, [currentModule]);

  const [forceReady, setForceReady] = useState(false);

  useEffect(() => {
    // Failsafe: never trap the user on loading screen for more than 2 seconds
    const timer = setTimeout(() => setForceReady(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  if (loading && !forceReady) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#F1F4F8', color: '#64748B' }}>
        <div style={{ textAlign: 'center', maxWidth: '360px', padding: '20px' }}>
          <div style={{ fontSize: '16px', fontWeight: 700, color: '#1E293B', marginBottom: '6px' }}>
            Loading Mahavir Financial Ledger...
          </div>
          <div style={{ fontSize: '12px', marginBottom: '16px' }}>Opening local SQLite database...</div>
          <button
            onClick={() => setForceReady(true)}
            style={{
              padding: '6px 14px',
              fontSize: '11px',
              fontWeight: 600,
              background: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '4px',
              color: '#1E40AF',
              cursor: 'pointer',
              boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
            }}
          >
            Enter Ledger Instantly
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout" style={{ height: '100vh', maxHeight: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Navigation & Header */}
      <Navbar
        currentModule={currentModule}
        onSelectModule={setCurrentModule}
        schemes={schemes}
        activeScheme={activeScheme}
        activeSchemeId={activeSchemeId}
        onSelectScheme={setActiveSchemeId}
        onOpenNewSchemeModal={() => setIsNewSchemeModalOpen(true)}
        onOpenEditSchemeModal={() => setIsEditSchemeModalOpen(true)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onExportExcel={handleExportExcel}
        onPrint={handlePrint}
        memberCount={members.length}
      />

      {/* Main Content Area */}
      <main className="app-main-content" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* MONTHLY RECURRING DEPOSIT (RD) MODULE - COMPLETELY DECOUPLED */}
        {currentModule === 'rd' ? (
          <RdModule />
        ) : schemes.length === 0 ? (
          /* Bhishi Welcome state if no scheme created yet */
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, background: '#F1F4F8', padding: '20px' }}>
            <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '36px', maxWidth: '500px', textAlign: 'center', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}>
              <img
                src={appLogo}
                alt="Mahavir Bhishi Logo"
                style={{
                  width: '72px',
                  height: '72px',
                  borderRadius: '50%',
                  boxShadow: '0 4px 14px rgba(30, 58, 138, 0.3)',
                  border: '2px solid #E2E8F0',
                  margin: '0 auto 16px',
                  display: 'block',
                  objectFit: 'cover',
                }}
              />
              <h1 style={{ fontSize: '20px', fontWeight: 700, color: '#1E293B', marginBottom: '6px' }}>
                Mahavir Bhishi
              </h1>
              <p style={{ fontSize: '13px', color: '#64748B', lineHeight: '1.5', marginBottom: '20px' }}>
                Offline digital savings ledger with manual money entry, auto-calculated totals, and local SQLite persistence.
              </p>
              <button
                onClick={() => setIsNewSchemeModalOpen(true)}
                className="btn-primary"
                style={{ padding: '9px 20px', fontSize: '13px' }}
              >
                <Plus size={16} /> Create First Bhishi Scheme
              </button>
            </div>
          </div>
        ) : (
          /* WEEKLY BHISHI MODULE VIEWS */
          <>
            {activeScheme && activeTab === 'register' && (
              <RegisterGrid
                scheme={activeScheme}
                members={members}
                contributionMatrix={contributionMatrix}
                rowTotals={rowTotals}
                colTotals={colTotals}
                grandTotal={grandTotal}
                expectedGrandTotal={expectedGrandTotal}
                memberExpectedTotals={memberExpectedTotals}
                getMemberWeeklyExpected={getMemberWeeklyExpected}
                getWeekDate={getWeekDate}
                onSetWeekDate={setWeekDate}
                onBulkSetWeekDates={bulkSetWeekDates}
                onSaveContribution={saveContribution}
                onBatchSaveContributions={batchSaveContributions}
                onFillWeekStandard={fillWeekStandard}
                onOpenPayoutForMember={handleOpenPayoutForMember}
                payoutMap={payoutMap}
                isPrintModalOpen={isPrintRegisterModalOpen}
                onClosePrintModal={() => setIsPrintRegisterModalOpen(false)}
              />
            )}

            {activeScheme && activeTab === 'members' && (
              <MemberManager
                scheme={activeScheme}
                members={members}
                rowTotals={rowTotals}
                memberExpectedTotals={memberExpectedTotals}
                getMemberWeeklyExpected={getMemberWeeklyExpected}
                onCreateMember={createMember}
                onBulkAddMembers={bulkAddMembers}
                onUpdateMember={updateMember}
                onDeleteMember={deleteMember}
                onOpenPayout={handleOpenPayoutForMember}
              />
            )}

            {activeScheme && activeTab === 'payouts' && (
              <PayoutModal
                scheme={activeScheme}
                members={members}
                payouts={payouts}
                rowTotals={rowTotals}
                selectedMember={payoutTargetMember}
                onSelectMember={setPayoutTargetMember}
                onSavePayout={savePayout}
                onDeletePayout={deletePayout}
              />
            )}

            {activeScheme && activeTab === 'reports' && (
              <ReportsView
                scheme={activeScheme}
                members={members}
                contributions={contributions}
                payouts={payouts}
                rowTotals={rowTotals}
                expectedGrandTotal={expectedGrandTotal}
                memberExpectedTotals={memberExpectedTotals}
                getMemberWeeklyExpected={getMemberWeeklyExpected}
                grandTotal={grandTotal}
                totalPaidOut={totalPaidOut}
                turnsGivenCount={turnsGivenCount}
                onPrintPassbook={handlePrint}
              />
            )}

            {activeTab === 'backup' && (
              <BackupRestoreModal
                schemeId={activeSchemeId}
                onRefreshAll={refreshData}
              />
            )}
          </>
        )}
      </main>

      {/* Footer Branding */}
      <footer
        className="no-print"
        style={{
          background: '#0B132B',
          borderTop: '1px solid #1E293B',
          padding: '7px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '12px',
          color: '#94A3B8',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img
            src={omtechLogo}
            alt="Omiee Tech Company Logo"
            style={{
              height: '28px',
              width: 'auto',
              display: 'block',
              objectFit: 'contain',
            }}
          />
          <span style={{ fontSize: '12px', color: '#F1F5F9', fontWeight: 500 }}>
            Developed by <strong style={{ color: '#38BDF8', fontWeight: 700 }}>Omiee Tech Company</strong>
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '12px' }}>
          <a
            href="tel:8208118776"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: '#38BDF8',
              textDecoration: 'none',
              fontWeight: 600,
            }}
          >
            <Phone size={13} color="#38BDF8" /> 8208118776
          </a>
          <span style={{ color: '#334155' }}>|</span>
          <a
            href="mailto:omupadhye71@gmail.com"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: '#38BDF8',
              textDecoration: 'none',
              fontWeight: 600,
            }}
          >
            <Mail size={13} color="#38BDF8" /> omupadhye71@gmail.com
          </a>
        </div>
      </footer>

      {/* Create Scheme Modal */}
      <SchemeModal
        isOpen={isNewSchemeModalOpen}
        onClose={() => setIsNewSchemeModalOpen(false)}
        onSave={createScheme}
      />

      {/* Edit Scheme Modal */}
      {activeScheme && (
        <SchemeModal
          isOpen={isEditSchemeModalOpen}
          onClose={() => setIsEditSchemeModalOpen(false)}
          onSave={createScheme}
          onUpdate={updateScheme}
          onDelete={deleteScheme}
          initialScheme={activeScheme}
        />
      )}
    </div>
  );
};
