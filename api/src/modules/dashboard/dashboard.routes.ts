import { Hono } from "hono";
import { z } from "zod";
import {
  allocateByWeight,
  BUCKET_ORDER,
  calculateBucketAmounts,
  DEFAULT_PERCENTAGES,
  type BucketKey,
} from "../budgets/budgets.calculations.js";
import { readPence, toSafePence } from "../../lib/pence.js";
import { readFinancialRows } from "../../lib/readFinancialRows.js";
import { fail, ok } from "../../lib/response.js";
import { logDbError } from "../../lib/dbLog.js";
import { getUserSupabase } from "../../lib/supabase.js";
import { requireAuth, type AuthEnv } from "../../middleware/auth.js";

const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

function currentUkMonth(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  if (!year || !month) throw new Error("Could not determine current month.");
  return `${year}-${month}`;
}

interface DashboardTransactionRow {
  readonly id: string;
  readonly description: string;
  readonly amount_pence: number | string;
  readonly bucket: string | null;
  readonly transaction_date: string;
  readonly month: string;
  readonly owner_user_id: string;
  readonly household_id: string | null;
  readonly created_at: string;
}

export const dashboardRouter = new Hono<AuthEnv>();

dashboardRouter.use("*", requireAuth);

dashboardRouter.get("/", async (c) => {
  const requestedMonth = c.req.query("month");
  const parsedMonth =
    requestedMonth === undefined
      ? monthSchema.safeParse(currentUkMonth())
      : monthSchema.safeParse(requestedMonth);
  if (!parsedMonth.success) {
    return fail(c, 400, "INVALID_MONTH", "Month must be in YYYY-MM format.");
  }
  const month = parsedMonth.data;
  const supabase = getUserSupabase(c.get("authUser").accessToken);

  const [budgetResult, householdResult] = await Promise.all([
    readFinancialRows((from, to) =>
      supabase
        .from("budgets")
        .select("id, owner_user_id, household_id, month")
        .eq("month", month)
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("households")
      .select("id, name, household_members!inner(user_id, role)")
      .order("created_at", { ascending: false }),
  ]);

  if (budgetResult.error) {
    logDbError("budgets", budgetResult.error);
    return fail(c, 500, "DB_ERROR", "Could not load dashboard budgets.");
  }
  if (householdResult.error) {
    logDbError("households", householdResult.error);
    return fail(c, 500, "DB_ERROR", "Could not load dashboard households.");
  }
  const budgets = budgetResult.data ?? [];
  const userId = c.get("authUser").id;
  const householdIds = new Set(
    budgets.flatMap((budget) =>
      budget.household_id ? [budget.household_id] : [],
    ),
  );
  const transactionResult = await readFinancialRows((from, to) =>
    supabase
      .from("transactions")
      .select(
        "id, description, amount_pence, bucket, transaction_date, month, owner_user_id, household_id, created_at",
      )
      .eq("month", month)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  if (transactionResult.error) {
    logDbError("transactions", transactionResult.error);
    return fail(c, 500, "DB_ERROR", "Could not load dashboard spending.");
  }
  const transactionRows = transactionResult.data as DashboardTransactionRow[];

  const scopedTransactions = transactionRows.filter((transaction) =>
    transaction.household_id
      ? householdIds.has(transaction.household_id)
      : transaction.owner_user_id === userId,
  );
  const [incomeResult, bucketResult] = await Promise.all([
    readFinancialRows((from, to) =>
      supabase
        .from("budget_income_entries")
        .select("budget_id, amount_pence, budgets!inner(month)")
        .eq("budgets.month", month)
        .order("id")
        .range(from, to),
    ),
    readFinancialRows((from, to) =>
      supabase
        .from("budget_buckets")
        .select("budget_id, bucket, percentage, budgets!inner(month)")
        .eq("budgets.month", month)
        .order("id")
        .range(from, to),
    ),
  ]);

  if (incomeResult.error) {
    logDbError("budget_income_entries", incomeResult.error);
    return fail(c, 500, "DB_ERROR", "Could not load dashboard income.");
  }
  if (bucketResult.error) {
    logDbError("budget_buckets", bucketResult.error);
    return fail(c, 500, "DB_ERROR", "Could not load budget allocations.");
  }

  const incomeByBudget = new Map<string, bigint>();
  for (const row of incomeResult.data ?? []) {
    incomeByBudget.set(
      row.budget_id,
      (incomeByBudget.get(row.budget_id) ?? 0n) + readPence(row.amount_pence),
    );
  }

  const percentagesByBudget = new Map<string, Record<BucketKey, number>>();
  for (const budget of budgets) {
    percentagesByBudget.set(budget.id, { ...DEFAULT_PERCENTAGES });
  }
  for (const row of bucketResult.data ?? []) {
    if ((BUCKET_ORDER as readonly string[]).includes(row.bucket)) {
      const percentages = percentagesByBudget.get(row.budget_id);
      if (percentages) percentages[row.bucket as BucketKey] = row.percentage;
    }
  }

  let totalSpentPence = 0n;
  const aggregateSpent: Record<BucketKey, bigint> = {
    needs: 0n,
    wants: 0n,
    savings: 0n,
    debt: 0n,
  };
  for (const transaction of scopedTransactions) {
    const amount = readPence(transaction.amount_pence);
    totalSpentPence += amount;
    if (
      !transaction.bucket ||
      !(BUCKET_ORDER as readonly string[]).includes(transaction.bucket)
    )
      continue;
    aggregateSpent[transaction.bucket as BucketKey] += amount;
  }

  let totalIncomePence = 0n;
  const aggregateAllocated: Record<BucketKey, bigint> = {
    needs: 0n,
    wants: 0n,
    savings: 0n,
    debt: 0n,
  };

  for (const budget of budgets) {
    const income = incomeByBudget.get(budget.id) ?? 0n;
    totalIncomePence += income;
    const percentages = percentagesByBudget.get(budget.id) ?? {
      ...DEFAULT_PERCENTAGES,
    };
    const allocation = calculateBucketAmounts(toSafePence(income), percentages);
    for (const bucket of BUCKET_ORDER) {
      aggregateAllocated[bucket] += BigInt(allocation[bucket]);
    }
  }

  const aggregateAllocatedPence = {
    needs: toSafePence(aggregateAllocated.needs),
    wants: toSafePence(aggregateAllocated.wants),
    savings: toSafePence(aggregateAllocated.savings),
    debt: toSafePence(aggregateAllocated.debt),
  };
  const aggregatePercentages = allocateByWeight(
    100,
    aggregateAllocatedPence,
    totalIncomePence,
  );

  const households = (householdResult.data ?? []).flatMap((household) =>
    household.household_members
      .filter((member) => member.user_id === userId)
      .map((member) => ({
        id: household.id,
        name: household.name,
        role: member.role,
      })),
  );

  return ok(c, {
    month,
    overview: {
      totalIncomePence: toSafePence(totalIncomePence),
      totalSpendingPence: toSafePence(totalSpentPence),
      remainingBudgetPence: toSafePence(totalIncomePence - totalSpentPence),
    },
    budgetBreakdown: BUCKET_ORDER.map((bucket) => ({
      bucket,
      allocatedPercentage: aggregatePercentages[bucket],
      allocatedPence: aggregateAllocatedPence[bucket],
      spentPence: toSafePence(aggregateSpent[bucket]),
      remainingPence: toSafePence(
        aggregateAllocated[bucket] - aggregateSpent[bucket],
      ),
    })),
    recentTransactions: scopedTransactions.slice(0, 5).map((transaction) => ({
      id: transaction.id,
      description: transaction.description,
      amountPence: toSafePence(readPence(transaction.amount_pence)),
      category: transaction.bucket,
      date: transaction.transaction_date,
    })),
    households,
  });
});