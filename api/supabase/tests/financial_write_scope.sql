-- Run only against a disposable database with migrations through 0010 applied.
BEGIN;

INSERT INTO auth.users (id, email) VALUES
  ('10000000-0000-4000-8000-000000000001', 'phase1b-a@example.test'),
  ('10000000-0000-4000-8000-000000000002', 'phase1b-b@example.test');

INSERT INTO public.households (id, name, created_by) VALUES
  ('20000000-0000-4000-8000-000000000001', 'First household', '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', 'Second household', '10000000-0000-4000-8000-000000000002');

INSERT INTO public.household_members (household_id, user_id, role) VALUES
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'owner'),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'member'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'owner');

INSERT INTO public.budgets (id, owner_user_id, household_id, month) VALUES
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', NULL, '2025-06'),
  ('30000000-0000-4000-8000-000000000002', NULL, '20000000-0000-4000-8000-000000000001', '2025-06'),
  ('30000000-0000-4000-8000-000000000003', NULL, '20000000-0000-4000-8000-000000000002', '2025-06');

INSERT INTO public.budget_buckets (id, budget_id, bucket, percentage) VALUES
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'needs', 50),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'needs', 50),
  ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', 'needs', 50);

INSERT INTO public.budget_sub_pots (id, bucket_id, name) VALUES
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Private pot'),
  ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', 'First shared pot'),
  ('50000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000003', 'Second shared pot');

SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000001';

INSERT INTO public.transactions
  (owner_user_id, household_id, description, amount_pence, transaction_date, month, bucket, sub_pot_id)
VALUES
  (auth.uid(), NULL, 'Personal', 100, '2025-06-01', '2025-06', 'needs', '50000000-0000-4000-8000-000000000001'),
  (auth.uid(), NULL, 'Personal with shared pot', 200, '2025-06-01', '2025-06', 'needs', '50000000-0000-4000-8000-000000000002'),
  (auth.uid(), '20000000-0000-4000-8000-000000000001', 'Shared', 300, '2025-06-01', '2025-06', 'needs', '50000000-0000-4000-8000-000000000002');

DO $$
DECLARE
  affected INTEGER;
BEGIN
  UPDATE public.transactions SET amount_pence = 301 WHERE description = 'Shared';
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 1 THEN RAISE EXCEPTION 'Author must be able to update a shared transaction'; END IF;

  DELETE FROM public.transactions WHERE description = 'Personal with shared pot';
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 1 THEN RAISE EXCEPTION 'Author must be able to delete a personal transaction'; END IF;
END;
$$;

SET LOCAL "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000002';

DO $$
BEGIN
  IF (SELECT count(*) FROM public.transactions) <> 1 THEN
    RAISE EXCEPTION 'A member must see the shared transaction and have no access to private transactions';
  END IF;

  IF public.transaction_sub_pot_in_scope('50000000-0000-4000-8000-000000000001', NULL) THEN
    RAISE EXCEPTION 'The scope check must reject a pot from another account';
  END IF;

  IF public.transaction_sub_pot_in_scope(
    '50000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001'
  ) THEN
    RAISE EXCEPTION 'The scope check must require the same household';
  END IF;
END;
$$;

RESET ROLE;
DELETE FROM public.household_members
WHERE household_id = '20000000-0000-4000-8000-000000000001'
  AND user_id = '10000000-0000-4000-8000-000000000002';
SET LOCAL ROLE authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.transactions) THEN
    RAISE EXCEPTION 'A former member must lose access to other authors’ household transactions';
  END IF;

  IF public.transaction_sub_pot_in_scope('50000000-0000-4000-8000-000000000002', NULL) THEN
    RAISE EXCEPTION 'A former member must lose access to household pots';
  END IF;
END;
$$;

ROLLBACK;
