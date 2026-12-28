-- Return only the fields needed by household members. General profile RLS
-- remains unchanged; access is limited to the caller's own household.
CREATE OR REPLACE FUNCTION public.get_household_members(target_household_id UUID)
RETURNS TABLE (user_id UUID, display_name TEXT, role TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT hm.user_id, p.display_name, hm.role
  FROM public.household_members AS hm
  JOIN public.profiles AS p ON p.id = hm.user_id
  WHERE hm.household_id = target_household_id
    AND public.is_household_member(target_household_id);
$$;

REVOKE ALL ON FUNCTION public.get_household_members(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_household_members(UUID) TO authenticated;
