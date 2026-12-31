import { Hono } from 'hono';
import { cors } from 'hono/cors';

import { getServerEnv } from './env.js';
import { fail, ok } from './lib/response.js';
import { safeRequestLogger } from './middleware/logger.js';
import { budgetsRouter } from './routes/budgets.js';
import { transactionsRouter } from './routes/transactions.js';
import { householdsRouter } from './routes/households.js';
import { dashboardRouter } from './routes/dashboard.js';
import { goalsRouter } from './routes/goals.js';
import { debtsRouter } from './routes/debts.js';

export const app = new Hono();

app.use('*', safeRequestLogger);

app.use('*', async (c, next) => {
  const env = getServerEnv();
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
