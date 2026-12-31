BEGIN;

SET LOCAL lock_timeout = '5s';

-- Check proposed owner/scope columns directly. The existing ID-based
-- helpers are appropriate for deciding access to the stored row.
ALTER POLICY households_update_owner ON public.households
  WITH CHECK (created_by = auth.uid());

ALTER POLICY budgets_update_scoped ON public.budgets
  WITH CHECK (
    owner_user_id = auth.uid()
    OR (household_id IS NOT NULL AND public.is_household_member(household_id))
  );

-- Resolve sub-pot scope under the caller's existing budget and membership
-- policies. Personal transactions can use a shared pot the author can access.
-- Shared transactions can only use a pot from that same household.
CREATE FUNCTION public.transaction_sub_pot_in_scope(
  target_sub_pot_id UUID,
  target_household_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.budget_sub_pots AS pot
    JOIN public.budget_buckets AS bucket ON bucket.id = pot.bucket_id
    JOIN public.budgets AS budget ON budget.id = bucket.budget_id
    WHERE pot.id = target_sub_pot_id
      AND (
        (target_household_id IS NULL AND budget.owner_user_id = auth.uid())
        OR (
          budget.household_id IS NOT NULL
          AND (target_household_id IS NULL OR budget.household_id = target_household_id)
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.transaction_sub_pot_in_scope(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transaction_sub_pot_in_scope(UUID, UUID) TO authenticated;

ALTER POLICY transactions_insert_own ON public.transactions
  WITH CHECK (
    owner_user_id = auth.uid()
    AND (household_id IS NULL OR public.is_household_member(household_id))
    AND (sub_pot_id IS NULL OR public.transaction_sub_pot_in_scope(sub_pot_id, household_id))
  );

ALTER POLICY transactions_update_own ON public.transactions
  USING (
    owner_user_id = auth.uid()
    AND (household_id IS NULL OR public.is_household_member(household_id))
  )
  WITH CHECK (
    owner_user_id = auth.uid()
    AND (household_id IS NULL OR public.is_household_member(household_id))
    AND (sub_pot_id IS NULL OR public.transaction_sub_pot_in_scope(sub_pot_id, household_id))
  );

ALTER POLICY transactions_delete_own ON public.transactions
  USING (
    owner_user_id = auth.uid()
    AND (household_id IS NULL OR public.is_household_member(household_id))
  );

COMMIT;
