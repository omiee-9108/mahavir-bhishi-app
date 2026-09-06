export type SchemeStatus = 'active' | 'completed' | 'archived';
export type MemberStatus = 'active' | 'archived';
export type PaymentStatus = 'paid' | 'unpaid' | 'partial';
export type PayoutStatus = 'given' | 'pending';

export interface Scheme {
  id: string;
  name: string;
  frequency: 'weekly';
  total_weeks: number;
  contribution_amount: number;
  start_date: string;
  status: SchemeStatus;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  scheme_id: string;
  serial_number?: number;
  name: string;
  phone?: string;
  notes?: string;
  turn_week: number;
  weekly_commitment?: number;
  status: MemberStatus;
  created_at: string;
  updated_at: string;
}

export interface Contribution {
  id: string;
  scheme_id: string;
  member_id: string;
  week_number: number;
  amount_paid: number;
  date_paid: string;
  status: PaymentStatus;
  remarks?: string;
  updated_at: string;
}

export interface Payout {
  id: string;
  scheme_id: string;
  member_id: string;
  turn_week: number;
  total_paid_so_far: number;
  interest_percentage?: number;
  interest_amount: number;
  admin_fee?: number; // 1 week money kept by admin as fees
  final_payout_amount: number;
  payout_date: string;
  status: PayoutStatus;
  notes?: string;
  updated_at: string;
}

export interface SchemeWeek {
  scheme_id: string;
  week_number: number;
  week_date: string;
}

export interface SchemeWithDetails extends Scheme {
  members: Member[];
  payouts: Payout[];
  total_collected: number;
  total_paid_out: number;
  turns_given_count: number;
  turns_remaining_count: number;
}

export interface MemberSummary {
  member: Member;
  total_paid: number;
  weeks_paid_count: number;
  weeks_partial_count: number;
  weeks_unpaid_count: number;
  payout?: Payout;
}

export interface RegisterCellData {
  contribution?: Contribution;
  member_id: string;
  week_number: number;
}

export interface ElectronAPI {
  // Scheme operations
  getSchemes: () => Promise<Scheme[]>;
  getSchemeById: (id: string) => Promise<Scheme | null>;
  createScheme: (scheme: Omit<Scheme, 'id' | 'created_at' | 'updated_at'>) => Promise<Scheme>;
  updateScheme: (id: string, updates: Partial<Scheme>) => Promise<Scheme>;
  deleteScheme: (id: string) => Promise<boolean>;

  // Week Date operations
  getSchemeWeeks: (schemeId: string) => Promise<SchemeWeek[]>;
  setSchemeWeekDate: (schemeId: string, weekNumber: number, weekDate: string) => Promise<boolean>;
  bulkSetSchemeWeekDates: (schemeId: string, weeks: { week_number: number; week_date: string }[]) => Promise<boolean>;

  // Member operations
  getMembers: (schemeId: string) => Promise<Member[]>;
  createMember: (member: Omit<Member, 'id' | 'created_at' | 'updated_at'>) => Promise<Member>;
  bulkCreateMembers: (schemeId: string, names: string[], startingTurn?: number, defaultCommitment?: number) => Promise<Member[]>;
  updateMember: (id: string, updates: Partial<Member>) => Promise<Member>;
  deleteMember: (id: string) => Promise<boolean>;

  // Contribution operations
  getContributions: (schemeId: string) => Promise<Contribution[]>;
  saveContribution: (contribution: Omit<Contribution, 'id' | 'updated_at'>) => Promise<Contribution>;
  batchSaveContributions: (contributions: Omit<Contribution, 'id' | 'updated_at'>[]) => Promise<Contribution[]>;

  // Payout operations
  getPayouts: (schemeId: string) => Promise<Payout[]>;
  savePayout: (payout: Omit<Payout, 'id' | 'updated_at'>) => Promise<Payout>;
  deletePayout: (id: string) => Promise<boolean>;

  // Backup and Restore
  backupDatabase: () => Promise<{ success: boolean; filePath?: string; error?: string }>;
  restoreDatabase: () => Promise<{ success: boolean; error?: string }>;
  exportToExcel: (schemeId: string) => Promise<{ success: boolean; filePath?: string; error?: string }>;
  getDatabasePath: () => Promise<string>;
  getAutoBackupStatus: () => Promise<AutoBackupStatus>;
  openBackupFolder: () => Promise<boolean>;
  openAppFolder: () => Promise<boolean>;
  restoreSpecificSnapshot: (filePath: string) => Promise<{ success: boolean; error?: string }>;

  // --- Monthly Recurring Deposit (RD) Operations ---
  getRdSchemes: () => Promise<import('./rd').RdScheme[]>;
  createRdScheme: (data: Omit<import('./rd').RdScheme, 'id' | 'created_at' | 'updated_at'>) => Promise<import('./rd').RdScheme>;
  updateRdScheme: (id: string, data: Partial<import('./rd').RdScheme>) => Promise<import('./rd').RdScheme>;
  deleteRdScheme: (id: string) => Promise<boolean>;

  getRdAccounts: (rdSchemeId: string) => Promise<import('./rd').RdAccount[]>;
  createRdAccount: (data: Omit<import('./rd').RdAccount, 'id' | 'created_at' | 'updated_at'>) => Promise<import('./rd').RdAccount>;
  bulkAddRdAccounts: (accounts: Omit<import('./rd').RdAccount, 'id' | 'created_at' | 'updated_at'>[]) => Promise<import('./rd').RdAccount[]>;
  updateRdAccount: (id: string, data: Partial<import('./rd').RdAccount>) => Promise<import('./rd').RdAccount>;
  deleteRdAccount: (id: string) => Promise<boolean>;

  getRdInstallments: (rdSchemeId: string) => Promise<import('./rd').RdInstallment[]>;
  saveRdInstallment: (installment: Omit<import('./rd').RdInstallment, 'id' | 'updated_at'>) => Promise<import('./rd').RdInstallment>;
  batchSaveRdInstallments: (installments: Omit<import('./rd').RdInstallment, 'id' | 'updated_at'>[]) => Promise<import('./rd').RdInstallment[]>;

  getRdSettlements: (rdSchemeId: string) => Promise<import('./rd').RdSettlement[]>;
  saveRdSettlement: (settlement: Omit<import('./rd').RdSettlement, 'id' | 'created_at' | 'updated_at'>) => Promise<import('./rd').RdSettlement>;
  deleteRdSettlement: (id: string) => Promise<boolean>;
  showNotification?: (title: string, body: string) => Promise<boolean>;
}

export * from './rd';

export interface AutoBackupSnapshot {
  fileName: string;
  filePath: string;
  sizeBytes: number;
  createdAt: string;
  actionReason?: string;
}

export interface AutoBackupStatus {
  dedicatedFolderPath: string;
  secondaryFolderPath: string;
  lastBackupTime: string;
  lastAction: string;
  totalSnapshots: number;
  snapshots: AutoBackupSnapshot[];
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
