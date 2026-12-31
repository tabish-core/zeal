import { Hono, type Context } from "hono";
import { z } from "zod";

import { calculateDebtProgress } from "../lib/debtProgress.js";
import { isValidCalendarDate } from "../lib/date.js";
import { logDbError } from "../lib/dbLog.js";
import { readFinancialRows } from "../lib/readFinancialRows.js";
import { readPence, toSafePence } from "../lib/pence.js";
import { fail, ok } from "../lib/response.js";
import { getUserSupabase, type DbClient } from "../lib/supabase.js";
import { requireAuth, type AuthEnv } from "../middleware/auth.js";

const idSchema = z.string().uuid();
const moneySchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const dateSchema = z
  .string()
  .refine(isValidCalendarDate, "Date must be a valid YYYY-MM-DD date.");
const createDebtSchema = z.object({
  name: z.string().trim().min(1).max(120),
  originalAmountPence: moneySchema,
  dueDate: dateSchema.nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});
const updateDebtSchema = createDebtSchema
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    "Provide at least one debt field to update.",
  );
const repaymentSchema = z.object({
  amountPence: moneySchema,
  repaymentDate: dateSchema,
  description: z.string().trim().max(160).optional(),
});
const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

interface DebtRow {
  readonly id: string;
  readonly name: string;
  readonly original_amount_pence: number | string;
  readonly due_date: string | null;
  readonly notes: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

interface RepaymentRow {
  readonly id: string;
  readonly amount_pence: number | string;
  readonly repayment_date: string;
  readonly description: string | null;
  readonly created_at: string;
}

async function loadRepaymentTotals(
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

async function loadTotalOutstanding(
  supabase: DbClient,
): Promise<number | null> {
  const pageSize = 500;
  let total = 0n;
  for (let offset = 0; ; ) {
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

function presentDebt(debt: DebtRow, repaymentsPence: bigint) {
  const progress = calculateDebtProgress(
    Number(debt.original_amount_pence),
    repaymentsPence,
  );
  return {
    id: debt.id,
    name: debt.name,
    originalAmountPence: progress.originalAmountPence,
    repaidAmountPence: toSafePence(repaymentsPence),
    outstandingBalancePence: progress.outstandingPence,
    percentageRepaid: progress.percentageRepaid,
    dueDate: debt.due_date,
    notes: debt.notes,
    createdAt: debt.created_at,
    updatedAt: debt.updated_at,
  };
}

async function loadDebt(c: Context<AuthEnv>, debtId: string) {
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error } = await supabase
    .from("debts")
    .select(
      "id, name, original_amount_pence, due_date, notes, created_at, updated_at",
    )
    .eq("id", debtId)
    .maybeSingle();
  if (error) {
    logDbError("debts", error);
    return {
      data: null,
      response: fail(c, 500, "DB_ERROR", "Could not load debt."),
    };
  }
  if (!data)
    return {
      data: null,
      response: fail(c, 404, "NOT_FOUND", "Debt not found."),
    };
  return { data: data as DebtRow, response: null };
}

export const debtsRouter = new Hono<AuthEnv>();
debtsRouter.use("*", requireAuth);

debtsRouter.get("/", async (c) => {
  const parsed = pageSchema.safeParse({
    limit: c.req.query("limit"),
    offset: c.req.query("offset"),
  });
  if (!parsed.success)
    return fail(c, 400, "INVALID_PAGE", "Invalid debt page.");
  const { limit, offset } = parsed.data;
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error, count } = await supabase
    .from("debts")
    .select(
      "id, name, original_amount_pence, due_date, notes, created_at, updated_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id")
    .range(offset, offset + limit - 1);
  if (error) {
    logDbError("debts", error);
    return fail(c, 500, "DB_ERROR", "Could not load debts.");
  }
  const debts = (data ?? []) as DebtRow[];
  const [totals, totalOutstandingBalancePence] = await Promise.all([
    debts.length > 0
      ? loadRepaymentTotals(
          supabase,
          debts.map((debt) => debt.id),
        )
      : Promise.resolve(new Map<string, bigint>()),
    loadTotalOutstanding(supabase),
  ]);
  if (!totals || totalOutstandingBalancePence === null)
    return fail(c, 500, "DB_ERROR", "Could not load debt progress.");
  return ok(c, {
    items: debts.map((debt) => presentDebt(debt, totals.get(debt.id) ?? 0n)),
    total: count ?? debts.length,
    totalOutstandingBalancePence,
    limit,
    offset,
  });
});

debtsRouter.post("/", async (c) => {
  const parsed = createDebtSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success)
    return fail(
      c,
      400,
      "INVALID_DEBT",
      "Provide a name, positive amount, and valid optional due date.",
    );
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const input = parsed.data;
  const { data, error } = await supabase
    .from("debts")
    .insert({
      user_id: c.get("authUser").id,
      name: input.name,
      original_amount_pence: input.originalAmountPence,
      due_date: input.dueDate ?? null,
      notes: input.notes?.trim() || null,
    })
    .select(
      "id, name, original_amount_pence, due_date, notes, created_at, updated_at",
    )
    .maybeSingle();
  if (error) {
    logDbError("debts", error);
    return fail(c, 500, "DB_ERROR", "Could not create debt.");
  }
  if (!data) return fail(c, 500, "DB_ERROR", "Could not create debt.");
  return ok(c, presentDebt(data as DebtRow, 0n), 201);
});

debtsRouter.get("/:debtId/repayments", async (c) => {
  const debtId = idSchema.safeParse(c.req.param("debtId"));
  const parsed = pageSchema.safeParse({
    limit: c.req.query("limit"),
    offset: c.req.query("offset"),
  });
  if (!debtId.success || !parsed.success)
    return fail(c, 400, "INVALID_INPUT", "Invalid debt ID or repayment page.");
  const loaded = await loadDebt(c, debtId.data);
  if (loaded.response) return loaded.response;
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error, count } = await supabase
    .from("debt_repayments")
    .select("id, amount_pence, repayment_date, description, created_at", {
      count: "exact",
    })
    .eq("debt_id", debtId.data)
    .order("repayment_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id")
    .range(parsed.data.offset, parsed.data.offset + parsed.data.limit - 1);
  if (error) {
    logDbError("debt_repayments", error);
    return fail(c, 500, "DB_ERROR", "Could not load repayment history.");
  }
  return ok(c, {
    items: ((data ?? []) as RepaymentRow[]).map((item) => ({
      id: item.id,
      amountPence: Number(item.amount_pence),
      repaymentDate: item.repayment_date,
      description: item.description,
      createdAt: item.created_at,
    })),
    total: count ?? 0,
    ...parsed.data,
  });
});

