import type { PostgrestError } from '@supabase/supabase-js';

// Callers must provide a stable order with a unique tie-breaker.
export async function readFinancialRows<Row>(
  page: (from: number, to: number) => PromiseLike<{
    data: Row[] | null;
    error: PostgrestError | null;
  }>,
): Promise<{ data: Row[]; error: PostgrestError | null }> {
  const rows: Row[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + 499);
    if (error) return { data: [], error };
    if (!data?.length) return { data: rows, error: null };
    rows.push(...data);
  }
}
