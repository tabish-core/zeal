# ZEAL refactoring plan

Run each step as a separate change from the repository root, the `zeal` directory containing `package.json`. Each target list includes new files and is the full source-file scope for that step.

## Entry points and baseline

- Expo starts at `expo-router/entry`. `src/app/_layout.tsx` mounts providers, hydrates the budget, subscribes to auth, and chooses between the auth stack and the platform-specific tabs. `src/components/dashboard/DashboardScreen.tsx` is the Overview route, and `src/app/(auth)/_layout.tsx` defines the auth stack. Route code reaches Redux through `src/store/`, server reads through `src/hooks/` and `src/services/`, and UI through `src/components/`.
- `api/src/index.ts` exports the Hono app for deployment. `api/src/server.ts` serves the same app locally, and `api/src/app.ts` registers middleware and the `/v1` routers. Those routers use `api/src/lib/` and Supabase. Schema changes live under `api/supabase/migrations/`.
- The inspected working tree passed TypeScript checks for both packages and ESLint for `src/`. The app suite passed 19 tests, and the API suite passed 34 with its opt-in live test skipped. The baseline did not include native device smoke checks.

## Verification for every step

Run the commands under **Verification Command** from the repository root in PowerShell. Run commands in order and stop on the first failure. The Expo steps use the app's prescribed typecheck and lint commands. The API step also compiles the API and runs its suite with live Supabase disabled. Use the listed smoke checks to verify the affected flows in the same environment used for the baseline. Keep existing paths, request and response contracts, query keys, state transitions, and visible UI behavior throughout.

## Steps

1. **Separate the budget snapshot mapper from HTTP calls**
   - **Target Files** · `src/services/budget/budgetApiService.ts`, `src/utils/budget/budgetSnapshotMapper.ts` (new).
   - **Exact Change** · Move `BudgetRemoteSnapshot`, the wire snapshot types, and `mapSnapshot` into the mapper module. Re-export `BudgetRemoteSnapshot` from `budgetApi.ts` for current consumers. Leave the mock snapshot and request functions in `budgetApi.ts`. Preserve bucket and sub-pot ordering, the flattened fields, and the integer-pence values.
   - **Verification Command** · `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`, `npm.cmd test`.

2. **Isolate parsing of saved budget data**
   - **Target Files** · `src/services/budget/budgetPersistenceService.ts`, `src/utils/budget/budgetSnapshotParser.ts` (new).
   - **Exact Change** · Move `parsePersistedBudget` and its validation helpers into the parser module. Import and re-export the parser from `budgetPersistence.ts`. Keep platform checks, the `zeal.budget.v1` key, reads, writes, and error messages in the persistence module. Preserve version checks, numeric bounds, trimming, and the `null` result for malformed data.
   - **Verification Command** · `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`, `npm.cmd test`. On web, reload with an existing v1 snapshot and check recovery with malformed data in a disposable browser profile.

3. **Separate the goal response mapper from the Hono router**
   - **Target Files** · `api/src/modules/goals/goals.routes.ts`, `api/src/modules/goals/goalPresenter.ts` (new).
   - **Exact Change** · Move `presentGoal` and its `GoalRow` and `ContributionRow` types into `goalPresenter.ts`. Use type imports in the router where the existing handlers still need row types. Keep progress calculation in `goalProgress.ts` and preserve response fields, numeric conversions, and handler call sites.
   - **Verification Command** · `npm.cmd --prefix api run typecheck`, `npm.cmd --prefix api run build`, then `$env:LIVE_SUPABASE = '0'; npm.cmd --prefix api test` in a dedicated shell. Run `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`, and `npm.cmd test` for the consumer.

4. **Unwrap successful goal and debt responses in one service**
   - **Target Files** · `src/services/api/apiClient.ts`, `src/services/goals/goalsService.ts`, `src/services/debts/debtsService.ts`.
   - **Exact Change** · Add a typed `apiFetchData<T>(path, options)` wrapper that calls `apiFetch` and returns `.data`. Replace the two private `request` helpers and their envelope types with calls to this wrapper. Keep the endpoint functions' signatures, serialized bodies, methods, URL strings, and access tokens. Leave status handling in `apiFetch`.
   - **Verification Command** · `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`, `npm.cmd test`, `npx @expo/agent-cli smoke --android`. Open the Goals and Debts list and detail views and verify a successful write and a failed write in each domain.

