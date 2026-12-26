/**
 * Privacy-conscious database failure logging.
 *
 * Logs only the table, PostgreSQL/SUPABASE error code and server error
 * message. Never log JWTs, user identifiers, financial amounts or
 * transaction descriptions.
 */
export function logDbError(table: string, error: unknown): void {
  const detail = error as {
    code?: unknown;
    message?: unknown;
    details?: unknown;
    hint?: unknown;
  } | null;
  const safeText = (value: unknown): string | null => {
    if (typeof value !== 'string') return null;
    return value
      .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi, '[redacted]')
      .replace(/\(([^()]+)\)=\(([^()]*)\)/g, '($1)=([redacted])')
      .slice(0, 200);
  };
  console.error(
    JSON.stringify({
      event: 'db_error',
      table,
      code: typeof detail?.code === 'string' ? detail.code : null,
      message: safeText(detail?.message),
      details: safeText(detail?.details),
      hint: safeText(detail?.hint),
    }),
  );
}
