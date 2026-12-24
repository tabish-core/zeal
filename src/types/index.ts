/**
 * ZEAL Phase 1 foundational shared types.
 * Rules source: AGENTS.md §3, docs/DESIGN.md §5–§6.
 *
 * Keep minimal. No calculation or business logic belongs here.
 */

/**
 * Supported currency code for Phase 1.
 */
export type CurrencyCode = 'GBP';

/**
 * Monetary amount represented as an integer number of pence (never float).
 * Example: £12.34 is represented as `1234`.
 */
export type Pence = number & { readonly __brand: 'Pence' };

/**
 * Explicit currency-tagged monetary value.
 */
export interface Money {
  readonly amount: Pence;
  readonly currency: CurrencyCode;
}

/**
 * Calendar date in ISO-8601 format (`YYYY-MM-DD`).
 */
export type ISODate = string & { readonly __brand: 'ISODate' };

/**
 * Billing/budget month in ISO-8601 year-month format (`YYYY-MM`).
 */
export type YearMonth = string & { readonly __brand: 'YearMonth' };

/**
 * Timestamp in ISO-8601 UTC format (e.g. `2026-12-23T12:00:00.000Z`).
 */
export type ISOTimestamp = string & { readonly __brand: 'ISOTimestamp' };

/** Canonical bucket labels are not yet finalized in docs. */
export type BudgetBucket = 'needs' | 'wants' | 'savings' | 'debt';

/** Whole percentage (0–100). Four bucket percentages must sum to 100. */
export type BucketPercentage = number & { readonly __brand: 'BucketPercentage' };

export type BudgetPercentages = Record<BudgetBucket, BucketPercentage>;

export type IncomeType = 'salary' | 'one_off';

export interface IncomeEntry {
  readonly id: string;
  readonly label: string;
  readonly type: IncomeType;
  readonly amount: Pence;
}

export interface SubPot {
  readonly id: string;
  readonly bucket: BudgetBucket;
  readonly name: string;
  readonly plannedAmount: Pence;
  readonly transactionCount: number;
}