5. **Give Activity pagination its own query module**
   - **Target Files** · `src/hooks/transactions/useTransactionsQuery.ts`, `src/hooks/transactions/useTransactionsInfiniteQuery.ts` (new), `src/components/transactions/ActivityScreen.tsx`.
   - **Exact Change** · Move `useTransactionsInfiniteQuery` and its imports to the new module. Update the Activity import. Keep the fixed-page hook in its current file for Overview. Preserve both query key arrays, the initial offset, the next-page calculation, and all fetch defaults.
   - **Verification Command** · `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`, `npm.cmd test`, `npx @expo/agent-cli smoke --android`. Check Overview's recent transactions and Activity's filters and second page.

6. **Move transaction read branching from the hooks into the service**
   - **Target Files** · `src/services/transactions/transactionsService.ts`, `src/hooks/transactions/useTransactionsQuery.ts`, `src/hooks/transactions/useTransactionsInfiniteQuery.ts`.
   - **Exact Change** · Add a service function for hook-driven transaction reads. Pass it the same config values that the hooks currently capture at render time. Move the mock-page response, the missing-base-URL `ApiError`, and token lookup into that function in their existing order, then delegate to `fetchTransactions`. Keep the hooks responsible for keys and pagination, and keep the existing `fetchTransactions` signature and request behavior for other callers.
   - **Verification Command** · `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`, `npm.cmd test`, `npx @expo/agent-cli smoke --android`. Check mock pages, missing API configuration, retry, and signed-in pagination.

7. **Move the Overview budget query out of the route**
   - **Target Files** · `src/components/dashboard/DashboardScreen.tsx`, `src/hooks/dashboard/useDashboardBudgetQuery.ts` (new).
   - **Exact Change** · Move the inline `useQuery` call into `useDashboardBudgetQuery(month)`, including token lookup and delegation to `fetchBudgetSnapshot`. Keep `['dashboard-budget', month]`, the existing options and return object, and the Overview handler's parallel refetches after transaction creation.
   - **Verification Command** · `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`, `npm.cmd test`, `npx @expo/agent-cli smoke --android`. Change months, retry a failed load, and confirm that adding a transaction refreshes both Overview sections.

8. **Move budget hydration into a dedicated hook**
   - **Target Files** · `src/app/_layout.tsx`, `src/hooks/budget/useBudgetHydration.ts` (new).
   - **Exact Change** · Move the effect from `BudgetHydrator` into `useBudgetHydration`. Keep the existing `BudgetHydrator` wrapper and its position in the provider tree. Preserve the initial load and dispatch before subscribing, the `hydrated` check before saving, the v1 snapshot fields, and unsubscribe on cleanup.
   - **Verification Command** · `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`, `npm.cmd test`, `npx @expo/agent-cli smoke --android`. On web, verify a reload restores saved edits and the recovery action still clears the recovery state.

9. **Separate budget screen orchestration from rendering**
   - **Target Files** · `src/components/budget/BudgetScreen.tsx`, `src/hooks/budget/useBudgetManagement.ts` (new).
   - **Exact Change** · Move month and form state, effects, derived values, and income, split, and sub-pot handlers into `useBudgetManagement`. Return the current render flags, recovery and retry actions, and typed props for `BudgetManagementView`. Keep route markup and styles in `budget.tsx`. Preserve the current effect order, draft resets on month change, confirmation timing, per-form request ID lifetime, and local and remote write paths. Read `../docs/DESIGN.md` before extracting UI-related code.
   - **Verification Command** · `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`, `npm.cmd test`, `npx @expo/agent-cli smoke --android`, `npx @expo/agent-cli smoke --ios`. Compare loading, recovery, retry, and save-error paths. Exercise month changes and budget edits in mock and real API modes with test data. Check the existing layout on notched iOS and Android gesture navigation.

10. **Isolate the root route guard's redirect rules**
    - **Target Files** · `src/app/_layout.tsx`, `src/utils/resolveAuthRedirect.ts` (new).
    - **Exact Change** · Obtain approval under the top-level navigation rule in `AGENTS.md` before implementing this step. Extract the redirect decision from the `RouteGuard` effect into a pure function of auth status, onboarding completion, recovery status, and the first two route segments. Keep the effect and its dependencies, `router.replace`, the render-time `Redirect`, and the loading view, auth stack, and tabs in the layout. Preserve condition priority and the reset-password exception.
    - **Verification Command** · `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`, `npm.cmd test`, `npx @expo/agent-cli smoke --android`, `npx @expo/agent-cli smoke --ios`. Check signed-out launch and deep links, incomplete and completed onboarding, sign-out, and password recovery.
