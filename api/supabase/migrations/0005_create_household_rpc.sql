-- Atomically create a household and its initial owner membership.
-- SECURITY INVOKER preserves the caller's authenticated role and RLS policies.
CREATE OR REPLACE FUNCTION public.create_household(household_name TEXT)
RETURNS TABLE (id UUID, name TEXT, created_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
  household_id UUID;
  normalized_name TEXT := trim(household_name);
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF normalized_name IS NULL OR char_length(normalized_name) < 1 OR char_length(normalized_name) > 60 THEN
    RAISE EXCEPTION 'Invalid household name' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.households (name, created_by)
  VALUES (normalized_name, caller_id)
  RETURNING households.id INTO household_id;

  INSERT INTO public.household_members (household_id, user_id, role)
  VALUES (household_id, caller_id, 'owner');

  RETURN QUERY
  SELECT h.id, h.name, h.created_at
  FROM public.households AS h
  WHERE h.id = household_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_household(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_household(TEXT) TO authenticated;
