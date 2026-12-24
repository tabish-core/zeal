import type { MiddlewareHandler } from 'hono';

/**
 * Logs request metadata only. Never logs financial amounts, notes, tokens, or PII.
 */
export const safeRequestLogger: MiddlewareHandler = async (c, next) => {
  const start = Date.now();
  await next();
  const durationMs = Date.now() - start;
  console.log(
    JSON.stringify({
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs,
    }),
  );
};

