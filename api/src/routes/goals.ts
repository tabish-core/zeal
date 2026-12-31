import { Hono } from "hono";
import { z } from "zod";

import {
  presentGoal,
  type ContributionRow,
  type GoalRow,
} from "../lib/goalPresenter.js";
import { readFinancialRows } from "../lib/readFinancialRows.js";
import { fail, ok } from "../lib/response.js";
import { logDbError } from "../lib/dbLog.js";
import { getUserSupabase } from "../lib/supabase.js";
import { isValidCalendarDate } from "../lib/date.js";
import { requireAuth, type AuthEnv } from "../middleware/auth.js";

const goalIdSchema = z.string().uuid();
const goalFields = {
  name: z.string().trim().min(1).max(80),
  targetAmountPence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  targetDate: z
    .string()
    .refine(
      isValidCalendarDate,
      "Target date must be a valid YYYY-MM-DD date.",
    ),
};
const createGoalSchema = z.object(goalFields);
const updateGoalSchema = z
  .object(goalFields)
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    "Provide at least one goal field to update.",
  );
const contributionSchema = z.object({
  amountPence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

export const goalsRouter = new Hono<AuthEnv>();
goalsRouter.use("*", requireAuth);

goalsRouter.get("/", async (c) => {
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data: goals, error } = await readFinancialRows((from, to) =>
    supabase
      .from("goals")
      .select(
        "id, name, target_amount_pence, target_date, created_at, updated_at",
      )
      .order("target_date")
      .order("id")
      .range(from, to),
  );
  if (error) {
    logDbError("goals", error);
    return fail(c, 500, "DB_ERROR", "Could not load goals.");
  }

  const rows = (goals ?? []) as GoalRow[];
  if (rows.length === 0) return ok(c, []);
  const { data: contributions, error: contributionsError } =
    await readFinancialRows((from, to) =>
      supabase
        .from("goal_contributions")
        .select("id, goal_id, amount_pence, created_at")
        .order("id")
        .range(from, to),
    );
  if (contributionsError) {
    logDbError("goal_contributions", contributionsError);
    return fail(c, 500, "DB_ERROR", "Could not load goal progress.");
  }

  const byGoal = new Map<string, ContributionRow[]>();
  for (const contribution of contributions ?? []) {
    const list = byGoal.get(contribution.goal_id) ?? [];
    list.push(contribution);
    byGoal.set(contribution.goal_id, list);
  }
  return ok(
    c,
    rows.map((goal) => presentGoal(goal, byGoal.get(goal.id) ?? [])),
  );
});

goalsRouter.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createGoalSchema.safeParse(body);
  if (!parsed.success)
    return fail(
      c,
      400,
      "INVALID_GOAL",
      "Provide a name, positive target amount and valid target date.",
    );
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error } = await supabase
    .from("goals")
    .insert({
      user_id: c.get("authUser").id,
      name: parsed.data.name,
      target_amount_pence: parsed.data.targetAmountPence,
      target_date: parsed.data.targetDate,
    })
    .select(
      "id, name, target_amount_pence, target_date, created_at, updated_at",
    )
    .maybeSingle();
  if (error) {
    logDbError("goals", error);
    return fail(c, 500, "DB_ERROR", "Could not create goal.");
  }
  if (!data) return fail(c, 500, "DB_ERROR", "Could not create goal.");
  return ok(c, presentGoal(data as GoalRow, []), 201);
});

