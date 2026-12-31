/**
 * Minimal Supabase client stub used by the API route tests.
 *
 * Records every from()/eq()/write call so tests can assert that queries are
 * scoped to the authenticated user, and resolves configurable fixtures so
 * handlers can be driven through their success and failure paths.
 */

export interface DbStubTableConfig {
  readonly rows: ReadonlyArray<Record<string, unknown>>;
  readonly matchEqualityFilters?: boolean;
  /** Overrides the count returned for count-exact selects on this table. */
  readonly count?: number | null;
  readonly maxRows?: number;
  /** Non-null error simulates a database failure for this table. */
  readonly error?: unknown;
}

export interface DbStubConfig {
  readonly tables?: Readonly<Record<string, DbStubTableConfig>>;
  readonly rpc?: Readonly<Record<string, { readonly data?: unknown; readonly error?: unknown }>>;
}

export interface RecordedFromCall {
  readonly table: string;
  readonly eqs: ReadonlyArray<readonly [string, unknown]>;
  op: 'select' | 'insert' | 'update' | 'delete' | 'upsert';
  payload: unknown;
  ignoreDuplicates?: boolean;
  terminal: 'none' | 'single' | 'maybe';
  range?: readonly [number, number];
}

export interface DbStub {
  readonly client: {
    from: (table: string) => DbChain;
    rpc: (
      name: string,
      params?: Record<string, unknown>,
    ) => Promise<{ readonly data: unknown; readonly error: unknown }>;
  };
  readonly calls: ReadonlyArray<RecordedFromCall>;
  callsFor(table: string): RecordedFromCall[];
}

interface DbChain {
  select: (...args: never[]) => DbChain;
  eq: (column: string, value: unknown) => DbChain;
  order: (...args: never[]) => DbChain;
  range: (from: number, to: number) => DbChain;
  is: (column: string, value: unknown) => DbChain;
  ilike: (column: string, value: unknown) => DbChain;
  in: (column: string, values: readonly unknown[]) => DbChain;
  insert: (payload: unknown) => DbChain;
  update: (payload: unknown) => DbChain;
  upsert: (payload: unknown, options?: { ignoreDuplicates?: boolean }) => DbChain;
  delete: () => DbChain;
  maybeSingle: () => DbChain;
  single: () => DbChain;
  then: (
    onFulfilled?: (value: unknown) => unknown,
    onRejected?: (reason: unknown) => unknown,
  ) => Promise<unknown>;
}

export function createDbStub(config: DbStubConfig = {}): DbStub {
  const calls: RecordedFromCall[] = [];
  const tables = config.tables ?? {};

  const generatedId = (): string =>
    globalThis.crypto?.randomUUID?.() ?? '00000000-0000-4000-8000-000000000000';

  const resolveResult = (call: RecordedFromCall) => {
    const tableConfig = tables[call.table];
    const fixtures = tableConfig?.rows ?? [];
    const rows = tableConfig?.matchEqualityFilters
      ? fixtures.filter((row) => call.eqs.every(([column, value]) => row[column] === value))
      : fixtures;
    const error = tableConfig?.error ?? null;

    if (call.op === 'insert' || call.op === 'upsert') {
      if (call.terminal === 'single' || call.terminal === 'maybe') {
        const payload = (call.payload ?? {}) as Record<string, unknown>;
        if (call.ignoreDuplicates && fixtures.some((row) => row.id === payload.id)) {
          return { data: null, error };
        }
        return {
          data: { id: payload.id ?? generatedId(), ...payload },
          error,
        };
      }
    }

    if (call.terminal === 'single' || call.terminal === 'maybe' || call.op !== 'select') {
      return {
        data: (rows[0] as Record<string, unknown> | undefined) ?? null,
        error,
      };
    }
    const [from, to] = call.range ?? [0, rows.length - 1];
    const maxRows = tableConfig?.maxRows ?? rows.length;
    return {
      data: rows.slice(from, Math.min(to + 1, from + maxRows)),
      error,
      count: tableConfig?.count ?? rows.length,
    };
  };

  const rpc = async (
    name: string,
    params?: Record<string, unknown>,
  ): Promise<{ data: unknown; error: unknown }> => {
    const configured = config.rpc?.[name];
    if (configured) {
      return { data: configured.data ?? null, error: configured.error ?? null };
    }

    if (name === 'get_or_create_private_budget') {
      const budgetError = tables.budgets?.error;
      if (budgetError) return { data: null, error: budgetError };

      const month = params?.target_month;
      const budget = (tables.budgets?.rows ?? []).find(
        (row) => row.month === month,
      );
      if (!budget) {
        return { data: null, error: { message: 'budget not found' } };
      }
      return { data: budget.id, error: null };
    }

    return { data: null, error: { message: `unsupported rpc: ${name}` } };
  };

  const client = {
    from: (table: string): DbChain => {
      const call: RecordedFromCall = {
        table,
        eqs: [],
        op: 'select',
        payload: null,
        terminal: 'none',
      };
      calls.push(call);

      const pass = () => chain;
      const recordEq = (column: string, value: unknown) => {
        (call.eqs as unknown[]).push([column, value]);
        return chain;
      };
      const setOp = (op: RecordedFromCall['op']) => () => {
        call.op = op;
        return chain;
      };
      const setOpPayload = (op: RecordedFromCall['op']) => (payload: unknown) => {
        call.op = op;
        call.payload = payload;
        return chain;
      };

      const chain: DbChain = {
        select: pass,
        order: pass,
        range: (from, to) => {
          call.range = [from, to];
          return chain;
        },
        eq: recordEq,
        is: recordEq,
        ilike: recordEq,
        in: recordEq,
        insert: setOpPayload('insert'),
        update: setOpPayload('update'),
        upsert: (payload, options) => {
          call.ignoreDuplicates = options?.ignoreDuplicates;
          return setOpPayload('upsert')(payload);
        },
        delete: setOp('delete'),
        maybeSingle: () => {
          call.terminal = 'maybe';
          return chain;
        },
        single: () => {
          call.terminal = 'single';
          return chain;
        },
        then: (onFulfilled, onRejected) =>
          Promise.resolve(resolveResult(call)).then(onFulfilled, onRejected),
      };
      return chain;
    },
  };

  return {
    client: { ...client, rpc },
    calls,
    callsFor: (table: string) => calls.filter((call) => call.table === table),
  };
}
