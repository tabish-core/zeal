-- ZEAL Transactions Schema & Profile Insert Policy
-- Monetary values are stored as signed integer BIGINT pence:
-- positive = spending, negative = refund (reduces spending totals).

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  household_id UUID REFERENCES public.households(id) ON DELETE CASCADE,
  description TEXT NOT NULL CHECK (char_length(trim(description)) > 0),
  amount_pence BIGINT NOT NULL,
  transaction_date DATE NOT NULL,
  month CHAR(7) NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  bucket TEXT CHECK (bucket IS NULL OR bucket IN ('needs', 'wants', 'savings', 'debt')),
  sub_pot_id UUID REFERENCES public.budget_sub_pots(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transactions_owner_month_date
  ON public.transactions(owner_user_id, month, transaction_date DESC);

CREATE INDEX idx_transactions_owner_bucket
  ON public.transactions(owner_user_id, bucket);

CREATE INDEX idx_transactions_sub_pot_id
  ON public.transactions(sub_pot_id)
  WHERE sub_pot_id IS NOT NULL;

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY transactions_select_scoped ON public.transactions
  FOR SELECT USING (
    owner_user_id = auth.uid()
    OR (
      household_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.household_members hm
        WHERE hm.household_id = transactions.household_id
          AND hm.user_id = auth.uid()
      )
    )
  );

CREATE POLICY transactions_insert_own ON public.transactions
  FOR INSERT WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY transactions_update_own ON public.transactions
  FOR UPDATE USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY transactions_delete_own ON public.transactions
  FOR DELETE USING (owner_user_id = auth.uid());

