import { calculateDebtProgress } from "./debtProgress.js";
import { logDbError } from "../../lib/dbLog.js";
import { readFinancialRows } from "../../lib/readFinancialRows.js";
import { readPence } from "../../lib/pence.js";
import type { DbClient } from "../../lib/supabase.js";

export interface DebtRow {
  readonly id: string;
  readonly name: string;
  readonly original_amount_pence: number | string;
  readonly due_date: string | null;
  readonly notes: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface RepaymentRow {
  readonly id: string;
  readonly amount_pence: number | string;
  readonly repayment_date: string;
  readonly description: string | null;
  readonly created_at: string;
}

export async function loadRepaymentTotals(
  supabase: DbClient,
  debtIds: readonly string[],
): Promise<Map<string, bigint> | null> {
  const totals = new Map<string, bigint>();
  const { data: rows, error } = await readFinancialRows((from, to) =>
    supabase
      .from("debt_repayments")
      .select("debt_id, amount_pence")
      .in("debt_id", debtIds)
      .order("id")
      .range(from, to),
  );
  if (error) {
    logDbError("debt_repayments", error);
    return null;
  }
  for (const row of rows) {
    totals.set(
      row.debt_id,
      (totals.get(row.debt_id) ?? 0n) + readPence(row.amount_pence),
    );
  }
  return totals;
}

export async function loadTotalOutstanding(
  supabase: DbClient,
): Promise<number | null> {
  const pageSize = 500;
  let total = 0n;
  for (let offset = 0; ;) {
    const { data, error } = await supabase
      .from("debts")
      .select("id, original_amount_pence")
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) {
      logDbError("debts", error);
      return null;
    }
    const rows = data ?? [];
    if (rows.length > 0) {
      const totals = await loadRepaymentTotals(
        supabase,
        rows.map((row) => row.id),
      );
      if (!totals) return null;
      for (const row of rows) {
        const progress = calculateDebtProgress(
          Number(row.original_amount_pence),
          totals.get(row.id) ?? 0n,
        );
        total += BigInt(progress.outstandingPence);
      }
    }
    if (rows.length === 0) {
      return total <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(total) : null;
    }
    offset += rows.length;
  }
}
