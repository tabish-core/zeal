-- Run against a disposable PostgreSQL database after applying migration 0011.
BEGIN;

INSERT INTO auth.users (id, email) VALUES
  ('10000000-0000-4000-8000-000000000001', 'phase2-a@example.test'),
  ('10000000-0000-4000-8000-000000000002', 'phase2-b@example.test');
INSERT INTO public.households (id, name, created_by) VALUES
  ('20000000-0000-4000-8000-000000000001', 'Shared', '10000000-0000-4000-8000-000000000001');
INSERT INTO public.household_members (household_id, user_id, role) VALUES
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'owner'),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'member');
INSERT INTO public.budgets (id, household_id, month) VALUES
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '2026-01');
INSERT INTO public.budget_buckets (id, budget_id, bucket, percentage) VALUES
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'needs', 50),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'wants', 20);
INSERT INTO public.budget_sub_pots (id, bucket_id, name) VALUES
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Linked'),
  ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 'Unused');

SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000002';

INSERT INTO public.transactions
  (owner_user_id, description, amount_pence, transaction_date, month, bucket, sub_pot_id)
VALUES
  (auth.uid(), 'Private refund', -1, '2026-01-31', '2026-02', 'needs', '50000000-0000-4000-8000-000000000001');

DO $$
BEGIN
  UPDATE public.transactions SET description = 'Edited refund';
  IF NOT EXISTS (
    SELECT 1 FROM public.transactions
    WHERE month = '2026-01' AND sub_pot_id = '50000000-0000-4000-8000-000000000001'
      AND amount_pence = -1 AND description = 'Edited refund'
  ) THEN
    RAISE EXCEPTION 'The month must follow the date and an unrelated edit must preserve the link';
  END IF;
  BEGIN
    UPDATE public.transactions SET transaction_date = '2026-02-01';
    RAISE EXCEPTION 'An incompatible sub-pot link survived a date change';
  EXCEPTION WHEN SQLSTATE 'PZ004' THEN NULL;
  END;
  BEGIN
    UPDATE public.transactions SET amount_pence = -9007199254740992;
    RAISE EXCEPTION 'An unsafe transaction amount was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$$;

SET LOCAL "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000001';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.transactions) THEN
    RAISE EXCEPTION 'The refund should remain private';
  END IF;
  BEGIN
    UPDATE public.budget_sub_pots SET bucket_id = '40000000-0000-4000-8000-000000000002'
    WHERE name = 'Linked';
    RAISE EXCEPTION 'The move must respect even a private transaction reference';
  EXCEPTION WHEN SQLSTATE 'PZ002' THEN NULL;
  END;
  UPDATE public.budget_sub_pots SET bucket_id = '40000000-0000-4000-8000-000000000002'
  WHERE name = 'Unused';
  IF NOT FOUND THEN RAISE EXCEPTION 'Unused sub-pots should be movable'; END IF;

  UPDATE public.budget_sub_pots SET planned_amount_pence = 9007199254740991 WHERE name = 'Unused';
  BEGIN
    INSERT INTO public.budget_sub_pots (bucket_id, name, planned_amount_pence)
    VALUES ('40000000-0000-4000-8000-000000000002', 'Overflow', 1);
    RAISE EXCEPTION 'An unsafe sub-pot total was accepted';
  EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
  END;

  INSERT INTO public.budget_income_entries (budget_id, type, label, amount_pence)
  VALUES ('30000000-0000-4000-8000-000000000001', 'salary', 'Maximum', 9007199254740991);
  BEGIN
    INSERT INTO public.budget_income_entries (budget_id, type, label, amount_pence)
    VALUES ('30000000-0000-4000-8000-000000000001', 'one_off', 'Overflow', 1);
    RAISE EXCEPTION 'An unsafe income total was accepted';
  EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
  END;
END;
$$;

DO $$
DECLARE
  debt_id_value uuid;
  goal_id_value uuid;
BEGIN
  INSERT INTO public.debts (user_id, name, original_amount_pence)
  VALUES (auth.uid(), 'Debt', 10) RETURNING id INTO debt_id_value;
  INSERT INTO public.debt_repayments (debt_id, user_id, amount_pence, repayment_date)
  VALUES (debt_id_value, auth.uid(), 7, '2026-01-01');
  BEGIN
    INSERT INTO public.debt_repayments (debt_id, user_id, amount_pence, repayment_date)
    VALUES (debt_id_value, auth.uid(), 4, '2026-01-02');
    RAISE EXCEPTION 'An overpayment was accepted';
  EXCEPTION WHEN SQLSTATE 'PZ003' THEN NULL;
  END;
  INSERT INTO public.debt_repayments (debt_id, user_id, amount_pence, repayment_date)
  VALUES (debt_id_value, auth.uid(), 3, '2026-01-02');
  IF (SELECT sum(amount_pence) FROM public.debt_repayments WHERE debt_id = debt_id_value) <> 10 THEN
    RAISE EXCEPTION 'The exact final repayment must settle the outstanding balance';
  END IF;
  BEGIN
    UPDATE public.debts SET original_amount_pence = 9 WHERE id = debt_id_value;
    RAISE EXCEPTION 'A reduction below repayments was accepted';
  EXCEPTION WHEN SQLSTATE 'PZ003' THEN NULL;
  END;
  INSERT INTO public.goals (user_id, name, target_amount_pence, target_date)
  VALUES (auth.uid(), 'Goal', 1, '2026-01-31') RETURNING id INTO goal_id_value;
  INSERT INTO public.goal_contributions (goal_id, user_id, amount_pence)
  VALUES (goal_id_value, auth.uid(), 9007199254740991);
  BEGIN
    INSERT INTO public.goal_contributions (goal_id, user_id, amount_pence)
    VALUES (goal_id_value, auth.uid(), 1);
    RAISE EXCEPTION 'An unsafe savings total was accepted';
  EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
  END;
END;
$$;

ROLLBACK;
