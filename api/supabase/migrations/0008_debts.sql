-- Personal debts and repayment history. RLS limits both tables to their owner.
CREATE TABLE public.debts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  original_amount_pence BIGINT NOT NULL
    CHECK (original_amount_pence BETWEEN 1 AND 9007199254740991),
  due_date DATE,
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, user_id)
);

CREATE INDEX idx_debts_user_created ON public.debts(user_id, created_at DESC);

CREATE TABLE public.debt_repayments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  debt_id UUID NOT NULL,
  user_id UUID NOT NULL,
  amount_pence BIGINT NOT NULL CHECK (amount_pence BETWEEN 1 AND 9007199254740991),
  repayment_date DATE NOT NULL,
  description TEXT CHECK (description IS NULL OR char_length(description) <= 160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT debt_repayments_debt_user_fk
    FOREIGN KEY (debt_id, user_id)
    REFERENCES public.debts(id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX idx_debt_repayments_debt_date
  ON public.debt_repayments(debt_id, repayment_date DESC, created_at DESC);

ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_repayments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.debts TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.debt_repayments TO authenticated;

CREATE POLICY debts_select_own ON public.debts
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY debts_insert_own ON public.debts
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY debts_update_own ON public.debts
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY debts_delete_own ON public.debts
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY debt_repayments_select_own ON public.debt_repayments
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY debt_repayments_insert_own ON public.debt_repayments
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.debts d
      WHERE d.id = debt_repayments.debt_id
        AND d.user_id = auth.uid()
    )
  );
CREATE POLICY debt_repayments_delete_own ON public.debt_repayments
  FOR DELETE USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.debts d
      WHERE d.id = debt_repayments.debt_id
        AND d.user_id = auth.uid()
    )
  );
