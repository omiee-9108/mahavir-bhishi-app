import React, { useState } from 'react';
import { useRdData } from '../../hooks/useRdData';
import { RdRegisterGrid } from './RdRegisterGrid';
import { RdAccountManager } from './RdAccountManager';
import { RdSchemeModal } from './RdSchemeModal';
import { RdPassbookModal } from './RdPassbookModal';
import { RdSettlementModal } from './RdSettlementModal';
import { RdAccount } from '../../../types';
import {
  TableProperties,
  Users,
  Coins,
  Plus,
  Layers,
  Edit2,
  Trash2,
  BookOpen,
  Calendar,
  PiggyBank,
} from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { formatDate } from '../../utils/date';

type RdSubTab = 'register' | 'accounts' | 'settlements';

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

  const [activeSubTab, setActiveSubTab] = useState<RdSubTab>('register');
  const [isNewSchemeModalOpen, setIsNewSchemeModalOpen] = useState(false);
  const [isEditSchemeModalOpen, setIsEditSchemeModalOpen] = useState(false);

  // Selected account for passbook or settlement
  const [selectedPassbookAccount, setSelectedPassbookAccount] = useState<RdAccount | null>(null);
  const [selectedSettlementAccount, setSelectedSettlementAccount] = useState<RdAccount | null>(null);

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
                {s.name} ({s.tenure_months} Months)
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
        </div>

        {/* Right: Sub-Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            onClick={() => setActiveSubTab('register')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '12px 14px',
              fontSize: '13px',
              fontWeight: activeSubTab === 'register' ? 700 : 500,
              color: activeSubTab === 'register' ? '#047857' : '#64748B',
              borderBottom: activeSubTab === 'register' ? '2.5px solid #047857' : '2.5px solid transparent',
              background: 'transparent',
              borderTop: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              cursor: 'pointer',
            }}
          >
            <TableProperties size={15} /> Monthly Register
          </button>

          <button
            onClick={() => setActiveSubTab('accounts')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '12px 14px',
              fontSize: '13px',
              fontWeight: activeSubTab === 'accounts' ? 700 : 500,
              color: activeSubTab === 'accounts' ? '#047857' : '#64748B',
              borderBottom: activeSubTab === 'accounts' ? '2.5px solid #047857' : '2.5px solid transparent',
              background: 'transparent',
              borderTop: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              cursor: 'pointer',
            }}
          >
            <Users size={15} /> Account Holders ({rdAccounts.length})
          </button>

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
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: activeSubTab === 'register' ? 'hidden' : 'auto' }}>
        {activeRdScheme && activeSubTab === 'register' && (
          <RdRegisterGrid
            scheme={activeRdScheme}
            accounts={rdAccounts}
            installmentMatrix={installmentMatrix}
            accountTotals={accountTotals}
            monthTotals={monthTotals}
            grandTotalCollected={grandTotalCollected}
            grandExpectedPrincipal={grandExpectedPrincipal}
            onSaveInstallment={saveRdInstallment}
            onBatchSaveInstallments={batchSaveRdInstallments}
            onOpenPassbook={(acc) => setSelectedPassbookAccount(acc)}
            onOpenSettlement={(acc) => setSelectedSettlementAccount(acc)}
            onSwitchToAccounts={() => setActiveSubTab('accounts')}
          />
        )}

        {activeRdScheme && activeSubTab === 'accounts' && (
          <RdAccountManager
            scheme={activeRdScheme}
            accounts={rdAccounts}
            accountTotals={accountTotals}
            onCreateAccount={createRdAccount}
            onUpdateAccount={updateRdAccount}
            onDeleteAccount={deleteRdAccount}
            onOpenPassbook={(acc) => setSelectedPassbookAccount(acc)}
            onOpenSettlement={(acc) => setSelectedSettlementAccount(acc)}
          />
        )}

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
                        No settlements recorded yet. When an account reaches completion, click <strong>"Settle"</strong> in the register or account manager!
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
