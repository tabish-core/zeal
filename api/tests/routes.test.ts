import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createDbStub, type DbStub } from './support/dbStub.js';

process.env.SUPABASE_URL ??= 'https://zeal-test.supabase.co';
process.env.SUPABASE_ANON_KEY ??= 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test-service-key';
process.env.ALLOWED_ORIGINS ??= '';

const harness = vi.hoisted(() => ({
  adminClient: null as unknown,
  authClient: null as unknown,
  userClient: null as unknown,
  userTokens: [] as string[],
}));

vi.mock('../src/lib/supabase.js', () => ({
  getSupabaseAdmin: () => harness.adminClient,
  getSupabaseAuthClient: () => harness.authClient,
  getUserSupabase: (token: string) => {
    harness.userTokens.push(token);
    return harness.userClient;
  },
}));

type HonoApp = {
  routes: ReadonlyArray<{ method: string; path: string }>;
  request: (path: string, init?: RequestInit) => Promise<Response>;
};

let appCache: HonoApp | null = null;
async function getApp(): Promise<HonoApp> {
  if (!appCache) {
    const module = await import('../src/app.js');
    appCache = module.app as unknown as HonoApp;
  }
  return appCache;
}

const USER_A_ID = '11111111-1111-4111-8111-111111111111';
const TOKEN_A = 'token-user-a';
const TX_ID = '33333333-3333-4333-8333-333333333333';
const INCOME_ID = '55555555-5555-4555-8555-555555555555';
const SUB_POT_ID = '66666666-6666-4666-8666-666666666666';
const FOREIGN_SUB_POT_ID = '44444444-4444-4444-8444-444444444444';
const HOUSEHOLD_ID = '77777777-7777-4777-8777-777777777777';
const OTHER_HOUSEHOLD_ID = '88888888-8888-4888-8888-888888888888';

let db: DbStub;

function setAuthFor(userId: string, token: string) {
  const authStub = {
    auth: {
      getUser: async (presented: string) =>
        presented === token
          ? { data: { user: { id: userId, email: `${userId.slice(0, 4)}@example.com` } }, error: null }
          : { data: { user: null }, error: { message: 'invalid token' } },
    },
  };
  harness.adminClient = authStub;
  harness.authClient = authStub;
}

