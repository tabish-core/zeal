-- ZEAL Initial Schema (Supabase PostgreSQL)
-- All monetary values are stored as integer BIGINT pence (GBP).
-- Row Level Security (RLS) is mandatory on every table.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  currency CHAR(3) NOT NULL DEFAULT 'GBP' CHECK (currency = 'GBP'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Households (for shared budgets)
CREATE TABLE public.households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Household members
CREATE TABLE public.household_members (
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (household_id, user_id)
);

CREATE INDEX idx_household_members_user_id ON public.household_members(user_id);

-- 4. Budgets (either private to a user OR shared within a household)
CREATE TABLE public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  household_id UUID REFERENCES public.households(id) ON DELETE CASCADE,
  month CHAR(7) NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  currency CHAR(3) NOT NULL DEFAULT 'GBP' CHECK (currency = 'GBP'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_budget_single_scope CHECK (num_nonnulls(owner_user_id, household_id) = 1)
);

CREATE UNIQUE INDEX uq_budgets_private_month
  ON public.budgets(owner_user_id, month)
  WHERE owner_user_id IS NOT NULL;

CREATE UNIQUE INDEX uq_budgets_household_month
  ON public.budgets(household_id, month)
  WHERE household_id IS NOT NULL;

-- 5. Income entries
CREATE TABLE public.budget_income_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_id UUID NOT NULL REFERENCES public.budgets(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (char_length(trim(label)) > 0),
  type TEXT NOT NULL CHECK (type IN ('salary', 'one_off')),
  amount_pence BIGINT NOT NULL CHECK (amount_pence > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_budget_income_entries_budget_id ON public.budget_income_entries(budget_id);

-- 6. Budget buckets (Needs, Wants, Savings, Debt)
CREATE TABLE public.budget_buckets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_id UUID NOT NULL REFERENCES public.budgets(id) ON DELETE CASCADE,
  bucket TEXT NOT NULL CHECK (bucket IN ('needs', 'wants', 'savings', 'debt')),
  percentage SMALLINT NOT NULL CHECK (percentage >= 0 AND percentage <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (budget_id, bucket)
);

CREATE INDEX idx_budget_buckets_budget_id ON public.budget_buckets(budget_id);

-- 7. Sub-pots within buckets
CREATE TABLE public.budget_sub_pots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id UUID NOT NULL REFERENCES public.budget_buckets(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  planned_amount_pence BIGINT NOT NULL DEFAULT 0 CHECK (planned_amount_pence >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_budget_sub_pots_bucket_id ON public.budget_sub_pots(bucket_id);

-- Helper: check if current authenticated user can access a budget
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
          AND EXISTS (
            SELECT 1
            FROM public.household_members hm
            WHERE hm.household_id = b.household_id
              AND hm.user_id = auth.uid()
          )
        )
      )
  );
$$;

-- Enable Row Level Security on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_income_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_sub_pots ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Households policies
CREATE POLICY households_select_member ON public.households
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.household_members hm
      WHERE hm.household_id = households.id AND hm.user_id = auth.uid()
    )
  );

CREATE POLICY households_insert_creator ON public.households
  FOR INSERT WITH CHECK (created_by = auth.uid());

CREATE POLICY households_update_owner ON public.households
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.household_members hm
      WHERE hm.household_id = households.id
        AND hm.user_id = auth.uid()
        AND hm.role = 'owner'
    )
  );

-- Household members policies
CREATE POLICY household_members_select_same_household ON public.household_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.household_members hm
      WHERE hm.household_id = household_members.household_id
        AND hm.user_id = auth.uid()
    )
  );

-- Budgets policies
CREATE POLICY budgets_select_scoped ON public.budgets
  FOR SELECT USING (public.can_access_budget(id));

CREATE POLICY budgets_insert_scoped ON public.budgets
  FOR INSERT WITH CHECK (
    owner_user_id = auth.uid()
    OR (
      household_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.household_members hm
        WHERE hm.household_id = budgets.household_id
          AND hm.user_id = auth.uid()
      )
    )
  );

CREATE POLICY budgets_update_scoped ON public.budgets
  FOR UPDATE USING (public.can_access_budget(id))
  WITH CHECK (public.can_access_budget(id));

CREATE POLICY budgets_delete_scoped ON public.budgets
  FOR DELETE USING (public.can_access_budget(id));

-- Income entries policies
CREATE POLICY income_entries_all_scoped ON public.budget_income_entries
  FOR ALL USING (public.can_access_budget(budget_id))
  WITH CHECK (public.can_access_budget(budget_id));

-- Budget buckets policies
CREATE POLICY budget_buckets_all_scoped ON public.budget_buckets
  FOR ALL USING (public.can_access_budget(budget_id))
  WITH CHECK (public.can_access_budget(budget_id));

-- Sub-pots policies
CREATE POLICY budget_sub_pots_all_scoped ON public.budget_sub_pots
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.budget_buckets bb
      WHERE bb.id = budget_sub_pots.bucket_id
        AND public.can_access_budget(bb.budget_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.budget_buckets bb
      WHERE bb.id = budget_sub_pots.bucket_id
        AND public.can_access_budget(bb.budget_id)
    )
  );