debtsRouter.get("/:debtId", async (c) => {
  const debtId = idSchema.safeParse(c.req.param("debtId"));
  if (!debtId.success) return fail(c, 400, "INVALID_ID", "Invalid debt ID.");
  const parsed = pageSchema.safeParse({
    limit: c.req.query("limit"),
    offset: c.req.query("offset"),
  });
  if (!parsed.success)
    return fail(c, 400, "INVALID_PAGE", "Invalid repayment page.");
  const loaded = await loadDebt(c, debtId.data);
  if (loaded.response || !loaded.data)
    return loaded.response ?? fail(c, 404, "NOT_FOUND", "Debt not found.");
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const [{ data: repayments, error: repaymentError, count }, totals] =
    await Promise.all([
      supabase
        .from("debt_repayments")
        .select("id, amount_pence, repayment_date, description, created_at", {
          count: "exact",
        })
        .eq("debt_id", debtId.data)
        .order("repayment_date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id")
        .range(parsed.data.offset, parsed.data.offset + parsed.data.limit - 1),
      loadRepaymentTotals(supabase, [debtId.data]),
    ]);
  if (repaymentError) {
    logDbError("debt_repayments", repaymentError);
    return fail(c, 500, "DB_ERROR", "Could not load repayment history.");
  }
  if (!totals) return fail(c, 500, "DB_ERROR", "Could not load debt progress.");
  const list = (repayments ?? []) as RepaymentRow[];
  return ok(c, {
    ...presentDebt(loaded.data, totals.get(debtId.data) ?? 0n),
    repayments: list.map((item) => ({
      id: item.id,
      amountPence: Number(item.amount_pence),
      repaymentDate: item.repayment_date,
      description: item.description,
      createdAt: item.created_at,
    })),
    repaymentCount: count ?? 0,
    repaymentLimit: parsed.data.limit,
    repaymentOffset: parsed.data.offset,
  });
});