goalsRouter.get("/:goalId", async (c) => {
  const goalId = goalIdSchema.safeParse(c.req.param("goalId"));
  if (!goalId.success) return fail(c, 400, "INVALID_ID", "Invalid goal ID.");
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const [goalResult, contributionResult] = await Promise.all([
    supabase
      .from("goals")
      .select(
        "id, name, target_amount_pence, target_date, created_at, updated_at",
      )
      .eq("id", goalId.data)
      .maybeSingle(),
    readFinancialRows((from, to) =>
      supabase
        .from("goal_contributions")
        .select("id, amount_pence, created_at")
        .eq("goal_id", goalId.data)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  ]);
  if (goalResult.error) {
    logDbError("goals", goalResult.error);
    return fail(c, 500, "DB_ERROR", "Could not load goal.");
  }
  if (contributionResult.error) {
    logDbError("goal_contributions", contributionResult.error);
    return fail(c, 500, "DB_ERROR", "Could not load goal contributions.");
  }
  if (!goalResult.data) return fail(c, 404, "NOT_FOUND", "Goal not found.");
  const contributions = (contributionResult.data ?? []) as ContributionRow[];
  return ok(c, {
    ...presentGoal(goalResult.data as GoalRow, contributions),
    contributions: contributions.map((item) => ({
      id: item.id,
      amountPence: Number(item.amount_pence),
      createdAt: item.created_at,
    })),
  });
});

goalsRouter.patch("/:goalId", async (c) => {
  const goalId = goalIdSchema.safeParse(c.req.param("goalId"));
  if (!goalId.success) return fail(c, 400, "INVALID_ID", "Invalid goal ID.");
  const body = await c.req.json().catch(() => null);
  const parsed = updateGoalSchema.safeParse(body);
  if (!parsed.success)
    return fail(
      c,
      400,
      "INVALID_GOAL",
      "Provide valid goal details to update.",
    );
  const patch: Record<string, string | number> = {
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.name !== undefined) patch.name = parsed.data.name;
  if (parsed.data.targetAmountPence !== undefined)
    patch.target_amount_pence = parsed.data.targetAmountPence;
  if (parsed.data.targetDate !== undefined)
    patch.target_date = parsed.data.targetDate;

  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error } = await supabase
    .from("goals")
    .update(patch)
    .eq("id", goalId.data)
    .select(
      "id, name, target_amount_pence, target_date, created_at, updated_at",
    )
    .maybeSingle();
  if (error) {
    logDbError("goals", error);
    return fail(c, 500, "DB_ERROR", "Could not update goal.");
  }
  if (!data) return fail(c, 404, "NOT_FOUND", "Goal not found.");
  const { data: contributions, error: contributionError } =
    await readFinancialRows((from, to) =>
      supabase
        .from("goal_contributions")
        .select("id, amount_pence, created_at")
        .eq("goal_id", goalId.data)
        .order("id")
        .range(from, to),
    );
  if (contributionError) {
    logDbError("goal_contributions", contributionError);
    return fail(c, 500, "DB_ERROR", "Could not load goal progress.");
  }
  return ok(
    c,
    presentGoal(data as GoalRow, (contributions ?? []) as ContributionRow[]),
  );
});

goalsRouter.delete("/:goalId", async (c) => {
  const goalId = goalIdSchema.safeParse(c.req.param("goalId"));
  if (!goalId.success) return fail(c, 400, "INVALID_ID", "Invalid goal ID.");
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error } = await supabase
    .from("goals")
    .delete()
    .eq("id", goalId.data)
    .select("id")
    .maybeSingle();
  if (error) {
    logDbError("goals", error);
    return fail(c, 500, "DB_ERROR", "Could not delete goal.");
  }
  if (!data) return fail(c, 404, "NOT_FOUND", "Goal not found.");
  return ok(c, { deletedId: data.id });
});

goalsRouter.post("/:goalId/contributions", async (c) => {
  const goalId = goalIdSchema.safeParse(c.req.param("goalId"));
  if (!goalId.success) return fail(c, 400, "INVALID_ID", "Invalid goal ID.");
  const body = await c.req.json().catch(() => null);
  const parsed = contributionSchema.safeParse(body);
  if (!parsed.success)
    return fail(
      c,
      400,
      "INVALID_CONTRIBUTION",
      "Contribution must be a positive safe integer amount in pence.",
    );
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error } = await supabase
    .from("goal_contributions")
    .insert({
      goal_id: goalId.data,
      user_id: c.get("authUser").id,
      amount_pence: parsed.data.amountPence,
    })
    .select("id, amount_pence, created_at")
    .maybeSingle();
  if (error) {
    logDbError("goal_contributions", error);
    if (error.code === "23503" || error.code === "42501")
      return fail(c, 404, "NOT_FOUND", "Goal not found.");
    if (error.code === "PZ001")
      return fail(
        c,
        400,
        "AMOUNT_TOO_LARGE",
        "Total savings exceed the supported amount.",
      );
    return fail(c, 500, "DB_ERROR", "Could not record contribution.");
  }
  if (!data) return fail(c, 404, "NOT_FOUND", "Goal not found.");
  return ok(
    c,
    {
      id: data.id,
      amountPence: Number(data.amount_pence),
      createdAt: data.created_at,
    },
    201,
  );
});

goalsRouter.delete("/:goalId/contributions/:contributionId", async (c) => {
  const goalId = goalIdSchema.safeParse(c.req.param("goalId"));
  const contributionId = goalIdSchema.safeParse(c.req.param("contributionId"));
  if (!goalId.success || !contributionId.success)
    return fail(c, 400, "INVALID_ID", "Invalid goal or contribution ID.");
  const supabase = getUserSupabase(c.get("authUser").accessToken);
  const { data, error } = await supabase
    .from("goal_contributions")
    .delete()
    .eq("goal_id", goalId.data)
    .eq("id", contributionId.data)
    .select("id")
    .maybeSingle();
  if (error) {
    logDbError("goal_contributions", error);
    return fail(c, 500, "DB_ERROR", "Could not remove contribution.");
  }
  if (!data) return fail(c, 404, "NOT_FOUND", "Contribution not found.");
  return ok(c, { deletedId: data.id });
});
