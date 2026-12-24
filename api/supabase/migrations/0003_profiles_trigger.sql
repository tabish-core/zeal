-- ZEAL profile backfill, auth trigger, and query indexes.

-- Create a profile row for every new auth user so onboarding can update it
-- without relying on a client-side insert.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, currency)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(trim(split_part(NEW.email, '@', 1)), '')
    ),
    'GBP'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles for accounts that existed before this migration.
INSERT INTO public.profiles (id, display_name, currency)
SELECT
  u.id,
  COALESCE(
    NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(split_part(u.email, '@', 1)), '')
  ),
  'GBP'
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- Support budget snapshot reads and sub-pot transaction counts.
CREATE INDEX IF NOT EXISTS idx_budget_sub_pots_bucket_created
  ON public.budget_sub_pots (bucket_id, created_at);

CREATE INDEX IF NOT EXISTS idx_transactions_owner_sub_pot
  ON public.transactions (owner_user_id, sub_pot_id)
  WHERE sub_pot_id IS NOT NULL;