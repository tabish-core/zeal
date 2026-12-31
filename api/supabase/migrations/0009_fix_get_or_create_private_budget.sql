
SET lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.get_or_create_private_budget(target_month TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
  budget_id UUID;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT b.id INTO budget_id
  FROM public.budgets b
  WHERE b.owner_user_id = caller_id
    AND b.month = target_month
  LIMIT 1;

  IF budget_id IS NULL THEN
    INSERT INTO public.budgets (owner_user_id, month, currency)
    VALUES (caller_id, target_month, 'GBP')
    ON CONFLICT (owner_user_id, month)
      WHERE owner_user_id IS NOT NULL
    DO NOTHING;

    SELECT b.id INTO budget_id
    FROM public.budgets b
    WHERE b.owner_user_id = caller_id
      AND b.month = target_month
    LIMIT 1;
  END IF;

  IF budget_id IS NULL THEN
    RAISE EXCEPTION 'Failed to create or load monthly budget.'
      USING ERRCODE = '42501';
  END IF;

  -- Always ensure all four buckets exist.
  -- This also repairs budgets created before this fix.
  INSERT INTO public.budget_buckets (budget_id, bucket, percentage)
  VALUES
    (budget_id, 'needs', 50),
    (budget_id, 'wants', 20),
    (budget_id, 'savings', 20),
    (budget_id, 'debt', 10)
  ON CONFLICT (budget_id, bucket) DO NOTHING;

  RETURN budget_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_or_create_private_budget(TEXT)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_or_create_private_budget(TEXT)
TO authenticated;

RESET lock_timeout;
