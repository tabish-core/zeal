BEGIN;

SET LOCAL lock_timeout = '5s';

-- Existing rows are retained. The constraints apply to future writes.
ALTER TABLE public.transactions ADD CONSTRAINT transactions_safe_amount
  CHECK (amount_pence BETWEEN -9007199254740991 AND 9007199254740991 AND amount_pence <> 0) NOT VALID;
ALTER TABLE public.budget_income_entries ADD CONSTRAINT income_safe_amount
  CHECK (amount_pence <= 9007199254740991) NOT VALID;
ALTER TABLE public.budget_sub_pots ADD CONSTRAINT sub_pots_safe_amount
  CHECK (planned_amount_pence <= 9007199254740991) NOT VALID;

CREATE FUNCTION public.check_transaction_financial_scope()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  pot_month text;
  pot_bucket text;
BEGIN
  IF TG_OP = 'UPDATE' AND
    (NEW.transaction_date, NEW.month, NEW.bucket, NEW.sub_pot_id, NEW.owner_user_id, NEW.household_id)
      IS NOT DISTINCT FROM
    (OLD.transaction_date, OLD.month, OLD.bucket, OLD.sub_pot_id, OLD.owner_user_id, OLD.household_id)
  THEN
    RETURN NEW;
  END IF;

  NEW.month := pg_catalog.to_char(NEW.transaction_date, 'YYYY-MM');
  IF NEW.sub_pot_id IS NOT NULL THEN
    SELECT budget.month, bucket.bucket INTO pot_month, pot_bucket
    FROM public.budget_sub_pots AS pot
    JOIN public.budget_buckets AS bucket ON bucket.id = pot.bucket_id
    JOIN public.budgets AS budget ON budget.id = bucket.budget_id
    WHERE pot.id = NEW.sub_pot_id
    FOR SHARE OF pot;

    -- Migration 0010 still enforces ownership and household scope.
    IF NOT FOUND OR pot_month IS DISTINCT FROM NEW.month::text
      OR pot_bucket IS DISTINCT FROM NEW.bucket::text
    THEN
      RAISE EXCEPTION 'Sub-pot does not match transaction month and bucket' USING ERRCODE = 'PZ004';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER transaction_financial_scope
BEFORE INSERT OR UPDATE OF transaction_date, month, bucket, sub_pot_id, owner_user_id, household_id
ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.check_transaction_financial_scope();

-- Check all references, including private transactions hidden by RLS.
-- The trigger returns only a fixed conflict error after an authorized update.
CREATE FUNCTION public.reject_referenced_sub_pot_move()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.transactions WHERE sub_pot_id = OLD.id) THEN
    RAISE EXCEPTION 'Referenced sub-pot cannot move' USING ERRCODE = 'PZ002';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER reject_referenced_sub_pot_move
AFTER UPDATE OF bucket_id ON public.budget_sub_pots FOR EACH ROW
WHEN (NEW.bucket_id IS DISTINCT FROM OLD.bucket_id)
EXECUTE FUNCTION public.reject_referenced_sub_pot_move();

CREATE FUNCTION public.check_debt_repayment_balance()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  principal bigint;
  repaid numeric;
BEGIN
  IF TG_TABLE_NAME = 'debt_repayments' THEN
    -- Serialize repayment inserts with each other and with principal edits.
    UPDATE public.debts SET updated_at = updated_at WHERE id = NEW.debt_id
      RETURNING original_amount_pence INTO principal;
    SELECT sum(amount_pence) INTO repaid FROM public.debt_repayments WHERE debt_id = NEW.debt_id;
  ELSE
    principal := NEW.original_amount_pence;
    SELECT sum(amount_pence) INTO repaid FROM public.debt_repayments WHERE debt_id = NEW.id;
  END IF;
  IF repaid > principal THEN
    RAISE EXCEPTION 'Recorded repayments exceed the debt principal' USING ERRCODE = 'PZ003';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER check_debt_repayment_balance
AFTER INSERT ON public.debt_repayments FOR EACH ROW EXECUTE FUNCTION public.check_debt_repayment_balance();

CREATE TRIGGER check_debt_principal_reduction
AFTER UPDATE OF original_amount_pence ON public.debts FOR EACH ROW
WHEN (NEW.original_amount_pence < OLD.original_amount_pence)
EXECUTE FUNCTION public.check_debt_repayment_balance();

CREATE FUNCTION public.check_financial_collection_bound()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  total numeric;
BEGIN
  -- Write-lock the parent so concurrent changes to the same total serialize.
  CASE TG_TABLE_NAME
    WHEN 'goal_contributions' THEN
      UPDATE public.goals SET updated_at = updated_at WHERE id = NEW.goal_id;
      SELECT sum(amount_pence) INTO total FROM public.goal_contributions WHERE goal_id = NEW.goal_id;
    WHEN 'budget_income_entries' THEN
      UPDATE public.budgets SET updated_at = updated_at WHERE id = NEW.budget_id;
      SELECT sum(amount_pence) INTO total FROM public.budget_income_entries WHERE budget_id = NEW.budget_id;
    WHEN 'budget_sub_pots' THEN
      UPDATE public.budget_buckets SET updated_at = updated_at WHERE id = NEW.bucket_id;
      SELECT sum(planned_amount_pence) INTO total FROM public.budget_sub_pots WHERE bucket_id = NEW.bucket_id;
  END CASE;
  IF total > 9007199254740991 THEN
    RAISE EXCEPTION 'Financial total exceeds the supported amount' USING ERRCODE = 'PZ001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER check_goal_contribution_bound
AFTER INSERT ON public.goal_contributions FOR EACH ROW
EXECUTE FUNCTION public.check_financial_collection_bound();

CREATE TRIGGER check_income_bound
AFTER INSERT OR UPDATE OF budget_id, amount_pence ON public.budget_income_entries
FOR EACH ROW EXECUTE FUNCTION public.check_financial_collection_bound();

CREATE TRIGGER check_sub_pot_bound
AFTER INSERT OR UPDATE OF bucket_id, planned_amount_pence ON public.budget_sub_pots
FOR EACH ROW EXECUTE FUNCTION public.check_financial_collection_bound();

REVOKE ALL ON FUNCTION public.check_transaction_financial_scope() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reject_referenced_sub_pot_move() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_debt_repayment_balance() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_financial_collection_bound() FROM PUBLIC, anon, authenticated;

COMMIT;
