/**
 * Live Supabase probe. Prints only statuses, row counts and booleans —
 * never tokens, user emails, or financial payloads.
 *
 * Usage: node scripts/live-probe.mjs
 */
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

function readEnv(path) {
  const out = {};
  try {
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const pair = line.split('=', 2);
      if (pair.length === 2 && pair[0].trim()) out[pair[0].trim()] = pair[1].trim();
    }
  } catch {
    /* file may not exist */
  }
  return out;
}

const apiEnv = readEnv(new URL('../.env', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const mobileEnv = readEnv(
  new URL('../../.env.local', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
);

const SUPABASE_URL = apiEnv.SUPABASE_URL ?? mobileEnv.EXPO_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = apiEnv.SUPABASE_SERVICE_ROLE_KEY;
const ANON_KEY = apiEnv.SUPABASE_ANON_KEY ?? mobileEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY;

function looksLikePlaceholder(value) {
  return value.includes('<') || value.includes('your-') || value.length < 80;
}

console.log(JSON.stringify({
  probe: 'env',
  urlConfigured: Boolean(SUPABASE_URL),
  urlLooksPlaceholder: looksLikePlaceholder(SUPABASE_URL),
  anonKeyConfigured: Boolean(ANON_KEY),
  anonKeyLooksPlaceholder: looksLikePlaceholder(ANON_KEY),
  anonKeyLength: ANON_KEY.length,
  serviceKeyConfigured: Boolean(SERVICE_KEY),
  serviceKeyLooksPlaceholder: looksLikePlaceholder(SERVICE_KEY),
  serviceKeyLength: SERVICE_KEY.length,
}));

if (!SUPABASE_URL || !SERVICE_KEY || !ANON_KEY) {
  console.error('probe aborted: missing url/anon/service env');
  process.exit(2);
}

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function restCount(table, authorization) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=id&limit=1000`, {
    headers: {
      apikey: ANON_KEY,
      authorization,
      prefer: 'count=exact',
      accept: 'application/json',
    },
  });
  const text = await response.text();
  let rowCount = null;
  let restErrorCode = null;
  let restErrorMessage = null;
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) rowCount = parsed.length;
    else if (parsed && typeof parsed === 'object') restErrorCode = parsed.code ?? parsed.message ?? null;
  } catch {
    /* non-json body */
  }
  return {
    status: response.status,
    contentRangeHeader: response.headers.get('content-range'),
    parsedRows: rowCount,
    restErrorCode,
    restErrorMessage,
    restBodyPrefix: text.slice(0, 200),
  };
}

async function adminCount(table) {
  const { count, error } = await admin.from(table).select('id', { count: 'exact', head: true });
  return {
    count: count ?? null,
    error: error ? { code: error.code ?? null, message: error.message ?? null } : null,
  };
}

const tables = [
  'profiles',
  'households',
  'household_members',
  'budgets',
  'budget_income_entries',
  'budget_buckets',
  'budget_sub_pots',
  'transactions',
];

const results = {};
for (const table of tables) {
  results[table] = {
    admin: await adminCount(table),
    anonBearer: await restCount(table, `Bearer ${ANON_KEY}`),
  };
}

// Verify the profiles trigger path with a throwaway confirmed user, then sign in
// with the anon key to obtain a real user JWT for authenticated-role probing.
const stamp = Date.now();
const emailA = `zeal-live-a-${stamp}@example.test`;
const password = `ZealLive-${stamp}-Aa9!`;
const created = await admin.auth.admin.createUser({
  email: emailA,
  password,
  email_confirm: true,
});

let userJwt = null;
if (created.error || !created.data?.user) {
  results.testUser = {
    created: false,
    code: created.error?.code ?? null,
    message: created.error?.message ?? null,
  };
} else {
  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const session = await userClient.auth.signInWithPassword({ email: emailA, password });
  userJwt = session.data?.session?.access_token ?? null;

  const profileRow = await admin
    .from('profiles')
    .select('id')
    .eq('id', created.data.user.id)
    .maybeSingle();

  results.testUser = {
    created: true,
    signInObtainedJwt: Boolean(userJwt),
    profileRowCreatedByTrigger: Boolean(profileRow.data),
  };
}

if (userJwt) {
  for (const table of ['transactions', 'budgets', 'budget_income_entries', 'budget_sub_pots']) {
    results[table].authenticatedBearer = await restCount(table, `Bearer ${userJwt}`);
  }
}

// Cross-tenant visibility signal: if the authenticated bearer sees the same
// total row count as the service role on a table containing other users'
// rows, RLS is not constraining reads.
results.rlsInference = {
  note: 'authenticated total == admin total on populated tables implies reads are unconstrained',
  transactionsAdminTotal: results.transactions.admin.count,
};

console.log(JSON.stringify(results, null, 2));
