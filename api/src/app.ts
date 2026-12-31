import { Hono } from 'hono';
import { cors } from 'hono/cors';

import { getServerEnv } from './env';
import { fail, ok } from './lib/response';
import { safeRequestLogger } from './middleware/logger';
import { budgetsRouter } from './routes/budgets';
import { transactionsRouter } from './routes/transactions';
import { householdsRouter } from './routes/households';
import { dashboardRouter } from './routes/dashboard';
import { goalsRouter } from './routes/goals';
import { debtsRouter } from './routes/debts';

export const app = new Hono();

app.use('*', safeRequestLogger);

app.use('*', async (c, next) => {
  const env = getServerEnv();
  console.log("something 222222")
  const corsMiddleware = cors({
    origin: (origin) => {
      if (!origin) return '';
      return env.allowedOrigins.includes(origin) ? origin : '';
    },
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  });
  return corsMiddleware(c, next);
});

app.onError((err, c) => {
  console.error(JSON.stringify({ event: 'unhandled_error', name: err.name }));
  return fail(c, 500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
});

app.notFound((c) => fail(c, 404, 'NOT_FOUND', 'Route not found.'));

app.get('/health', (c) => ok(c, { status: 'ok' }));

app.route('/v1/budgets', budgetsRouter);
app.route('/v1/transactions', transactionsRouter);
app.route('/v1/households', householdsRouter);
app.route('/v1/dashboard', dashboardRouter);
app.route('/v1/goals', goalsRouter);
app.route('/v1/debts', debtsRouter);
