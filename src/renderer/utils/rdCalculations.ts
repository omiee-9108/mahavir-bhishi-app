/**
 * Financial Calculation Utilities for Monthly Recurring Deposit (RD)
 */

export interface MonthMeta {
  monthNumber: number;
  monthLabel: string; // e.g. "Jan 2026"
  dueDate: string; // e.g. "2026-01-10"
}

/**
 * Calculates RD Expected Maturity Value.
 * Standard Indian formula:
 * Total Principal = monthlyAmount * tenureMonths
 * For simple interest: I = P * [n(n+1) / 2] * (r / 1200)
 * For quarterly compounding (Indian Banking standard):
 * M = P * ( (1 + r/400)^(4*t) - 1 ) / (1 - (1 + r/400)^(-1/3) )
 */
export function calculateRdMaturity(
  monthlyAmount: number,
  tenureMonths: number,
  annualRatePercent: number,
  compounding: 'monthly' | 'quarterly' | 'simple' = 'quarterly'
): { principal: number; interest: number; maturityAmount: number } {
  const P = Math.max(0, monthlyAmount);
  const n = Math.max(1, tenureMonths);
  const r = Math.max(0, annualRatePercent);

  const principal = P * n;

  if (P === 0 || r === 0) {
    return { principal, interest: 0, maturityAmount: principal };
  }

  let maturityAmount = 0;

  if (compounding === 'simple') {
    // Simple Interest on Recurring Deposit
    // Each month's deposit earns interest for the remaining months
    const interest = P * ((n * (n + 1)) / 2) * (r / 1200);
    maturityAmount = principal + interest;
  } else if (compounding === 'monthly') {
    // Monthly compounding
    const i = r / 1200;
    for (let m = 1; m <= n; m++) {
      const monthsInvested = n - m + 1;
      maturityAmount += P * Math.pow(1 + i, monthsInvested);
    }
  } else {
    // Quarterly compounding (Indian Bank Standard)
    // Quarter rate
    const i = r / 400;
    for (let m = 1; m <= n; m++) {
      const quartersInvested = (n - m + 1) / 3;
      maturityAmount += P * Math.pow(1 + i, quartersInvested);
    }
  }

  const roundedMaturity = Math.round(maturityAmount);
  const interest = Math.max(0, roundedMaturity - principal);

  return {
    principal,
    interest,
    maturityAmount: roundedMaturity,
  };
}

/**
 * Generates month meta labels (Month 1: Jan 2026, Month 2: Feb 2026 ...) based on start date
 */
export function generateMonthLabels(startDateStr: string, tenureMonths: number): MonthMeta[] {
  const result: MonthMeta[] = [];
  const baseDate = startDateStr ? new Date(startDateStr) : new Date();
  const dayOfMonth = baseDate.getDate() || 10;

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  for (let m = 1; m <= tenureMonths; m++) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() + (m - 1), dayOfMonth);
    const mName = monthNames[d.getMonth()];
    const y = d.getFullYear();
    const formattedDate = `${y}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    result.push({
      monthNumber: m,
      monthLabel: `${mName} ${y}`,
      dueDate: formattedDate,
    });
  }

  return result;
}

/**
 * Calculates the exact RD Maturity Date based on start date and tenure in months
 */
export function calculateMaturityDate(startDateStr: string, tenureMonths: number): string {
  if (!startDateStr) return '';
  try {
    const parts = startDateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month + tenureMonths, day);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const date = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${date}`;
    }
    const d = new Date(startDateStr);
    d.setMonth(d.getMonth() + tenureMonths);
    return d.toISOString().split('T')[0];
  } catch {
    return '';
  }
}
