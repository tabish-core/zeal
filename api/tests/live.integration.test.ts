import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

/**
 * Live end-to-end verification against the real Supabase project and the
 * LOCAL API only — never a deployed API base URL.
 *
 * Credentials come exclusively from environment variables; nothing reads
 * key material from files, and nothing logs tokens or service-role keys.
 *
 * Skipped unless BOTH:
 *   * LIVE_SUPABASE=1 is set, and
 *   * SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are real
 *     (non-placeholder) values.
 *
 * Transport:
 *   * Default: the Hono app is exercised in-process (same local code).
 *   * Optional: set LIVE_API_BASE_URL (e.g. http://127.0.0.1:8787) to run the
 *     flow through the locally running server started with `npm run dev`.
 *
 * Steps verified: sign-in, budget load, budget creation, income load/create,
 * bucket/sub-pot load/create, transaction create/read/edit/delete, dashboard
 * totals, and cross-user isolation through real RLS-enforced queries.
 */

const envValues = {
  SUPABASE_URL: process.env.SUPABASE_URL ?? '',
  ANON_KEY: process.env.SUPABASE_ANON_KEY ?? '',
  SERVICE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  TEST_EMAIL: process.env.LIVE_TEST_EMAIL ?? '',
  TEST_PASSWORD: process.env.LIVE_TEST_PASSWORD ?? '',
  TEST_EMAIL_B: process.env.LIVE_TEST_EMAIL_B ?? '',
  TEST_PASSWORD_B: process.env.LIVE_TEST_PASSWORD_B ?? '',
};
const SUPABASE_URL = envValues.SUPABASE_URL;
const ANON_KEY = envValues.ANON_KEY;
const SERVICE_KEY = envValues.SERVICE_KEY;
const TEST_EMAIL = envValues.TEST_EMAIL;
const TEST_PASSWORD = envValues.TEST_PASSWORD;
const TEST_EMAIL_B = envValues.TEST_EMAIL_B;
const TEST_PASSWORD_B = envValues.TEST_PASSWORD_B;
const LIVE_API_BASE_URL = (process.env.LIVE_API_BASE_URL ?? '').replace(/\/+$/, '');

function isRealSecret(value: string): boolean {
  return value.length > 30 && !value.includes('<') && !value.includes('your-');
}

function isConfiguredCredential(value: string): boolean {
  return value.trim().length > 0 && !value.includes('<') && !value.includes('your-');
}

const transportReady = isRealSecret(SUPABASE_URL) && isRealSecret(ANON_KEY);
const adminReady = transportReady && isRealSecret(SERVICE_KEY);
const credentialReady =
  transportReady && isConfiguredCredential(TEST_EMAIL) && isConfiguredCredential(TEST_PASSWORD);
const credentialBReady =
  isConfiguredCredential(TEST_EMAIL_B) && isConfiguredCredential(TEST_PASSWORD_B);

// Primary mode: valid service-role key creates throwaway users.
// Fallback mode: a pre-existing test account (LIVE_TEST_EMAIL/LIVE_TEST_PASSWORD)
// signs in with the publishable key only — no service-role dependency. When the
// service key is merely present but invalid, the suite detects the rejection
// at runtime and falls back instead of silently passing.
const liveReady =
  process.env.LIVE_SUPABASE === '1' &&
  transportReady && (adminReady || credentialReady);

const describeLive = liveReady ? describe : describe.skip;

type HonoApp = {
  request: (path: string, init?: RequestInit) => Promise<Response>;
};

async function getApp(): Promise<HonoApp | null> {
  if (LIVE_API_BASE_URL) return null;
  process.env.ALLOWED_ORIGINS ??= '';
  const module = await import('../src/app.js');
  return module.app as unknown as HonoApp;
}

