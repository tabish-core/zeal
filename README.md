# ZEAL

Expo Router mobile application with a Hono API in `api/`.

Read both AGENTS.md files and `../docs/DESIGN.md` before making changes.

## Local development

- `npm start`: start Expo.
- `npm run android` or `npm run ios`: start Expo for the selected platform.
- In `api/`, `npm run dev`: start the local API.

Configuration comes from local environment variables. Keep credentials out of
source control. Never enable live integration tests against production data.

## Source organization

`src/app/` contains only Expo Router routes and layouts. Routes connect domain
hooks in `src/hooks/` to screen implementations in `src/components/`. Both layers
group related files by domain. Components keep static styles in adjacent
`ComponentName.styles.ts` files; related budget sections and the transaction form
share their parent view's stylesheet.

Network, authentication transport, persistence and query-cache helpers live in
`src/services/`, grouped by responsibility. Pure formatting, snapshot conversion
and budget helpers live in `src/utils/`; domain contracts live in `src/types/`.
Redux client state remains in `src/store/`, and server state stays in TanStack
Query hooks. Use `@/` for mobile cross-layer imports and relative paths for
colocated modules.

The Hono entry points remain in `api/src/`. Backend domains live under
`api/src/modules/<domain>/`, with route registration in `*.routes.ts`, request
validation in `*.schema.ts`, and data helpers, presenters and calculations in
focused modules where needed. Shared middleware and infrastructure remain in
`middleware/` and `lib/`. API imports retain explicit `.js` extensions for NodeNext.

## Verification

From this directory:

```text
npx @expo/agent-cli typecheck
npx @expo/agent-cli lint
npm test
```

From `api/`:

```text
npm run typecheck
npm run build
```

Run `npm test` in `api/` with `LIVE_SUPABASE=0` to keep the live integration test
skipped. Native runtime checks require a configured emulator or connected device.