debtsRouter.patch("/:debtId", async (c) => {
  const debtId = idSchema.safeParse(c.req.param("debtId"));
  const parsed = updateDebtSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!debtId.success) return fail(c, 400, "INVALID_ID", "Invalid debt ID.");
  if (!parsed.success)
    return fail(
      c,
      400,
      "INVALID_DEBT",
      "Provide valid debt details to update.",
    );
  const patch: Record<string, string | number | null> = {
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.name !== undefined) patch.name = parsed.data.name;
  if (parsed.data.originalAmountPence !== undefined)
    patch.original_amount_pence = parsed.data.originalAmountPence;
  if (parsed.data.dueDate !== undefined) patch.due_date = parsed.data.dueDate;
  if (parsed.data.notes !== undefined)
    patch.notes = parsed.data.notes?.trim() || null;
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error } = await supabase
    .from("debts")
    .update(patch)
    .eq("id", debtId.data)
    .select(
      "id, name, original_amount_pence, due_date, notes, created_at, updated_at",
    )
    .maybeSingle();
  if (error) {
    logDbError("debts", error);
    if (error.code === "PZ003")
      return fail(
        c,
        409,
        "DEBT_AMOUNT_BELOW_REPAYMENTS",
        "Debt amount cannot be less than recorded repayments.",
      );
    return fail(c, 500, "DB_ERROR", "Could not update debt.");
  }
  if (!data) return fail(c, 404, "NOT_FOUND", "Debt not found.");
  const totals = await loadRepaymentTotals(supabase, [debtId.data]);
  if (!totals) return fail(c, 500, "DB_ERROR", "Could not load debt progress.");
  return ok(c, presentDebt(data as DebtRow, totals.get(debtId.data) ?? 0n));
});

debtsRouter.delete("/:debtId", async (c) => {
  const debtId = idSchema.safeParse(c.req.param("debtId"));
  if (!debtId.success) return fail(c, 400, "INVALID_ID", "Invalid debt ID.");
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error } = await supabase
    .from("debts")
    .delete()
    .eq("id", debtId.data)
    .select("id")
    .maybeSingle();
  if (error) {
    logDbError("debts", error);
    return fail(c, 500, "DB_ERROR", "Could not delete debt.");
  }
  if (!data) return fail(c, 404, "NOT_FOUND", "Debt not found.");
  return ok(c, { deletedId: data.id });
});

debtsRouter.post("/:debtId/repayments", async (c) => {
  const debtId = idSchema.safeParse(c.req.param("debtId"));
  const parsed = repaymentSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!debtId.success) return fail(c, 400, "INVALID_ID", "Invalid debt ID.");
  if (!parsed.success)
    return fail(
      c,
      400,
      "INVALID_REPAYMENT",
      "Provide a positive amount and valid repayment date.",
    );
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error } = await supabase
    .from("debt_repayments")
    .insert({
      debt_id: debtId.data,
      user_id: c.get("authUser").id,
      amount_pence: parsed.data.amountPence,
      repayment_date: parsed.data.repaymentDate,
      description: parsed.data.description?.trim() || null,
    })
    .select("id, amount_pence, repayment_date, description, created_at")
    .maybeSingle();
  if (error) {
    logDbError("debt_repayments", error);
    if (error.code === "23503" || error.code === "42501")
      return fail(c, 404, "NOT_FOUND", "Debt not found.");
    if (error.code === "PZ003")
      return fail(
        c,
        409,
        "REPAYMENT_EXCEEDS_BALANCE",
        "Repayment exceeds the outstanding balance.",
      );
    return fail(c, 500, "DB_ERROR", "Could not record repayment.");
  }
  if (!data) return fail(c, 404, "NOT_FOUND", "Debt not found.");
  return ok(
    c,
    {
      id: data.id,
      amountPence: Number(data.amount_pence),
      repaymentDate: data.repayment_date,
      description: data.description,
      createdAt: data.created_at,
    },
    201,
  );
});

debtsRouter.delete("/:debtId/repayments/:repaymentId", async (c) => {
  const debtId = idSchema.safeParse(c.req.param("debtId"));
  const repaymentId = idSchema.safeParse(c.req.param("repaymentId"));
  if (!debtId.success || !repaymentId.success)
    return fail(c, 400, "INVALID_ID", "Invalid debt or repayment ID.");
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error } = await supabase
    .from("debt_repayments")
    .delete()
    .eq("debt_id", debtId.data)
    .eq("id", repaymentId.data)
    .select("id")
    .maybeSingle();
  if (error) {
    logDbError("debt_repayments", error);
    return fail(c, 500, "DB_ERROR", "Could not remove repayment.");
  }
  if (!data) return fail(c, 404, "NOT_FOUND", "Repayment not found.");
  return ok(c, { deletedId: data.id });
});
