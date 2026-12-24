import { Platform } from 'react-native';

import { BUDGET_PERCENTAGE_TOTAL } from '@/constants/budget';
import { BUCKET_ORDER } from '@/services/budgetService';
import { MAX_SAFE_INCOME_PENCE } from '@/services/budgetSplitResolver';
import type { BudgetDataSnapshot } from '@/store/budgetSlice';
import type {
  BucketPercentage,
  BudgetBucket,
  BudgetPercentages,
  IncomeEntry,
  IncomeType,
  Pence,
  SubPot,
} from '@/types';

const STORAGE_KEY = 'zeal.budget.v1';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isSafeMoney = (value: unknown): value is Pence =>
  typeof value === 'number' &&
  Number.isSafeInteger(value) &&
  value >= 0 &&
  value <= MAX_SAFE_INCOME_PENCE;

const isBucket = (value: unknown): value is BudgetBucket =>
  typeof value === 'string' && (BUCKET_ORDER as readonly string[]).includes(value);

const isIncomeType = (value: unknown): value is IncomeType =>
  value === 'salary' || value === 'one_off';

function parsePercentages(raw: unknown): BudgetPercentages | null {
  if (!isRecord(raw)) return null;
  let total = 0;
  const result = {} as Record<BudgetBucket, BucketPercentage>;
  for (const bucket of BUCKET_ORDER) {
    const val = raw[bucket];
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val > BUDGET_PERCENTAGE_TOTAL) {
      return null;
    }
    result[bucket] = val as BucketPercentage;
    total += val;
  }
  return total === BUDGET_PERCENTAGE_TOTAL ? (result as BudgetPercentages) : null;
}

function parseIncomeEntries(raw: unknown): IncomeEntry[] | null {
  if (!Array.isArray(raw)) return null;
  const entries: IncomeEntry[] = [];
  for (const item of raw) {
    if (!isRecord(item)) return null;
    if (
      typeof item.id !== 'string' ||
      !item.id ||
      typeof item.label !== 'string' ||
      !item.label.trim() ||
      !isIncomeType(item.type) ||
      !isSafeMoney(item.amount) ||
      item.amount <= 0
    ) {
      return null;
    }
    entries.push({
      id: item.id,
      label: item.label.trim(),
      type: item.type,
      amount: item.amount,
    });
  }
  return entries;
}

function parseSubPots(raw: unknown): SubPot[] | null {
  if (!Array.isArray(raw)) return null;
  const pots: SubPot[] = [];
  for (const item of raw) {
    if (!isRecord(item)) return null;
    if (
      typeof item.id !== 'string' ||
      !item.id ||
      !isBucket(item.bucket) ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      !isSafeMoney(item.plannedAmount) ||
      typeof item.transactionCount !== 'number' ||
      !Number.isSafeInteger(item.transactionCount) ||
      item.transactionCount < 0
    ) {
      return null;
    }
    pots.push({
      id: item.id,
      bucket: item.bucket,
      name: item.name.trim(),
      plannedAmount: item.plannedAmount,
      transactionCount: item.transactionCount,
    });
  }
  return pots;
}

export function parsePersistedBudget(rawJson: string): BudgetDataSnapshot | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed) || parsed.version !== 1) return null;
    const percentages = parsePercentages(parsed.percentages);
    const incomeEntries = parseIncomeEntries(parsed.incomeEntries);
    const subPots = parseSubPots(parsed.subPots);
    if (!percentages || !incomeEntries || !subPots) return null;
    return { version: 1, incomeEntries, percentages, subPots };
  } catch {
    return null;
  }
}

export function loadBudgetSnapshot(): {
  snapshot: BudgetDataSnapshot | null;
  error: string | null;
} {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === null) return { snapshot: null, error: null };
      const parsed = parsePersistedBudget(raw);
      if (!parsed) {
        return {
          snapshot: null,
          error: 'Saved budget data was corrupted or outdated and could not be loaded.',
        };
      }
      return { snapshot: parsed, error: null };
    }
    // Native persistence requires an approved storage package (not yet installed).
    return { snapshot: null, error: null };
  } catch {
    return {
      snapshot: null,
      error: 'Saved budget data could not be accessed.',
    };
  }
}

export function saveBudgetSnapshot(snapshot: BudgetDataSnapshot): void {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // Storage write failures are non-fatal; Redux state remains authoritative for the session.
  }
}

