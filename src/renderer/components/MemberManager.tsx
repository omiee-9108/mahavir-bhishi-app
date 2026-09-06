import React, { useState } from 'react';
import { Scheme, Member } from '../../types';
import {
  UserPlus,
  Users,
  Edit2,
  Trash2,
  Phone,
  Search,
  ClipboardList,
  X,
  Check,
  Coins,
} from 'lucide-react';
import { formatINR } from '../utils/currency';

interface MemberManagerProps {
  scheme: Scheme;
  members: Member[];
  rowTotals: Record<string, number>;
  memberExpectedTotals: Record<string, number>;
  getMemberWeeklyExpected: (m: Member) => number;
  onCreateMember: (data: Omit<Member, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
  onBulkAddMembers: (names: string[], defaultCommitment?: number) => Promise<any>;
  onUpdateMember: (id: string, updates: Partial<Member>) => Promise<any>;
  onDeleteMember: (id: string) => Promise<any>;
  onOpenPayout: (member: Member) => void;
}

export const MemberManager: React.FC<MemberManagerProps> = ({
  scheme,
  members,
  rowTotals,
  memberExpectedTotals,
  getMemberWeeklyExpected,
  onCreateMember,
  onBulkAddMembers,
  onUpdateMember,
  onDeleteMember,
  onOpenPayout,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showSingleModal, setShowSingleModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline Rate Editing State
  const [editingRateMemberId, setEditingRateMemberId] = useState<string | null>(null);
  const [inlineRateValue, setInlineRateValue] = useState<string>('');

  // Single Member Form State
  const [serialNumberStr, setSerialNumberStr] = useState(String(members.length + 1));
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [turnWeek, setTurnWeek] = useState(members.length + 1);
  const [weeklyCommitmentStr, setWeeklyCommitmentStr] = useState<string>('');

  // Bulk Add Form State
  const [bulkText, setBulkText] = useState('');

  const filteredMembers = members.filter(
    (m) =>
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.serial_number && m.serial_number.toString().includes(searchTerm)) ||
      m.turn_week.toString().includes(searchTerm) ||
      (m.phone && m.phone.includes(searchTerm))
  );

  const startInlineEdit = (memberId: string, currentRate: number) => {
    setEditingRateMemberId(memberId);
    setInlineRateValue(currentRate > 0 ? currentRate.toString() : '');
  };

  const saveInlineRate = async (memberId: string) => {
    const num = parseFloat(inlineRateValue);
    if (!isNaN(num) && num >= 0) {
      await onUpdateMember(memberId, { weekly_commitment: num });
    }
    setEditingRateMemberId(null);
  };

  const handleOpenSingleAdd = () => {
    setName('');
    setPhone('');
    setNotes('');
    setSerialNumberStr(String(members.length + 1));
    setTurnWeek(members.length + 1);
    setWeeklyCommitmentStr('');
    setEditingMember(null);
    setShowSingleModal(true);
  };

  const handleOpenEdit = (m: Member) => {
    setEditingMember(m);
    setSerialNumberStr(String(m.serial_number || m.turn_week || 1));
    setName(m.name);
    setPhone(m.phone || '');
    setNotes(m.notes || '');
    setTurnWeek(m.turn_week);
    const exp = getMemberWeeklyExpected(m);
    setWeeklyCommitmentStr(exp > 0 ? String(exp) : '');
    setShowSingleModal(true);
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedSerial = parseInt(serialNumberStr, 10) || (editingMember ? (editingMember.serial_number || 1) : members.length + 1);
    const parsedCommitment = parseFloat(weeklyCommitmentStr) || 0;

    if (editingMember) {
      await onUpdateMember(editingMember.id, {
        serial_number: parsedSerial,
        name: name.trim(),
        phone: phone.trim(),
        notes: notes.trim(),
        turn_week: parsedSerial,
        weekly_commitment: parsedCommitment,
      });
    } else {
      await onCreateMember({
        scheme_id: scheme.id,
        serial_number: parsedSerial,
        name: name.trim(),
        phone: phone.trim(),
        notes: notes.trim(),
        turn_week: parsedSerial,
        weekly_commitment: parsedCommitment,
        status: 'active',
      });
    }
    setShowSingleModal(false);
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return;

    await onBulkAddMembers(lines, 0);
    setBulkText('');
    setShowBulkModal(false);
  };

  const handleDelete = async (id: string) => {
    await onDeleteMember(id);
    setConfirmDeleteId(null);
  };

  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 22px' }}>
      {/* Search & Actions Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: '260px' }}>
          <Search size={14} color="#64748B" style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder="Search member or sr. no...."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              background: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '4px',
              padding: '6px 8px 6px 30px',
              color: '#1E293B',
              fontSize: '13px',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => setShowBulkModal(true)}
            className="btn-secondary"
            style={{ fontSize: '12px' }}
          >
            <Users size={14} /> Bulk Add Names
          </button>
          <button
            onClick={handleOpenSingleAdd}
            className="btn-primary"
            style={{ fontSize: '12px' }}
          >
            <UserPlus size={14} /> Add Member
          </button>
        </div>
      </div>

      {/* Member Cards / Table */}
      <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '4px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #CBD5E1', color: '#475569', textAlign: 'left', position: 'sticky', top: 0, zIndex: 5, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
              <th style={{ padding: '10px 14px', width: '75px', background: '#F8FAFC' }}>Sr. No.</th>
              <th style={{ padding: '10px 14px', background: '#F8FAFC' }}>Member Name</th>
              <th style={{ padding: '10px 14px', width: '130px', textAlign: 'right', background: '#F8FAFC' }}>Agreed / Wk</th>
              <th style={{ padding: '10px 14px', width: '130px', background: '#F8FAFC' }}>Phone</th>
              <th style={{ padding: '10px 14px', width: '140px', textAlign: 'right', background: '#F8FAFC' }}>Total Paid</th>
              <th style={{ padding: '10px 14px', width: '130px', textAlign: 'right', background: '#F8FAFC' }}>Pending Dues</th>
              <th style={{ padding: '10px 14px', background: '#F8FAFC' }}>Notes / Reference</th>
              <th style={{ padding: '10px 14px', textAlign: 'right', width: '90px', background: '#F8FAFC' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredMembers.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: '#64748B' }}>
                  No members found. Click "Add Member" or "Bulk Add Names" above to add participants.
                </td>
              </tr>
            ) : (
              filteredMembers.map((m) => {
                const totalPaid = rowTotals[m.id] || 0;
                const weeklyRate = getMemberWeeklyExpected(m);
                const mExpected = memberExpectedTotals[m.id] || (scheme.total_weeks * weeklyRate);
                const balanceDue = mExpected - totalPaid;

                return (
                  <tr
                    key={m.id}
                    style={{
                      borderBottom: '1px solid #E2E8F0',
                    }}
                  >
                    <td style={{ padding: '10px 14px' }}>
                      <span className="tabular-numbers" style={{ fontWeight: 700, color: '#1E293B' }}>
                        #{m.serial_number || m.turn_week}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px', fontWeight: 600, color: '#1E293B' }}>
                      {m.name}
                    </td>
                    <td style={{ padding: '6px 14px', textAlign: 'right' }}>
                      {editingRateMemberId === m.id ? (
                        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>
                          <span style={{ fontSize: '12px', fontWeight: 700, color: '#1E40AF' }}>₹</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            pattern="[0-9.]*"
                            autoFocus
                            className="tabular-numbers"
                            value={inlineRateValue}
                            onChange={(e) => {
                              const clean = e.target.value.replace(/[^0-9.]/g, '');
                              const parts = clean.split('.');
                              setInlineRateValue(parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean);
                            }}
                            onFocus={(e) => e.target.select()}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveInlineRate(m.id);
                              if (e.key === 'Escape') setEditingRateMemberId(null);
                            }}
                            style={{
                              width: '85px',
                              padding: '3px 6px',
                              border: '2px solid #1E40AF',
                              borderRadius: '3px',
                              fontSize: '13px',
                              fontWeight: 700,
                              textAlign: 'right',
                              color: '#1E40AF',
                              background: '#FFFFFF',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => saveInlineRate(m.id)}
                            title="Save Amount (Enter)"
                            style={{
                              background: '#166534',
                              color: '#FFFFFF',
                              border: 'none',
                              borderRadius: '3px',
                              padding: '4px 6px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                            }}
                          >
                            <Check size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRateMemberId(null)}
                            title="Cancel (Esc)"
                            style={{
                              background: '#F1F5F9',
                              color: '#64748B',
                              border: '1px solid #CBD5E1',
                              borderRadius: '3px',
                              padding: '4px 6px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                            }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => startInlineEdit(m.id, weeklyRate)}
                          title="Click to edit weekly amount on the spot"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'flex-end',
                            gap: '5px',
                            cursor: 'pointer',
                            padding: '3px 6px',
                            borderRadius: '3px',
                            border: '1px dashed transparent',
                            transition: 'all 0.15s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.border = '1px dashed #1E40AF';
                            e.currentTarget.style.background = '#EFF6FF';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.border = '1px dashed transparent';
                            e.currentTarget.style.background = 'transparent';
                          }}
                        >
                          {weeklyRate > 0 ? (
                            <span className="tabular-numbers" style={{ fontWeight: 700, color: '#1E40AF', fontSize: '13px' }}>
                              {formatINR(weeklyRate)}/wk
                            </span>
                          ) : (
                            <span style={{ fontWeight: 600, color: '#92400E', fontSize: '11px', background: '#FEF3C7', padding: '2px 6px', borderRadius: '3px', border: '1px solid #FCD34D' }}>
                              + Set Rate
                            </span>
                          )}
                          <Edit2 size={11} color={weeklyRate > 0 ? '#94A3B8' : '#92400E'} />
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '10px 14px', color: '#64748B' }}>
                      {m.phone ? (
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Phone size={12} color="#94A3B8" /> {m.phone}
                        </span>
                      ) : (
                        <span style={{ color: '#94A3B8' }}>-</span>
                      )}
                    </td>
                    <td className="tabular-numbers" style={{ padding: '10px 14px', fontWeight: 700, color: '#166534', textAlign: 'right' }}>
                      {formatINR(totalPaid)}
                    </td>
                    <td className="tabular-numbers" style={{ padding: '10px 14px', fontWeight: 600, color: balanceDue > 0 ? '#991B1B' : '#64748B', textAlign: 'right' }}>
                      {balanceDue > 0 ? formatINR(balanceDue) : 'Complete'}
                    </td>
                    <td style={{ padding: '10px 14px', color: '#64748B', fontSize: '12px', maxWidth: '180px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {m.notes || <span style={{ color: '#CBD5E1' }}>None</span>}
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                        <button
                          onClick={() => onOpenPayout(m)}
                          title="Record or view payout disbursement for this member"
                          className="btn-secondary"
                          style={{
                            padding: '3px 8px',
                            fontSize: '11px',
                            color: '#1E40AF',
                            borderColor: '#BFDBFE',
                            background: '#EFF6FF',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontWeight: 600,
                          }}
                        >
                          <Coins size={12} color="#1E40AF" /> Payout
                        </button>
                        <button
                          onClick={() => handleOpenEdit(m)}
                          title="Edit member details & turn"
                          className="btn-secondary"
                          style={{ padding: '4px 7px' }}
                        >
                          <Edit2 size={12} color="#475569" />
                        </button>

                        {confirmDeleteId === m.id ? (
                          <div style={{ display: 'flex', gap: '3px' }}>
                            <button
                              onClick={() => handleDelete(m.id)}
                              style={{
                                background: '#991B1B',
                                color: '#FFFFFF',
                                border: 'none',
                                borderRadius: '3px',
                                padding: '3px 6px',
                                fontSize: '11px',
                                cursor: 'pointer',
                              }}
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="btn-secondary"
                              style={{ padding: '3px 5px', fontSize: '11px' }}
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(m.id)}
                            title="Delete member"
                            className="btn-secondary"
                            style={{ padding: '4px 7px' }}
                          >
                            <Trash2 size={12} color="#991B1B" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Single Member Add/Edit Modal */}
      {showSingleModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '440px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B' }}>
                {editingMember ? 'Edit Member Record' : 'Add New Member'}
              </h3>
              <button
                onClick={() => setShowSingleModal(false)}
                style={{ background: 'transparent', border: 'none', color: '#64748B', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSingleSubmit} style={{ padding: '18px' }}>
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Ramesh Patil"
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

              {/* Prominent Weekly Payment Input without presets */}
              <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '12px 14px', marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1E293B', marginBottom: '6px' }}>
                  Weekly Amount This Person Will Pay (₹) *
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '16px', fontWeight: 800, color: '#1E40AF' }}>₹</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9.]*"
                    autoComplete="off"
                    required
                    className="tabular-numbers"
                    placeholder="Enter amount (e.g. 50, 100, 500, 1000)"
                    value={weeklyCommitmentStr}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9.]/g, '');
                      const parts = clean.split('.');
                      setWeeklyCommitmentStr(parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean);
                    }}
                    onFocus={(e) => e.target.select()}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      border: '1px solid #CBD5E1',
                      borderRadius: '4px',
                      fontSize: '15px',
                      fontWeight: 700,
                      color: '#1E293B',
                      background: '#FFFFFF',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Serial Number (Sr. No.) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    required
                    className="tabular-numbers"
                    placeholder="e.g. 1"
                    value={serialNumberStr}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      setSerialNumberStr(val);
                      if (val) setTurnWeek(parseInt(val, 10));
                    }}
                    onFocus={(e) => e.target.select()}
                    style={{
                      width: '100%',
                      padding: '7px 10px',
                      border: '1px solid #CBD5E1',
                      borderRadius: '4px',
                      fontSize: '13px',
                      fontWeight: 700,
                    }}
                  />
                  <span style={{ fontSize: '10px', color: '#64748B' }}>Serial number given by admin</span>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. 9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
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

              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Admin Remarks / Address / Contact Info
                </label>
                <textarea
                  rows={2}
                  placeholder="Free text notes for admin's personal reference..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '7px 10px',
                    border: '1px solid #CBD5E1',
                    borderRadius: '4px',
                    fontSize: '13px',
                    resize: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowSingleModal(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                >
                  {editingMember ? 'Update Member' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Add Modal */}
      {showBulkModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B' }}>
                Bulk Add Members (Unlimited)
              </h3>
              <button
                onClick={() => setShowBulkModal(false)}
                style={{ background: 'transparent', border: 'none', color: '#64748B', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleBulkSubmit} style={{ padding: '18px' }}>
              <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '10px 12px', marginBottom: '12px', fontSize: '12px', color: '#475569', lineHeight: '1.5' }}>
                Paste participant names below (as many as you want!) with their weekly amount, e.g. <strong style={{ color: '#1E293B' }}>Name - Amount</strong>.
                <br />
                <span style={{ fontSize: '11px', color: '#64748B' }}>
                  Amounts can also be edited anytime directly in the member table.
                </span>
              </div>

              <textarea
                required
                rows={8}
                placeholder={"Ramesh Patil - 2000\nSuresh Deshmukh - 1000\nKiran Shinde - 500\nAnita Upadhye - 1500\nOm Upadhye - 2500"}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '4px',
                  fontSize: '13px',
                  lineHeight: '1.6',
                  marginBottom: '14px',
                }}
              />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '12px', color: '#166534', fontWeight: 600 }}>
                  {bulkText.split('\n').filter((l) => l.trim().length > 0).length} members to be added
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setShowBulkModal(false)}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                  >
                    Add All Members
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
