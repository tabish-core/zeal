import { MAX_SAFE_INCOME_PENCE } from '@/utils/budget/budgetSplitResolver';
import type { Pence } from '@/types/budget.types';

const MAX_SAFE_INCOME_BIGINT = BigInt(MAX_SAFE_INCOME_PENCE);
const COMPACT_THRESHOLD_POUNDS = 1_000_000;
const COMPACT_UNITS: readonly { value: number; suffix: string }[] = [
  { value: 1e15, suffix: 'Qa' },
  { value: 1e12, suffix: 'T' },
  { value: 1e9, suffix: 'B' },
  { value: 1e6, suffix: 'M' },
  { value: 1e3, suffix: 'K' },
];

export function formatExactGbp(absPence: number, isNegative: boolean): string {
  const pounds = Math.floor(absPence / 100);
  const remainder = absPence % 100;
  const formattedPounds = pounds.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formattedPence = remainder.toString().padStart(2, '0');
  return `${isNegative ? '-£' : '£'}${formattedPounds}.${formattedPence}`;
}

export function formatGbp(pence: Pence): string {
  if (!Number.isFinite(pence) || !Number.isSafeInteger(pence)) {
    return '—';
  }
  const isNegative = pence < 0;
  const absPence = Math.abs(pence);
  const absPounds = absPence / 100;

  if (absPounds < COMPACT_THRESHOLD_POUNDS) {
    return formatExactGbp(absPence, isNegative);
  }

  for (const unit of COMPACT_UNITS) {
    if (absPounds >= unit.value) {
      const scaled = (absPounds / unit.value).toFixed(2).replace(/\.?0+$/, '');
      return `${isNegative ? '-£' : '£'}${scaled}${unit.suffix}`;
    }
  }

  return formatExactGbp(absPence, isNegative);
}

export function exceedsMaxIncome(raw: string): boolean {
  const cleaned = raw.replace(/[£,\s]/g, '');
  if (!/^\d+(?:\.\d{0,2})?$/.test(cleaned)) {
    return false;
  }
  const [poundsPart, pencePart = ''] = cleaned.split('.');
  const normalizedPounds = poundsPart.replace(/^0+/, '') || '0';
  const normalizedPence = pencePart.padEnd(2, '0');
  const totalPence = BigInt(normalizedPounds) * 100n + BigInt(normalizedPence);
  return totalPence > MAX_SAFE_INCOME_BIGINT;
}

export function parseSignedGbpToPence(raw: string): { pence: Pence | null; error: string | null } {
  const trimmed = raw.trim();
  const negative = trimmed.startsWith('-');
  const cleaned = trimmed.replace(/^[+-]/, '').replace(/[£,\s]/g, '');
  if (cleaned === '') {
    return { pence: 0 as Pence, error: null };
  }
  if (!/^\d+(?:\.\d{0,2})?$/.test(cleaned)) {
    return { pence: null, error: 'Enter a valid GBP amount with up to two decimal places.' };
  }
  const [poundsPart, pencePart = ''] = cleaned.split('.');
  const normalizedPounds = poundsPart.replace(/^0+/, '') || '0';
  const normalizedPence = pencePart.padEnd(2, '0');
  const total = BigInt(normalizedPounds) * 100n + BigInt(normalizedPence);
  const value = Number(total);
  if (!Number.isSafeInteger(value)) {
    return { pence: null, error: 'Amount is too large.' };
  }
  return { pence: (negative ? -value : value) as Pence, error: null };
}
export function parseGbpToPence(raw: string): { pence: Pence | null; error: string | null } {
  const cleaned = raw.replace(/[£,\s]/g, '');
  if (cleaned === '') {
    return { pence: 0 as Pence, error: null };
  }
  if (!/^\d+(?:\.\d{0,2})?$/.test(cleaned)) {
    return {
      pence: null,
      error: 'Enter a valid non-negative GBP amount with up to two decimal places.',
    };
  }
  const [poundsPart, pencePart = ''] = cleaned.split('.');
  const normalizedPounds = poundsPart.replace(/^0+/, '') || '0';
  const normalizedPence = pencePart.padEnd(2, '0');
  const totalPence = BigInt(normalizedPounds) * 100n + BigInt(normalizedPence);

  if (totalPence > MAX_SAFE_INCOME_BIGINT) {
    return { pence: null, error: 'Amount is above the supported maximum.' };
  }

  return { pence: Number(totalPence) as Pence, error: null };
}

export function formatPenceInput(pence: number): string {
  const absolute = Math.abs(pence);
  return `${pence < 0 ? '-' : ''}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
}