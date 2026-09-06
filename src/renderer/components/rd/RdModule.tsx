import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useRdData } from '../../hooks/useRdData';
import { RdMemberListView } from './RdMemberListView';
import { RdAccountModal } from './RdAccountModal';
import { RdQuickEntryModal } from './RdQuickEntryModal';
import { RdSchemeModal } from './RdSchemeModal';
import { RdPassbookModal } from './RdPassbookModal';
import { RdSettlementModal } from './RdSettlementModal';
import { RdAccount } from '../../../types';
import {
  Users,
  Coins,
  Plus,
  Layers,
  Edit2,
  Trash2,
  BookOpen,
  Calendar,
  PiggyBank,
  Bell,
  AlertTriangle,
  Zap,
} from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { getRdMaturityStatus } from '../../utils/rdCalculations';

type RdSubTab = 'members' | 'settlements';

export const RdModule: React.FC = () => {
  const {
    rdSchemes,
    activeRdScheme,
    activeRdSchemeId,
    setActiveRdSchemeId,
    rdAccounts,
    installmentMatrix,
    settlementMap,
    accountTotals,
    monthTotals,
    grandTotalCollected,
    grandExpectedPrincipal,
    grandExpectedMaturity,
    grandTotalDisbursed,
    rdSettlements,
    createRdScheme,
    updateRdScheme,
    deleteRdScheme,
    createRdAccount,
    updateRdAccount,
    deleteRdAccount,
    saveRdInstallment,
    batchSaveRdInstallments,
    saveRdSettlement,
    deleteRdSettlement,
  } = useRdData();

  // Primary view is 'members' as explicitly requested
  const [activeSubTab, setActiveSubTab] = useState<RdSubTab>('members');
  const [isNewSchemeModalOpen, setIsNewSchemeModalOpen] = useState(false);
  const [isEditSchemeModalOpen, setIsEditSchemeModalOpen] = useState(false);

  // Account creation & editing modal state
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<RdAccount | null>(null);

  // Quick entry modal state
  const [isQuickEntryOpen, setIsQuickEntryOpen] = useState(false);

  // Selected account for passbook or settlement
  const [selectedPassbookAccount, setSelectedPassbookAccount] = useState<RdAccount | null>(null);
  const [selectedSettlementAccount, setSelectedSettlementAccount] = useState<RdAccount | null>(null);

  // 1-Week Advance Maturity Alert Detection across all active accounts
  const maturingAccounts = useMemo(() => {
    if (!activeRdScheme) return [];
    return rdAccounts.filter((acc) => {
      if (acc.status === 'matured' || acc.status === 'closed') return false;
      const accTenure =
        acc.tenure_months >= 12
          ? acc.tenure_months
          : activeRdScheme.tenure_months >= 12
          ? activeRdScheme.tenure_months
          : 12;
      const st = getRdMaturityStatus(acc.start_date, accTenure, acc.status);
      return st.isDueInOneWeek || st.isDueToday || st.isOverdue;
    });
  }, [rdAccounts, activeRdScheme]);

  // Desktop OS notification trigger (notifies once per session or when count changes)
  const lastNotifiedCountRef = useRef<number>(-1);
  useEffect(() => {
    if (
      maturingAccounts.length > 0 &&
      maturingAccounts.length !== lastNotifiedCountRef.current
    ) {
      lastNotifiedCountRef.current = maturingAccounts.length;
      if (typeof window !== 'undefined' && window.electronAPI?.showNotification) {
        window.electronAPI.showNotification(
          'Mahavir Bhishi: RD Advance Maturity Alert 🔔',
          `${maturingAccounts.length} member account(s) are maturing within 1 week or overdue! Check details in Member Accounts.`
        );
      }
    }
  }, [maturingAccounts.length]);

  // If no schemes exist yet
  if (rdSchemes.length === 0) {
    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px 20px',
          background: '#F8FAFC',
        }}
      >
        <div
          style={{
            background: '#FFFFFF',
            borderRadius: '12px',
            border: '1px solid #CBD5E1',
            padding: '40px',
            maxWidth: '500px',
            textAlign: 'center',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: '#ECFDF5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
            }}
          >
            <PiggyBank size={32} color="#047857" />
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#1E293B', marginBottom: '8px' }}>
            Monthly Recurring Deposit (RD)
          </h2>
          <p style={{ fontSize: '13px', color: '#64748B', lineHeight: '1.6', marginBottom: '24px' }}>
            Manage independent monthly savings schemes with customizable tenure, interest rate, member accounts, monthly collection registers, passbooks, and maturity settlements.
          </p>
          <button
            onClick={() => setIsNewSchemeModalOpen(true)}
            className="btn-primary"
            style={{
              padding: '10px 24px',
              fontSize: '14px',
              background: '#047857',
              borderColor: '#065F46',
              fontWeight: 700,
            }}
          >
            <Plus size={16} /> Create First Monthly RD Scheme
          </button>
        </div>

        <RdSchemeModal
          isOpen={isNewSchemeModalOpen}
          onClose={() => setIsNewSchemeModalOpen(false)}
          onSave={createRdScheme}
        />
      </div>
    );
  }

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* 1-Week Advance Maturity Alert Notification Banner */}
      {maturingAccounts.length > 0 && (
        <div
          className="no-print"
          style={{
            background: '#FEF2F2',
            borderBottom: '1px solid #FCA5A5',
            padding: '10px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: '#FEE2E2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#DC2626',
              }}
            >
              <Bell size={16} />
            </div>
            <div>
              <span style={{ fontSize: '13px', fontWeight: 800, color: '#991B1B' }}>
                Advance Maturity Alert:
              </span>{' '}
              <span style={{ fontSize: '13px', color: '#7F1D1D' }}>
                <strong>{maturingAccounts.length}</strong> member account
                {maturingAccounts.length > 1 ? 's are' : ' is'} maturing within 1 week or already due!
                Click below to review their personalized dossiers and prepare settlements.
              </span>
            </div>
          </div>

          <button
            onClick={() => setActiveSubTab('members')}
            style={{
              background: '#DC2626',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '6px',
              padding: '6px 14px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
              boxShadow: '0 1px 2px rgba(220, 38, 38, 0.2)',
            }}
          >
            Review Maturing Members ({maturingAccounts.length}) →
          </button>
        </div>
      )}

      {/* RD Sub-Header: Scheme Selector & Sub-Tabs */}
      <div
        className="no-print"
        style={{
          background: '#FFFFFF',
          borderBottom: '1px solid #CBD5E1',
          padding: '0 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        {/* Left: Scheme selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 0' }}>
          <Layers size={16} color="#047857" />
          <select
            value={activeRdSchemeId}
            onChange={(e) => setActiveRdSchemeId(e.target.value)}
            style={{
              background: '#FFFFFF',
              color: '#1E293B',
              border: '1.5px solid #047857',
              borderRadius: '4px',
              padding: '6px 12px',
              fontSize: '13px',
              fontWeight: 700,
              outline: 'none',
              cursor: 'pointer',
              minWidth: '240px',
            }}
          >
            {rdSchemes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => setIsNewSchemeModalOpen(true)}
            className="btn-primary"
            style={{ padding: '6px 12px', fontSize: '12px', background: '#047857', borderColor: '#065F46' }}
            title="Create New RD Scheme"
          >
            <Plus size={13} /> New RD Scheme
          </button>

          {activeRdScheme && (
            <button
              onClick={() => setIsEditSchemeModalOpen(true)}
              className="btn-secondary"
              style={{ padding: '6px 10px', fontSize: '12px', color: '#475569' }}
              title="Edit Scheme Settings"
            >
              <Edit2 size={13} /> Settings
            </button>
          )}

          {activeRdScheme && (
            <button
              onClick={() => setIsQuickEntryOpen(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 700,
                background: '#FEF3C7',
                color: '#92400E',
                border: '1px solid #FCD34D',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
              title="Open Fast Monthly Batch Entry"
            >
              <Zap size={13} /> Quick Entry
            </button>
          )}
        </div>

        {/* Right: Sub-Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {/* Primary View: Member Accounts */}
          <button
            onClick={() => setActiveSubTab('members')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '12px 14px',
              fontSize: '13px',
              fontWeight: activeSubTab === 'members' ? 700 : 500,
              color: activeSubTab === 'members' ? '#047857' : '#64748B',
              borderBottom: activeSubTab === 'members' ? '2.5px solid #047857' : '2.5px solid transparent',
              background: 'transparent',
              borderTop: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              cursor: 'pointer',
            }}
          >
            <Users size={15} /> Member Accounts ({rdAccounts.length})
            {maturingAccounts.length > 0 && (
              <span
                style={{
                  background: '#EF4444',
                  color: '#FFFFFF',
                  fontSize: '10px',
                  fontWeight: 800,
                  padding: '1px 6px',
                  borderRadius: '10px',
                  marginLeft: '4px',
                }}
              >
                {maturingAccounts.length}
              </span>
            )}
          </button>



          {/* Third View: Settlements */}
          <button
            onClick={() => setActiveSubTab('settlements')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '12px 14px',
              fontSize: '13px',
              fontWeight: activeSubTab === 'settlements' ? 700 : 500,
              color: activeSubTab === 'settlements' ? '#047857' : '#64748B',
              borderBottom: activeSubTab === 'settlements' ? '2.5px solid #047857' : '2.5px solid transparent',
              background: 'transparent',
              borderTop: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              cursor: 'pointer',
            }}
          >
            <Coins size={15} /> Maturity & Settlements ({rdSettlements.length})
          </button>
        </div>
      </div>

      {/* Body Views */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: activeSubTab === 'settlements' ? 'auto' : 'hidden' }}>
        {/* Primary View: Member List & Dossier Timeline */}
        {activeRdScheme && activeSubTab === 'members' && (
          <RdMemberListView
            scheme={activeRdScheme}
            accounts={rdAccounts}
            installmentMatrix={installmentMatrix}
            accountTotals={accountTotals}
            settlementMap={settlementMap}
            onSaveInstallment={saveRdInstallment}
            onOpenPassbook={(acc) => setSelectedPassbookAccount(acc)}
            onOpenSettlement={(acc) => setSelectedSettlementAccount(acc)}
            onOpenEditAccount={(acc) => {
              setAccountToEdit(acc);
              setIsAccountModalOpen(true);
            }}
            onOpenCreateAccount={() => {
              setAccountToEdit(null);
              setIsAccountModalOpen(true);
            }}
            onOpenQuickEntry={() => setIsQuickEntryOpen(true)}
            onDeleteAccount={deleteRdAccount}
          />
        )}



        {/* Settlements Table */}
        {activeRdScheme && activeSubTab === 'settlements' && (
          <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
            {/* Overview cards */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '24px' }}>
              <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '16px' }}>
                <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>
                  Total RD Collected
                </div>
                <div className="tabular-numbers" style={{ fontSize: '20px', fontWeight: 800, color: '#047857', marginTop: '4px' }}>
                  {formatINR(grandTotalCollected)}
                </div>
              </div>

              <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '16px' }}>
                <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>
                  Total Disbursed / Settled
                </div>
                <div className="tabular-numbers" style={{ fontSize: '20px', fontWeight: 800, color: '#1E40AF', marginTop: '4px' }}>
                  {formatINR(grandTotalDisbursed)}
                </div>
              </div>

              <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '16px' }}>
                <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748B', fontWeight: 600 }}>
                  Total Expected Maturity Payout
                </div>
                <div className="tabular-numbers" style={{ fontSize: '20px', fontWeight: 800, color: '#1E293B', marginTop: '4px' }}>
                  {formatINR(grandExpectedMaturity)}
                </div>
              </div>
            </div>

            {/* Settlements Table */}
            <div style={{ background: '#FFFFFF', borderRadius: '6px', border: '1px solid #CBD5E1', overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', fontWeight: 700, fontSize: '14px', color: '#1E293B' }}>
                Recorded Settlements & Maturity Payouts
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #CBD5E1' }}>
                  <tr style={{ color: '#475569', textAlign: 'left' }}>
                    <th style={{ padding: '10px 14px' }}>Date</th>
                    <th style={{ padding: '10px 14px' }}>Account</th>
                    <th style={{ padding: '10px 14px' }}>Type</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Principal</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Interest Added</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Penalty / Deductions</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Final Payout</th>
                    <th style={{ padding: '10px 14px', textAlign: 'center' }}>Mode</th>
                    <th style={{ padding: '10px 14px', textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rdSettlements.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: '#64748B' }}>
                        No settlements recorded yet. When an account reaches completion, click <strong>"Settle"</strong> in the member accounts list or register!
                      </td>
                    </tr>
                  ) : (
                    rdSettlements.map((s) => {
                      const acc = rdAccounts.find((a) => a.id === s.account_id);
                      return (
                        <tr key={s.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                          <td style={{ padding: '10px 14px', color: '#64748B' }}>
                            {formatDate(s.settlement_date)}
                          </td>
                          <td style={{ padding: '10px 14px' }}>
                            <div style={{ fontWeight: 600, color: '#1E293B' }}>
                              {acc ? `${acc.account_number} — ${acc.member_name}` : s.account_id}
                            </div>
                          </td>
                          <td style={{ padding: '10px 14px' }}>
                            {s.settlement_type === 'maturity' ? (
                              <span style={{ background: '#ECFDF5', color: '#166534', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', fontWeight: 700 }}>
                                ✓ Maturity Payout
                              </span>
                            ) : (
                              <span style={{ background: '#FFFBEB', color: '#B45309', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', fontWeight: 700 }}>
                                ⚠ Premature Closure
                              </span>
                            )}
                          </td>
                          <td className="tabular-numbers" style={{ padding: '10px 14px', textAlign: 'right' }}>
                            {formatINR(s.total_principal_paid)}
                          </td>
                          <td className="tabular-numbers" style={{ padding: '10px 14px', textAlign: 'right', color: '#047857', fontWeight: 600 }}>
                            + {formatINR(s.total_interest_paid)}
                          </td>
                          <td className="tabular-numbers" style={{ padding: '10px 14px', textAlign: 'right', color: s.penalty_deducted > 0 ? '#DC2626' : '#64748B' }}>
                            {s.penalty_deducted > 0 ? `- ${formatINR(s.penalty_deducted)}` : '—'}
                          </td>
                          <td className="tabular-numbers" style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: '#1E40AF', fontSize: '14px' }}>
                            {formatINR(s.final_settlement_amount)}
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'center', fontSize: '12px' }}>
                            {s.payment_mode}
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                            <button
                              onClick={() => {
                                if (window.confirm('Delete this settlement voucher? The account will be reverted to active.')) {
                                  deleteRdSettlement(s.id);
                                }
                              }}
                              style={{ background: 'none', border: 'none', color: '#DC2626', cursor: 'pointer', fontSize: '11px' }}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Create Scheme Modal */}
      {isNewSchemeModalOpen && (
        <RdSchemeModal
          isOpen={isNewSchemeModalOpen}
          onClose={() => setIsNewSchemeModalOpen(false)}
          onSave={createRdScheme}
        />
      )}

      {/* Edit Scheme Modal */}
      {isEditSchemeModalOpen && activeRdScheme && (
        <RdSchemeModal
          isOpen={isEditSchemeModalOpen}
          onClose={() => setIsEditSchemeModalOpen(false)}
          schemeToEdit={activeRdScheme}
          onSave={(data) => updateRdScheme(activeRdScheme.id, data)}
        />
      )}

      {/* Create / Edit Account Modal */}
      {isAccountModalOpen && activeRdScheme && (
        <RdAccountModal
          isOpen={isAccountModalOpen}
          onClose={() => {
            setIsAccountModalOpen(false);
            setAccountToEdit(null);
          }}
          scheme={activeRdScheme}
          accounts={rdAccounts}
          accountToEdit={accountToEdit}
          onCreateAccount={createRdAccount}
          onUpdateAccount={updateRdAccount}
        />
      )}

      {/* Quick Entry Modal with instant matrix syncing */}
      {isQuickEntryOpen && activeRdScheme && (
        <RdQuickEntryModal
          isOpen={isQuickEntryOpen}
          onClose={() => setIsQuickEntryOpen(false)}
          scheme={activeRdScheme}
          accounts={rdAccounts}
          installmentMatrix={installmentMatrix}
          onBatchSaveInstallments={batchSaveRdInstallments}
        />
      )}

      {/* Member Passbook Modal */}
      {selectedPassbookAccount && activeRdScheme && (
        <RdPassbookModal
          isOpen={!!selectedPassbookAccount}
          onClose={() => setSelectedPassbookAccount(null)}
          scheme={activeRdScheme}
          account={selectedPassbookAccount}
          installmentMatrix={installmentMatrix}
        />
      )}

      {/* Settlement Modal */}
      {selectedSettlementAccount && activeRdScheme && (
        <RdSettlementModal
          isOpen={!!selectedSettlementAccount}
          onClose={() => setSelectedSettlementAccount(null)}
          scheme={activeRdScheme}
          account={selectedSettlementAccount}
          accountTotalPaid={accountTotals[selectedSettlementAccount.id] || 0}
          existingSettlement={settlementMap.get(selectedSettlementAccount.id)}
          onSaveSettlement={saveRdSettlement}
        />
      )}
    </div>
  );
};