async function call(
  path: string,
  init: { method?: string; body?: unknown; token?: string } = {},
): Promise<{ status: number; body: Record<string, unknown> }> {
  const application = await getApp();
  const response = await application.request(path, {
    method: init.method ?? 'GET',
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${init.token ?? TOKEN_A}`,
    },
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

beforeEach(() => {
  harness.userTokens.length = 0;
  harness.userClient = null;
  setAuthFor(USER_A_ID, TOKEN_A);
  db = createDbStub();
  harness.userClient = db.client;
});

describe('route registration', () => {
  it('registers income and sub-pot routes outside other handlers', async () => {
    const application = await getApp();
    const registered = application.routes.map(
      (route) => `${route.method.toUpperCase()} ${route.path}`,
    );
    const expected = [
      'PATCH /v1/budgets/:month/income/:id',
      'DELETE /v1/budgets/:month/income/:id',
      'POST /v1/budgets/:month/subpots',
      'PATCH /v1/budgets/:month/subpots/:id',
      'DELETE /v1/budgets/:month/subpots/:id',
      'GET /v1/transactions',
      'POST /v1/transactions',
      'PATCH /v1/transactions/:id',
      'DELETE /v1/transactions/:id',
    ];
    for (const route of expected) {
      expect(registered, `missing route ${route}`).toContain(route);
    }
  });
});

describe('user isolation', () => {
  it('scopes transaction reads to the authenticated user via the user-scoped client', async () => {
    const response = await call('/v1/transactions?month=2025-06');
    expect(response.status).toBe(200);

    const transactionsCalls = db.callsFor('transactions');
    expect(transactionsCalls.length).toBeGreaterThan(0);
    const hasOwnerAndMonthFilter = transactionsCalls.some((callRecord) => {
      const eqs = callRecord.eqs.map(([column]) => column);
      return (
        callRecord.op === 'select' &&
        eqs.includes('owner_user_id') &&
        callRecord.eqs.some(([column, value]) => column === 'owner_user_id' && value === USER_A_ID) &&
        callRecord.eqs.some(([column, value]) => column === 'month' && value === '2025-06')
      );
    });
    expect(hasOwnerAndMonthFilter).toBe(true);
    expect(harness.userTokens).toContain(TOKEN_A);
  });

  it('scopes transaction updates to the authenticated user and never the other token', async () => {
    db = createDbStub({
      tables: {
        transactions: {
          rows: [
            {
              id: TX_ID,
              description: 'Groceries',
              amount_pence: 4999,
              transaction_date: '2025-06-15',
              month: '2025-06',
              bucket: 'needs',
              sub_pot_id: null,
              created_at: 'c',
              updated_at: 'u',
            },
          ],
        },
      },
    });
    harness.userClient = db.client;

    const response = await call(`/v1/transactions/${TX_ID}`, {
      method: 'PATCH',
      body: { amountPence: 4999 },
    });
    expect(response.status).toBe(200);

    const updateCalls = db.callsFor('transactions').filter((callRecord) => callRecord.op === 'update');
    expect(updateCalls.length).toBe(1);
    expect(
      updateCalls[0].eqs.some(([column, value]) => column === 'owner_user_id' && value === USER_A_ID),
    ).toBe(true);
    expect(
      updateCalls[0].eqs.some(([column, value]) => column === 'id' && value === TX_ID),
    ).toBe(true);
    expect(harness.userTokens).toEqual([TOKEN_A]);
  });

  it('scopes budget snapshot reads to the authenticated user', async () => {
    const response = await call('/v1/budgets/2025-06');
    expect(response.status).toBe(200);

    const budgetCalls = db.callsFor('budgets');
    expect(budgetCalls.length).toBeGreaterThan(0);
    expect(
      budgetCalls.some((callRecord) =>
        callRecord.eqs.some(([column, value]) => column === 'owner_user_id' && value === USER_A_ID),
      ),
    ).toBe(true);
    const transactionCalls = db.callsFor('transactions');
    expect(
      transactionCalls.some((callRecord) =>
        callRecord.eqs.some(([column, value]) => column === 'owner_user_id' && value === USER_A_ID),
      ),
    ).toBe(true);
    expect(harness.userTokens).toEqual([TOKEN_A]);
  });

  it('rejects requests without a valid bearer token', async () => {
    const response = await call('/v1/transactions', { token: 'not-a-real-token' });
    expect(response.status).toBe(401);
    expect(response.body.ok).toBe(false);
    expect(harness.userTokens).toEqual([]);
  });
});

describe('sub-pot association authorization', () => {
  it.each([
    { transactionHousehold: HOUSEHOLD_ID, potHousehold: HOUSEHOLD_ID, status: 200 },
    { transactionHousehold: HOUSEHOLD_ID, potHousehold: OTHER_HOUSEHOLD_ID, status: 403 },
    { transactionHousehold: null, potHousehold: HOUSEHOLD_ID, status: 200 },
  ])('scopes a transaction update to compatible household sub-pots (%j)', async ({
    transactionHousehold,
    potHousehold,
    status,
  }) => {
    db = createDbStub({
      tables: {
        transactions: {
          rows: [{ id: TX_ID, household_id: transactionHousehold, month: '2025-06', bucket: 'needs', amount_pence: 100 }],
        },
        budget_sub_pots: { rows: [{ id: SUB_POT_ID, bucket_id: 'bucket-1' }] },
        budget_buckets: { rows: [{ id: 'bucket-1', budget_id: 'bud-1', bucket: 'needs' }] },
        budgets: { rows: [{ id: 'bud-1', owner_user_id: null, household_id: potHousehold, month: '2025-06' }] },
        household_members: { rows: [{ household_id: potHousehold, user_id: USER_A_ID }] },
      },
    });
    harness.userClient = db.client;

    const response = await call(`/v1/transactions/${TX_ID}`, {
      method: 'PATCH',
      body: { subPotId: SUB_POT_ID },
    });

    expect(response.status).toBe(status);
    const writes = db.callsFor('transactions').filter((callRecord) => callRecord.op === 'update');
    expect(writes).toHaveLength(status === 200 ? 1 : 0);
  });

  it('rejects transaction creation with an unknown sub-pot id', async () => {
    const response = await call('/v1/transactions', {
      method: 'POST',
      body: {
        description: 'Groceries',
        amountPence: 1234,
        transactionDate: '2025-06-15',
        bucket: 'needs',
        subPotId: FOREIGN_SUB_POT_ID,
      },
    });
    expect(response.status).toBe(403);
    expect(response.body.ok).toBe(false);

    expect(db.callsFor('transactions').some((callRecord) => callRecord.op === 'insert')).toBe(false);
    expect(db.callsFor('budget_sub_pots').length).toBeGreaterThan(0);
  });

  it('rejects transaction updates that retarget another sub-pot id', async () => {
    db = createDbStub({
      tables: {
        transactions: {
          rows: [
            {
              id: TX_ID,
              owner_user_id: USER_A_ID,
              household_id: null,
              month: '2025-06',
              bucket: 'needs',
              sub_pot_id: null,
            },
          ],
        },
      },
    });
    harness.userClient = db.client;

    const response = await call(`/v1/transactions/${TX_ID}`, {
      method: 'PATCH',
      body: { subPotId: FOREIGN_SUB_POT_ID },
    });
    expect(response.status).toBe(403);
    expect(response.body.ok).toBe(false);
    expect(db.callsFor('transactions').some((callRecord) => callRecord.op === 'update')).toBe(false);
  });
});

describe('budget income and sub-pot routes', () => {
  it('reports budget-creation failures on income save instead of opaque 500s', async () => {
    db = createDbStub({
      tables: {
        budgets: { rows: [], error: { code: '42501', message: 'rls denied' } },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/budgets/2025-06/income', {
      method: 'POST',
      body: { label: 'Salary', type: 'salary', amountPence: 250000 },
    });
    expect(response.status).toBe(500);
    const body = response.body as { ok: boolean; error?: { code?: string; message?: string } };
    expect(body.ok).toBe(false);
    expect(body.error?.code).toBe('DB_ERROR');
    expect(
      db.callsFor('budget_income_entries').some((callRecord) => callRecord.op === 'insert'),
    ).toBe(false);
  });

  it('creates the monthly budget through RPC before inserting an income entry', async () => {
    db = createDbStub({
      tables: {
        budgets: { rows: [{ id: 'bud-1', month: '2025-06' }] },
        budget_income_entries: { rows: [] },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/budgets/2025-06/income', {
      method: 'POST',
      body: { label: 'Salary', type: 'salary', amountPence: 250000 },
    });
    expect(response.status).toBe(201);

    const insertCalls = db.callsFor('budget_income_entries').filter((callRecord) => callRecord.op === 'insert');
    expect(insertCalls).toHaveLength(1);
    expect((insertCalls[0].payload as Record<string, unknown>).budget_id).toBe('bud-1');
    expect(db.callsFor('budgets').some((callRecord) => callRecord.op === 'insert')).toBe(false);
  });

  it('fails income save when budget creation fails', async () => {
    db = createDbStub({
      rpc: {
        'get_or_create_private_budget': {
          error: { code: '42501', message: 'rls denied' },
        },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/budgets/2025-06/income', {
      method: 'POST',
      body: { label: 'Salary', type: 'salary', amountPence: 250000 },
    });
    expect(response.status).toBe(500);
    expect(response.body.ok).toBe(false);
    expect(db.callsFor('budget_income_entries').some((callRecord) => callRecord.op === 'insert')).toBe(false);
  });

  it('creates and returns an income entry for an existing budget', async () => {
    db = createDbStub({
      tables: {
        budgets: { rows: [{ id: 'bud-1', month: '2025-06' }] },
        budget_income_entries: {
          rows: [{ id: 'inc-1', label: 'Salary', type: 'salary', amount_pence: 250000 }],
        },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/budgets/2025-06/income', {
      method: 'POST',
      body: { label: 'Salary', type: 'salary', amountPence: 250000 },
    });
    expect(response.status).toBe(201);
    const data = response.body.data as Record<string, unknown>;
    expect(data.amount).toBe(250000);
    expect(data.label).toBe('Salary');

    const insertCalls = db.callsFor('budget_income_entries').filter((callRecord) => callRecord.op === 'insert');
    expect(insertCalls.length).toBe(1);
    expect((insertCalls[0].payload as Record<string, unknown>).budget_id).toBe('bud-1');
  });

  it('reuses a supplied income ID for retries', async () => {
    const budgets = { rows: [{ id: 'bud-1', month: '2025-06' }] };
    const payload = { id: INCOME_ID, label: 'Salary', type: 'salary', amountPence: 250000 };
    db = createDbStub({ tables: { budgets } });
    harness.userClient = db.client;

    const first = await call('/v1/budgets/2025-06/income', { method: 'POST', body: payload });

    expect(first.status).toBe(201);
    expect((first.body.data as Record<string, unknown>).id).toBe(INCOME_ID);
    expect(db.callsFor('budget_income_entries')).toHaveLength(1);

    db = createDbStub({
      tables: {
        budgets,
        budget_income_entries: {
          matchEqualityFilters: true,
          rows: [{ id: INCOME_ID, budget_id: 'bud-1', label: 'Salary', type: 'salary', amount_pence: 250000 }],
        },
      },
    });
    harness.userClient = db.client;

    const retry = await call('/v1/budgets/2025-06/income', { method: 'POST', body: payload });

    expect(retry.status).toBe(201);
    expect((retry.body.data as Record<string, unknown>).id).toBe(INCOME_ID);
    const [insert, update] = db.callsFor('budget_income_entries');
    expect(insert).toMatchObject({ op: 'upsert', ignoreDuplicates: true, payload: { id: INCOME_ID } });
    expect(update.op).toBe('update');
    expect(update.eqs).toEqual([['id', INCOME_ID], ['budget_id', 'bud-1']]);
    expect(update.payload).not.toHaveProperty('budget_id');
  });

  it('keeps income IDs scoped to the same monthly private budget', async () => {
    db = createDbStub({
      tables: {
        budgets: { rows: [{ id: 'bud-1', month: '2025-06' }] },
        budget_income_entries: {
          matchEqualityFilters: true,
          rows: [{ id: INCOME_ID, budget_id: 'other-budget' }],
        },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/budgets/2025-06/income', {
      method: 'POST',
      body: { id: INCOME_ID, label: 'Salary', type: 'salary', amountPence: 250000 },
    });

    expect(response.status).toBe(500);
    const [insert, update] = db.callsFor('budget_income_entries');
    expect(insert.ignoreDuplicates).toBe(true);
    expect(update.eqs).toEqual([['id', INCOME_ID], ['budget_id', 'bud-1']]);
    expect(update.payload).not.toHaveProperty('budget_id');
  });

  it('updates and deletes income entries', async () => {
    db = createDbStub({
      tables: {
        budgets: { rows: [{ id: 'bud-1', month: '2025-06' }] },
        budget_income_entries: {
          rows: [{ id: INCOME_ID, label: 'Bonus', type: 'one_off', amount_pence: 30000 }],
        },
      },
    });
    harness.userClient = db.client;

    const updated = await call(`/v1/budgets/2025-06/income/${INCOME_ID}`, {
      method: 'PATCH',
      body: { amountPence: 30000 },
    });
    expect(updated.status).toBe(200);
    expect((updated.body.data as Record<string, unknown>).amount).toBe(30000);
    expect(
      db.callsFor('budget_income_entries').some((callRecord) => callRecord.op === 'update'),
    ).toBe(true);

    const deleted = await call(`/v1/budgets/2025-06/income/${INCOME_ID}`, { method: 'DELETE' });
    expect(deleted.status).toBe(200);
    expect((deleted.body.data as Record<string, unknown>).deletedId).toBe(INCOME_ID);
    expect(
      db.callsFor('budget_income_entries').some((callRecord) => callRecord.op === 'delete'),
    ).toBe(true);
  });

  it('reports income update failures instead of returning success payloads', async () => {
    db = createDbStub({
      tables: {
        budgets: { rows: [{ id: 'bud-1', month: '2025-06' }] },
        budget_income_entries: { rows: [], error: { code: '42501', message: 'rls denied' } },
      },
    });
    harness.userClient = db.client;

    const response = await call(`/v1/budgets/2025-06/income/${INCOME_ID}`, {
      method: 'PATCH',
      body: { amountPence: 1000 },
    });
    expect(response.status).toBe(500);
    expect(response.body.ok).toBe(false);
  });

  it('returns a 500 budget error instead of an empty unbudgeted snapshot', async () => {
    db = createDbStub({
      tables: {
        budgets: { rows: [], error: { code: '42P17', message: 'infinite recursion detected in policy' } },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/budgets/2025-06');
    expect(response.status).toBe(500);
    const body = response.body as { ok: boolean; error?: { code?: string } };
    expect(body.ok).toBe(false);
    expect(body.error?.code).toBe('DB_ERROR');
  });

  it('returns a 500 transactions error instead of an empty list', async () => {
    db = createDbStub({
      tables: {
        transactions: { rows: [], error: { code: '42P17', message: 'infinite recursion detected in policy' } },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/transactions?month=2025-06');
    expect(response.status).toBe(500);
    const body = response.body as { ok: boolean; error?: { code?: string } };
    expect(body.ok).toBe(false);
    expect(body.error?.code).toBe('DB_ERROR');
  });

  it('creates sub-pots within a budget bucket', async () => {
    db = createDbStub({
      tables: {
        budgets: { rows: [{ id: 'bud-1', month: '2025-06' }] },
        budget_buckets: { rows: [{ id: 'bb-1', bucket: 'needs', budget_id: 'bud-1' }] },
        budget_sub_pots: {
          rows: [{ id: 'pot-1', name: 'Rent', planned_amount_pence: 50000 }],
        },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/budgets/2025-06/subpots', {
      method: 'POST',
      body: { bucket: 'needs', name: 'Rent', plannedAmountPence: 50000 },
    });
    expect(response.status).toBe(201);
    const data = response.body.data as Record<string, unknown>;
    expect(data.plannedAmountPence).toBe(50000);
    expect(data.bucket).toBe('needs');
  });

  it('blocks sub-pot deletion while transactions reference it', async () => {
    db = createDbStub({
      tables: {
        budgets: { rows: [{ id: 'bud-1', month: '2025-06' }] },
        budget_buckets: { rows: [{ id: 'bb-1', bucket: 'needs', budget_id: 'bud-1' }] },
        budget_sub_pots: { rows: [{ id: SUB_POT_ID, bucket_id: 'bb-1', name: 'Rent' }] },
        transactions: { rows: [{ id: TX_ID }, { id: FOREIGN_SUB_POT_ID }] },
      },
    });
    harness.userClient = db.client;

    const response = await call(`/v1/budgets/2025-06/subpots/${SUB_POT_ID}`, { method: 'DELETE' });
    expect(response.status).toBe(409);
    expect(response.body.ok).toBe(false);
    expect(
      db.callsFor('budget_sub_pots').some((callRecord) => callRecord.op === 'delete'),
    ).toBe(false);
  });
});

describe('transaction crud and refund maths', () => {
  it('creates spending and refund transactions with UK month assignment', async () => {
    db = createDbStub({
      tables: {
        transactions: {
          rows: [
            {
              id: 'tx-1',
              description: 'Groceries',
              amount_pence: -1250,
              transaction_date: '2025-06-15',
              month: '2025-06',
              bucket: 'needs',
              sub_pot_id: null,
              created_at: '2025-06-15T10:00:00Z',
              updated_at: '2025-06-15T10:00:00Z',
            },
          ],
        },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/transactions', {
      method: 'POST',
      body: {
        description: 'Groceries refund',
        amountPence: -1250,
        transactionDate: '2025-06-15',
        bucket: 'needs',
      },
    });
    expect(response.status).toBe(201);
    const data = response.body.data as Record<string, unknown>;
    expect(data.amountPence).toBe(-1250);

    const insertCalls = db.callsFor('transactions').filter((callRecord) => callRecord.op === 'insert');
    expect(insertCalls.length).toBe(1);
    const payload = insertCalls[0].payload as Record<string, unknown>;
    expect(payload.amount_pence).toBe(-1250);
    expect(payload.month).toBe('2025-06');
    expect(payload.owner_user_id).toBe(USER_A_ID);
  });

  it('rejects zero-value transactions', async () => {
    const response = await call('/v1/transactions', {
      method: 'POST',
      body: { description: 'Nothing', amountPence: 0, transactionDate: '2025-06-15' },
    });
    expect(response.status).toBe(400);
    expect(db.callsFor('transactions').some((callRecord) => callRecord.op === 'insert')).toBe(false);
  });

  it('maps listed transactions including refunds', async () => {
    db = createDbStub({
      tables: {
        transactions: {
          rows: [
            {
              id: 'tx-1',
              description: 'Coffee',
              amount_pence: 299,
              transaction_date: '2025-06-02',
              month: '2025-06',
              bucket: 'wants',
              sub_pot_id: null,
              created_at: 'c',
              updated_at: 'u',
            },
            {
              id: 'tx-2',
              description: 'Coffee refund',
              amount_pence: -299,
              transaction_date: '2025-06-03',
              month: '2025-06',
              bucket: null,
              sub_pot_id: null,
              created_at: 'c',
              updated_at: 'u',
            },
          ],
        },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/transactions');
    expect(response.status).toBe(200);
    const data = response.body.data as { items: Array<Record<string, unknown>> };
    expect(data.items.length).toBe(2);
    expect(data.items[1].amountPence).toBe(-299);
    expect(data.items[1].bucket).toBeNull();
  });

  it('deletes transactions by id', async () => {
    db = createDbStub({
      tables: {
        transactions: { rows: [{ id: TX_ID, owner_user_id: USER_A_ID }] },
      },
    });
    harness.userClient = db.client;

    const response = await call(`/v1/transactions/${TX_ID}`, {
      method: 'DELETE',
    });
    expect(response.status).toBe(200);
    expect((response.body.data as Record<string, unknown>).deletedId).toBe(TX_ID);

    const deleteCalls = db.callsFor('transactions').filter((callRecord) => callRecord.op === 'delete');
    expect(deleteCalls).toHaveLength(1);
    expect(deleteCalls[0].eqs).toContainEqual(['id', TX_ID]);
    expect(deleteCalls[0].eqs).toContainEqual(['owner_user_id', USER_A_ID]);
  });
});

describe('budget snapshot aggregation', () => {
  it('totals income, planned buckets, refunds and unbucketed spending', async () => {
    db = createDbStub({
      tables: {
        budgets: { rows: [{ id: 'bud-1', month: '2025-06' }] },
        budget_income_entries: {
          rows: [
            { id: 'inc-1', label: 'Salary', type: 'salary', amount_pence: 250000 },
            { id: 'inc-2', label: 'Bonus', type: 'one_off', amount_pence: 50000 },
          ],
        },
        budget_buckets: {
          rows: [
            { id: 'bb-needs', bucket: 'needs', percentage: 50 },
            { id: 'bb-wants', bucket: 'wants', percentage: 20 },
            { id: 'bb-savings', bucket: 'savings', percentage: 20 },
            { id: 'bb-debt', bucket: 'debt', percentage: 10 },
          ],
        },
        budget_sub_pots: { rows: [] },
        transactions: {
          rows: [
            { amount_pence: 1250, bucket: 'needs' },
            { amount_pence: -250, bucket: 'needs' },
            { amount_pence: 990, bucket: 'wants' },
            { amount_pence: 3000, bucket: null },
          ],
        },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/budgets/2025-06');
    expect(response.status).toBe(200);
    const data = response.body.data as {
      totalIncomePence: number;
      totalSpentPence: number;
      unbucketedSpentPence: number;
      remainingPence: number;
      buckets: Array<Record<string, unknown>>;
    };

    expect(data.totalIncomePence).toBe(300000);
    expect(data.totalSpentPence).toBe(4990);
    expect(data.unbucketedSpentPence).toBe(3000);
    expect(data.remainingPence).toBe(295010);

    const needs = data.buckets.find((bucket) => bucket.bucket === 'needs');
    const wants = data.buckets.find((bucket) => bucket.bucket === 'wants');
    const savings = data.buckets.find((bucket) => bucket.bucket === 'savings');
    expect(needs).toMatchObject({ percentage: 50, plannedPence: 150000, spentPence: 1000, remainingPence: 149000 });
    expect(wants).toMatchObject({ percentage: 20, plannedPence: 60000, spentPence: 990, remainingPence: 59010 });
    expect(savings).toMatchObject({ percentage: 20, plannedPence: 60000, spentPence: 0 });
  });

  it('reports unbudgeted months without inventing income', async () => {
    db = createDbStub({
      tables: {
        transactions: { rows: [{ amount_pence: 775, bucket: null }] },
      },
    });
    harness.userClient = db.client;

    const response = await call('/v1/budgets/2025-06');
    expect(response.status).toBe(200);
    const data = response.body.data as {
      hasBudget: boolean;
      budgetId: unknown;
      totalSpentPence: number;
      remainingPence: number;
    };
    expect(data.hasBudget).toBe(false);
    expect(data.budgetId).toBeNull();
    expect(data.totalSpentPence).toBe(775);
    expect(data.remainingPence).toBe(-775);
  });
});

describe('financial correctness', () => {
  it.each([
    ['/v1/transactions', { description: 'Unsafe', amountPence: -(Number.MAX_SAFE_INTEGER + 1), transactionDate: '2025-06-15' }],
    ['/v1/budgets/2025-06/income', { label: 'Unsafe', type: 'salary', amountPence: Number.MAX_SAFE_INTEGER + 1 }],
    ['/v1/budgets/2025-06/subpots', { name: 'Unsafe', bucket: 'needs', plannedAmountPence: Number.MAX_SAFE_INTEGER + 1 }],
  ])('rejects unsafe integer pence before writing to %s', async (path, body) => {
    const response = await call(path, { method: 'POST', body });
    expect(response.status).toBe(400);
    expect(db.calls).toHaveLength(0);
  });

  it('preserves a sub-pot on an unrelated edit and rejects carrying it into another month', async () => {
    db = createDbStub({
      tables: {
        transactions: { rows: [{ id: TX_ID, month: '2025-06', bucket: 'needs', sub_pot_id: SUB_POT_ID, household_id: null, amount_pence: 10 }] },
        budget_sub_pots: { rows: [{ id: SUB_POT_ID, bucket_id: 'bucket-1' }] },
        budget_buckets: { rows: [{ id: 'bucket-1', budget_id: 'bud-1', bucket: 'needs' }] },
        budgets: { rows: [{ id: 'bud-1', owner_user_id: USER_A_ID, household_id: null, month: '2025-06' }] },
      },
    });
    harness.userClient = db.client;
    const edit = await call(`/v1/transactions/${TX_ID}`, { method: 'PATCH', body: { description: 'Updated' } });
    expect(edit.status).toBe(200);
    expect(edit.body.data).toMatchObject({ subPotId: SUB_POT_ID });
    expect(db.callsFor('transactions').find((record) => record.op === 'update')?.payload).not.toHaveProperty('sub_pot_id');
    const moved = await call(`/v1/transactions/${TX_ID}`, { method: 'PATCH', body: { transactionDate: '2025-07-01' } });
    expect(moved.status).toBe(400);
  });

  it('includes every page of spending and subtracts a refund beyond the first response', async () => {
    db = createDbStub({
      tables: {
        transactions: { maxRows: 2, rows: [
          { amount_pence: Number.MAX_SAFE_INTEGER, bucket: 'needs', owner_user_id: USER_A_ID },
          { amount_pence: 2, bucket: 'needs', owner_user_id: USER_A_ID },
          { amount_pence: -3, bucket: 'needs', owner_user_id: USER_A_ID },
        ] },
      },
    });
    harness.userClient = db.client;
    const budget = await call('/v1/budgets/2025-06');
    expect(budget.status).toBe(200);
    expect(budget.body.data).toMatchObject({ totalSpentPence: Number.MAX_SAFE_INTEGER - 1 });
    const dashboard = await call('/v1/dashboard?month=2025-06');
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.data).toMatchObject({
      overview: { totalSpendingPence: Number.MAX_SAFE_INTEGER - 1 },
      budgetBreakdown: ['needs', 'wants', 'savings', 'debt'].map((bucket) => ({ bucket, allocatedPercentage: 0 })),
    });
  });

  it('keeps savings totals complete despite the database response cap', async () => {
    db = createDbStub({ tables: {
      goals: { rows: [{ id: SUB_POT_ID, target_amount_pence: 5 }] },
      goal_contributions: { maxRows: 1, rows: [
        { goal_id: SUB_POT_ID, amount_pence: 1 },
        { goal_id: SUB_POT_ID, amount_pence: 3 },
      ] },
    } });
    harness.userClient = db.client;
    const response = await call('/v1/goals');
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject([{ savedAmountPence: 4, percentageComplete: 80 }]);
  });

  it('keeps repayment history pagination independent of debt totals', async () => {
    db = createDbStub({ tables: {
      debts: { rows: [{ id: SUB_POT_ID, original_amount_pence: 3 }] },
      debt_repayments: { maxRows: 1, rows: [
        { id: TX_ID, debt_id: SUB_POT_ID, amount_pence: 1 },
        { id: INCOME_ID, debt_id: SUB_POT_ID, amount_pence: 2 },
      ] },
    } });
    harness.userClient = db.client;
    const response = await call(`/v1/debts/${SUB_POT_ID}?limit=1`);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      repaidAmountPence: 3, outstandingBalancePence: 0, percentageRepaid: 100, repaymentCount: 2,
    });
  });
});
