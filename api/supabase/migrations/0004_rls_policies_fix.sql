-- ZEAL RLS restoration and policy rewrite (lock-safe, sectioned).
--
-- Root cause being fixed:
--   * `household_members_select_same_household` queried `household_members`
--     from inside its own policy, producing SQLSTATE 42P17 ("infinite
--     recursion detected in policy"). Because `households`,
--     `transactions` and `public.can_access_budget` all subquery
--     `household_members`, that recursion broke every authenticated SELECT
--     against budgets and transactions with a PostgREST 500.
--
-- Applying this file:
--   * The Supabase SQL editor runs the whole pasted script in one
--     transaction, which acquires exclusive locks on several tables at once
--     and can deadlock against concurrent sessions. Run ONE SECTION PER
--     editor submission, in order. Every statement is idempotent
--     (CREATE OR REPLACE / DROP IF EXISTS), so any section can be rerun
--     safely after a lock timeout.
--   * If a section reports "lock timeout", just resubmit that section.
--   * `SET lock_timeout` makes contention fail fast (query cancelled)
--     instead of producing AB/BA deadlocks.
--
-- Design:
--   * Policies never reference RLS-protected tables directly. They call
--     SECURITY DEFINER helpers owned by the table owner, which bypasses row
--     policies inside the helper body and removes the recursion class.
--   * RLS is explicitly (re-)enabled on every user-facing table.
--   * Grants for the `authenticated` PostgREST role are restored.
--   * Own-record access for users; household read access for members;
--     writes stay owner-scoped in Phase 1.

-- ===========================================================================
-- SECTION 1: helper functions (no table exclusive locks beyond function rows)
-- ===========================================================================

SET lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.is_household_member(target_household_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.household_members hm
    WHERE hm.household_id = target_household_id
      AND hm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_household_owner(target_household_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.households h
    WHERE h.id = target_household_id
      AND h.created_by = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_budget(target_budget_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.budgets b
    WHERE b.id = target_budget_id
      AND (
        b.owner_user_id = auth.uid()
        OR (
          b.household_id IS NOT NULL
          AND public.is_household_member(b.household_id)
        )
      )
  );
$$;

-- ===========================================================================
-- SECTION 2: household_members (single-table exclusive lock)
-- ===========================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.household_members TO authenticated;

ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS household_members_select_same_household ON public.household_members;
DROP POLICY IF EXISTS household_members_insert_owner ON public.household_members;
DROP POLICY IF EXISTS household_members_update_owner ON public.household_members;
DROP POLICY IF EXISTS household_members_delete_owner ON public.household_members;

CREATE POLICY household_members_select_same_household ON public.household_members
  FOR SELECT USING (public.is_household_member(household_members.household_id));

CREATE POLICY household_members_insert_owner ON public.household_members
  FOR INSERT WITH CHECK (public.is_household_owner(household_members.household_id));

CREATE POLICY household_members_update_owner ON public.household_members
  FOR UPDATE USING (public.is_household_owner(household_members.household_id))
  WITH CHECK (public.is_household_owner(household_members.household_id));

CREATE POLICY household_members_delete_owner ON public.household_members
  FOR DELETE USING (public.is_household_owner(household_members.household_id));

-- ===========================================================================
-- SECTION 3: households (single-table exclusive lock)
-- ===========================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.households TO authenticated;

ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS households_select_member ON public.households;
DROP POLICY IF EXISTS households_insert_creator ON public.households;
DROP POLICY IF EXISTS households_update_owner ON public.households;
DROP POLICY IF EXISTS households_delete_creator ON public.households;

CREATE POLICY households_select_member ON public.households
  FOR SELECT USING (public.is_household_member(households.id));

CREATE POLICY households_insert_creator ON public.households
  FOR INSERT WITH CHECK (created_by = auth.uid());

CREATE POLICY households_update_owner ON public.households
  FOR UPDATE USING (public.is_household_owner(households.id))
  WITH CHECK (public.is_household_owner(households.id));

CREATE POLICY households_delete_creator ON public.households
  FOR DELETE USING (public.is_household_owner(households.id));

-- ===========================================================================
-- SECTION 4: profiles (single-table exclusive lock)
-- ===========================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;

CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ===========================================================================
-- SECTION 5: budgets (single-table exclusive lock)
-- ===========================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.budgets TO authenticated;

ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS budgets_select_scoped ON public.budgets;
DROP POLICY IF EXISTS budgets_insert_scoped ON public.budgets;
DROP POLICY IF EXISTS budgets_update_scoped ON public.budgets;
DROP POLICY IF EXISTS budgets_delete_scoped ON public.budgets;

CREATE POLICY budgets_select_scoped ON public.budgets
  FOR SELECT USING (public.can_access_budget(budgets.id));

CREATE POLICY budgets_insert_scoped ON public.budgets
  FOR INSERT WITH CHECK (
    owner_user_id = auth.uid()
    OR (
      household_id IS NOT NULL
      AND public.is_household_member(budgets.household_id)
    )
  );

CREATE POLICY budgets_update_scoped ON public.budgets
  FOR UPDATE USING (public.can_access_budget(budgets.id))
  WITH CHECK (public.can_access_budget(budgets.id));

CREATE POLICY budgets_delete_scoped ON public.budgets
  FOR DELETE USING (public.can_access_budget(budgets.id));

-- ===========================================================================
-- SECTION 6: budget_income_entries (single-table exclusive lock)
-- ===========================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.budget_income_entries TO authenticated;

ALTER TABLE public.budget_income_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS income_entries_all_scoped ON public.budget_income_entries;

CREATE POLICY income_entries_all_scoped ON public.budget_income_entries
  FOR ALL USING (public.can_access_budget(budget_income_entries.budget_id))
  WITH CHECK (public.can_access_budget(budget_income_entries.budget_id));

-- ===========================================================================
-- SECTION 7: budget_buckets (single-table exclusive lock)
-- ===========================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.budget_buckets TO authenticated;

ALTER TABLE public.budget_buckets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS budget_buckets_all_scoped ON public.budget_buckets;

CREATE POLICY budget_buckets_all_scoped ON public.budget_buckets
  FOR ALL USING (public.can_access_budget(budget_buckets.budget_id))
  WITH CHECK (public.can_access_budget(budget_buckets.budget_id));

-- ===========================================================================
-- SECTION 8: budget_sub_pots (single-table exclusive lock)
-- ===========================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.budget_sub_pots TO authenticated;

ALTER TABLE public.budget_sub_pots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS budget_sub_pots_all_scoped ON public.budget_sub_pots;

CREATE POLICY budget_sub_pots_all_scoped ON public.budget_sub_pots
  FOR ALL USING (
    public.can_access_budget(
      (SELECT bb.budget_id FROM public.budget_buckets bb
        WHERE bb.id = budget_sub_pots.bucket_id)
    )
  )
  WITH CHECK (
    public.can_access_budget(
      (SELECT bb.budget_id FROM public.budget_buckets bb
        WHERE bb.id = budget_sub_pots.bucket_id)
    )
  );

-- ===========================================================================
-- SECTION 9: transactions (single-table exclusive lock)
-- ===========================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.transactions TO authenticated;

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transactions_select_scoped ON public.transactions;
DROP POLICY IF EXISTS transactions_insert_own ON public.transactions;
DROP POLICY IF EXISTS transactions_update_own ON public.transactions;
DROP POLICY IF EXISTS transactions_delete_own ON public.transactions;

CREATE POLICY transactions_select_scoped ON public.transactions
  FOR SELECT USING (
    owner_user_id = auth.uid()
    OR (
      household_id IS NOT NULL
      AND public.is_household_member(transactions.household_id)
    )
  );

CREATE POLICY transactions_insert_own ON public.transactions
  FOR INSERT WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY transactions_update_own ON public.transactions
  FOR UPDATE USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY transactions_delete_own ON public.transactions
  FOR DELETE USING (owner_user_id = auth.uid());

RESET lock_timeout;

-- ===========================================================================
-- SECTION 10: verification (read-only; run any time)
-- ===========================================================================

-- RLS enabled everywhere it must be:
--   SELECT c.relname, c.relrowsecurity
--   FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
--   WHERE n.nspname = 'public'
--     AND c.relname IN ('profiles','households','household_members','budgets',
--                       'budget_income_entries','budget_buckets',
--                       'budget_sub_pots','transactions');
--
-- Recursion-free policies present:
--   SELECT tablename, policyname
--   FROM pg_policies
--   WHERE schemaname = 'public'
--   ORDER BY tablename, policyname;
--
-- Helper functions present:
--   SELECT proname FROM pg_proc
--   WHERE pronamespace = 'public'::regnamespace
--     AND proname IN ('is_household_member','is_household_owner','can_access_budget');
