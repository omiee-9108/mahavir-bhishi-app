export type RdSchemeStatus = 'active' | 'completed' | 'archived';
export type RdAccountStatus = 'active' | 'matured' | 'closed' | 'archived';
export type RdInstallmentStatus = 'paid' | 'unpaid' | 'partial';
export type RdSettlementType = 'maturity' | 'premature';
export type RdPaymentMode = 'Cash' | 'Online' | 'Cheque' | 'Other';

export interface RdScheme {
  id: string;
  name: string;
  tenure_months: number;
  annual_interest_rate: number; // in percentage, e.g. 7.5 or 8.0
  compounding_frequency: 'monthly' | 'quarterly' | 'simple';
  start_date: string; // YYYY-MM-DD
  status: RdSchemeStatus;
  created_at: string;
  updated_at: string;
}

export interface RdAccount {
  id: string;
  rd_scheme_id: string;
  account_number: string; // e.g. "RD-001" or manual serial
  member_name: string;
  phone?: string;
  address?: string;
  nominee_name?: string;
  nominee_relation?: string;
  monthly_amount: number; // Agreed monthly deposit (e.g. 1000, 2000)
  start_date: string; // Opening date
  tenure_months: number;
  interest_rate: number; // Inherited or custom rate % p.a.
  expected_maturity_amount: number; // Total principal + expected interest
  status: RdAccountStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface RdInstallment {
  id: string;
  rd_scheme_id: string;
  account_id: string;
  month_number: number; // 1, 2, 3 ... tenure
  month_label: string; // e.g. "Jan 2026", "Feb 2026"
  due_date: string; // YYYY-MM-DD
  paid_date?: string; // YYYY-MM-DD
  amount_due: number;
  amount_paid: number;
  penalty_amount?: number;
  status: RdInstallmentStatus;
  mode: RdPaymentMode;
  remarks?: string;
  updated_at: string;
}

export interface RdSettlement {
  id: string;
  rd_scheme_id: string;
  account_id: string;
  settlement_date: string;
  settlement_type: RdSettlementType;
  total_principal_paid: number;
  total_interest_paid: number;
  penalty_deducted: number;
  final_settlement_amount: number;
  payment_mode: RdPaymentMode;
  remarks?: string;
  created_at: string;
  updated_at: string;
}
