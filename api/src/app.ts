import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getServerEnv } from './env.js';
import { fail, ok } from './lib/response.js';
import { safeRequestLogger } from './middleware/logger.js';
import { budgetsRouter } from './modules/budgets/budgets.routes.js';
import { transactionsRouter } from './modules/transactions/transactions.routes.js';
import { householdsRouter } from './modules/households/households.routes.js';
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { goalsRouter } from './modules/goals/goals.routes.js';
import { debtsRouter } from './modules/debts/debts.routes.js';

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