describeLive('live Supabase integration (local API only)', () => {
  it('signs in, loads and creates budget data, exercises transaction CRUD, and verifies totals and isolation', async () => {
    const app = await getApp();

    const stamp = Date.now();
    const password = `ZealLive-${stamp}-Aa9!`;
    const { createClient } = await import('@supabase/supabase-js');
    const maybeAdmin =
      adminReady
        ? createClient(SUPABASE_URL, SERVICE_KEY, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        : null;
    const authClient = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    type LiveUser = { email: string; userId: string | null; token: string };

    let admin = maybeAdmin;
    let userA: LiveUser;
    let userB: LiveUser | null = null;

    if (admin) {
      const probe = await admin.auth.admin
        .createUser({
          email: `zeal-live-a-${stamp}@example.test`,
          password,
          email_confirm: true,
        })
        .catch(() => null);
      const adminRejected = !probe || probe.error;
      if (adminRejected) {
        // Service key rejected: do not pretend it works and do not bypass RLS.
        admin = null;
      }
    }

    if (admin) {
      const mkUser = async (label: string): Promise<LiveUser> => {
        const email = `zeal-live-${label}-${stamp}@example.test`;
        const created = await admin!.auth.admin.createUser({ email, password, email_confirm: true });
        expect(created.error, `admin create ${label}`).toBeNull();
        const signedIn = await authClient.auth.signInWithPassword({ email, password });
        expect(signedIn.error, `sign in ${label}`).toBeNull();
        return { email, userId: created.data!.user!.id, token: signedIn.data!.session!.access_token };
      };
      userA = await mkUser('a');
      userB = await mkUser('b');
    } else if (credentialReady) {
      const signedIn = await authClient.auth.signInWithPassword({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      });
      expect(signedIn.error, 'sign in provided test account').toBeNull();
      const token = signedIn.data!.session!.access_token;
      const { data: userData } = await authClient.auth.getUser(token);
      userA = { email: TEST_EMAIL, userId: userData.user?.id ?? null, token };
      if (credentialBReady) {
        const signedInB = await authClient.auth.signInWithPassword({
          email: TEST_EMAIL_B,
          password: TEST_PASSWORD_B,
        });
        expect(signedInB.error, 'sign in second provided test account').toBeNull();
        const tokenB = signedInB.data!.session!.access_token;
        const { data: userDataB } = await authClient.auth.getUser(tokenB);
        userB = { email: TEST_EMAIL_B, userId: userDataB.user?.id ?? null, token: tokenB };
      }
    } else {
      throw new Error(
        'Live run cannot authenticate users: the Supabase service key was rejected and no LIVE_TEST_EMAIL/LIVE_TEST_PASSWORD fallback credentials were provided. Fix the service key or supply the test-account environment variables.',
      );
    }

    const call = async (
      pathUrl: string,
      init: { method?: string; body?: unknown; token?: string } = {},
    ) => {
      const method = init.method ?? 'GET';
      const headers: Record<string, string> = {
        'content-type': 'application/json',
        authorization: `Bearer ${init.token ?? userA.token}`,
      };
      const payload =
        init.body === undefined ? undefined : JSON.stringify(init.body);

      let status: number;
      let json: unknown;
      if (app) {
        const response = await app.request(pathUrl, { method, headers, body: payload });
        status = response.status;
        json = await response.json();
      } else {
        const response = await fetch(`${LIVE_API_BASE_URL}${pathUrl}`, { method, headers, body: payload });
        status = response.status;
        json = await response.json();
      }
      return { status, body: json as Record<string, unknown> };
    };

    const month = (await import('../src/lib/date.js'))
      .toUkYearMonth(new Date().toISOString().slice(0, 10));

    // 1. Budget load for a month with no budget -> explicit empty state, not zeros-as-data.
    const emptyBudget = await call(`/v1/budgets/${month}`);
    expect(emptyBudget.status).toBe(200);
    expect((emptyBudget.body.data as Record<string, unknown>).hasBudget).toBe(false);

    // 2. Salary save creates the budget on first use and persists integer pence.
    const salaryId = randomUUID();
    const income = await call(`/v1/budgets/${month}/income`, {
      method: 'POST',
      body: { id: salaryId, label: 'Salary', type: 'salary', amountPence: 250000 },
    });
    expect(
      income.status,
      `POST /v1/budgets/${month}/income returned ${JSON.stringify(income.body)}`,
    ).toBe(201);
    const retriedSalary = await call(`/v1/budgets/${month}/income`, {
      method: 'POST',
      body: { id: salaryId, label: 'Salary', type: 'salary', amountPence: 250000 },
    });
    expect(retriedSalary.status).toBe(201);
    expect((retriedSalary.body.data as Record<string, unknown>).id).toBe(salaryId);

    // 3. Split save updates the bucket allocations.
    const split = await call(`/v1/budgets/${month}/split`, {
      method: 'PUT',
      body: { percentages: { needs: 50, wants: 20, savings: 20, debt: 10 } },
    });
    expect(split.status).toBe(200);

    // 4. Sub-pot create + appear in the snapshot payload.
    const subPot = await call(`/v1/budgets/${month}/subpots`, {
      method: 'POST',
      body: { bucket: 'needs', name: 'Rent', plannedAmountPence: 50000 },
    });
    expect(subPot.status).toBe(201);
    const subPotId = (subPot.body.data as Record<string, unknown>).id as string;

    const budgetSnapshot = await call(`/v1/budgets/${month}`);
    expect(budgetSnapshot.status).toBe(200);
    const snapshotData = budgetSnapshot.body.data as Record<string, unknown>;
    expect(snapshotData.hasBudget).toBe(true);
    expect(snapshotData.totalIncomePence).toBe(250000);
    expect((snapshotData.incomeEntries as Array<Record<string, unknown>>).map((entry) => entry.id)).toEqual([salaryId]);
    expect((snapshotData.buckets as unknown[]).length).toBe(4);
    expect(((snapshotData.buckets as Array<Record<string, unknown>>)[0].subPots as unknown[]).length).toBe(1);

    // 4. Editing salary and adding a one-off entry both update the server total.
    const editedSalary = await call(`/v1/budgets/${month}/income/${salaryId}`, {
      method: 'PATCH',
      body: { amountPence: 260000 },
    });
    expect(editedSalary.status).toBe(200);
    const oneOffId = randomUUID();
    const oneOff = await call(`/v1/budgets/${month}/income`, {
      method: 'POST',
      body: { id: oneOffId, label: 'One-off income', type: 'one_off', amountPence: 40000 },
    });
    expect(oneOff.status).toBe(201);

    const incomeAfterEdits = await call(`/v1/budgets/${month}`);
    const incomeAfterEditsData = incomeAfterEdits.body.data as Record<string, unknown>;
    expect(incomeAfterEditsData.totalIncomePence).toBe(300000);
    expect((incomeAfterEditsData.incomeEntries as Array<Record<string, unknown>>).length).toBe(2);
    const needsAfterEdits = (incomeAfterEditsData.buckets as Array<Record<string, unknown>>).find(
      (bucket) => bucket.bucket === 'needs',
    );
    expect((needsAfterEdits as Record<string, unknown>).plannedPence).toBe(150000);

    // 5. Transaction CRUD.
    const createdTx = await call('/v1/transactions', {
      method: 'POST',
      body: {
        description: 'Groceries',
        amountPence: 1250,
        transactionDate: new Date().toISOString().slice(0, 10),
        bucket: 'needs',
        subPotId,
      },
    });
    expect(createdTx.status).toBe(201);
    const createdTxData = createdTx.body.data as Record<string, unknown>;
    expect(createdTxData.month).toBe(month);

    const refundTx = await call('/v1/transactions', {
      method: 'POST',
      body: {
        description: 'Groceries refund',
        amountPence: -250,
        transactionDate: new Date().toISOString().slice(0, 10),
        bucket: 'needs',
      },
    });
    expect(refundTx.status).toBe(201);

    const listAfterCreate = await call(`/v1/transactions?month=${month}`);
    expect(listAfterCreate.status).toBe(200);
    const listData = listAfterCreate.body.data as { items: Array<Record<string, unknown>>; total: number };
    expect(listData.total).toBe(2);
    expect(listData.items.some((item) => Number(item.amountPence) === -250)).toBe(true);

    const txId = createdTxData.id as string;
    const edited = await call(`/v1/transactions/${txId}`, {
      method: 'PATCH',
      body: { amountPence: 1500, bucket: 'wants', subPotId: null },
    });
    expect(edited.status).toBe(200);

    const dashboard = await call(`/v1/budgets/${month}`);
    const dashboardData = dashboard.body.data as Record<string, unknown>;
    expect(dashboardData.totalSpentPence).toBe(1250); // 1500 wants spend minus 250 refund.
    const wants = (dashboardData.buckets as Array<Record<string, unknown>>).find(
      (bucket) => bucket.bucket === 'wants',
    );
    expect((wants as Record<string, unknown>).spentPence).toBe(1500);
    expect(dashboardData.remainingPence).toBe(300000 - 1250);

    // Check that user B cannot see user A's live records before cleanup.
    if (userB) {
      const budgetAsB = await call(`/v1/budgets/${month}`, { token: userB.token });
      expect(budgetAsB.status).toBe(200);
      expect((budgetAsB.body.data as Record<string, unknown>).budgetId).not.toBe(snapshotData.budgetId);

      const transactionsAsB = await call(`/v1/transactions?month=${month}`, { token: userB.token });
      expect(transactionsAsB.status).toBe(200);
      const bItems = (transactionsAsB.body.data as { items: Array<Record<string, unknown>> }).items;
      expect(bItems.some((item) => item.id === txId)).toBe(false);

      const foreignRows = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/budgets?id=eq.${snapshotData.budgetId}&select=id`, {
          headers: { apikey: ANON_KEY, authorization: `Bearer ${userB.token}` },
        }),
        fetch(`${SUPABASE_URL}/rest/v1/budget_income_entries?id=eq.${salaryId}&select=id`, {
          headers: { apikey: ANON_KEY, authorization: `Bearer ${userB.token}` },
        }),
        fetch(`${SUPABASE_URL}/rest/v1/transactions?id=eq.${txId}&select=id`, {
          headers: { apikey: ANON_KEY, authorization: `Bearer ${userB.token}` },
        }),
      ]);
      for (const response of foreignRows) {
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual([]);
      }
    }

    const deleted = await call(`/v1/transactions/${txId}`, { method: 'DELETE' });
    expect(deleted.status).toBe(200);

    const listAfterDelete = await call(`/v1/transactions?month=${month}`);
    expect(((listAfterDelete.body.data as Record<string, unknown>).items as unknown[]).length).toBe(1);

    const refundId = (refundTx.body.data as Record<string, unknown>).id as string;
    expect((await call(`/v1/transactions/${refundId}`, { method: 'DELETE' })).status).toBe(200);
    expect((await call(`/v1/budgets/${month}/income/${salaryId}`, { method: 'DELETE' })).status).toBe(200);
    expect((await call(`/v1/budgets/${month}/income/${oneOffId}`, { method: 'DELETE' })).status).toBe(200);
    expect((await call(`/v1/budgets/${month}/subpots/${subPotId}`, { method: 'DELETE' })).status).toBe(200);

    // The baseline confirmed no budget existed, so remove the test-created
    // budget after exercising the authenticated API routes. This direct cleanup
    // uses the same user JWT and therefore remains subject to RLS.
    const cleanupClient = createClient(SUPABASE_URL, ANON_KEY, {
      accessToken: async () => userA.token,
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const createdBudgetId = snapshotData.budgetId as string;
    const cleanup = await cleanupClient
      .from('budgets')
      .delete()
      .eq('id', createdBudgetId)
      .eq('owner_user_id', userA.userId);
    expect(cleanup.error, 'clean up the test-created budget through user RLS').toBeNull();

    // 7. Profile trigger created rows for admin-created users.
    if (admin && userB?.userId) {
      const profileB = await admin.from('profiles').select('id').eq('id', userB.userId).maybeSingle();
      expect(profileB.error).toBeNull();
      expect(profileB.data).not.toBeNull();
    }
  }, 120_000);
});
