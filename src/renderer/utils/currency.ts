/**
 * Currency and number formatting utilities for Bhishi Register
 */

export function formatINR(amount: number | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(amount)) {
    return '₹0';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(amount: number | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(amount)) {
    return '0';
  }
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(amount);
}

export function parseAmount(value: string | number): number {
  if (typeof value === 'number') return isNaN(value) ? 0 : Math.max(0, value);
  const cleaned = sanitizeAmountInput(String(value));
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : Math.max(0, parsed);
}

/**
 * Normalizes and sanitizes user input for currency and numbers.
 * Supports:
 * - English digits (0-9)
 * - Devanagari numerals (०-९) used in Marathi/Hindi keyboard layouts
 * - Arabic-Indic (٠-٩) and Eastern Arabic-Indic (۰-۹)
 * - Fullwidth numerals (０-９)
 * - Strips currency symbols (₹, $, Rs), commas, and spaces
 * - Ensures at most one decimal point
 */
export function sanitizeAmountInput(inputVal: string): string {
  if (!inputVal) return '';
  const normalized = inputVal
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 2406))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[０-９]/g, (d) => String(d.charCodeAt(0) - 65296));
  
  const clean = normalized.replace(/[^0-9.]/g, '');
  const parts = clean.split('.');
  return parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean;
}
