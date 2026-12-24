export async function getAccessToken(): Promise<string | null> {
  const { getSupabaseClient } = await import('@/services/supabase');
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}