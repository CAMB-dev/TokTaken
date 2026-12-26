# TokTaken

**TokTaken** is a centralized, real-time LLM token telemetry and analytics platform designed to receive per-turn and per-request usage data reported by agent harnesses.

## Architecture

This repository is a `pnpm` + `Turborepo` monorepo with strict frontend/backend separation:

- **`apps/web` (`@toktaken/web`)**: Nuxt 4 (`ssr: false` SPA) + `shadcn-vue` + Tailwind CSS v4 + TanStack Query (`@tanstack/vue-query`).
- **`apps/api` (`@toktaken/api`)**: AdonisJS 7 layered REST API + PostgreSQL (Lucid ORM) for control-plane persistence + a pluggable `TelemetryStoreContract` time-series/OLAP subsystem (PostgreSQL / TimescaleDB today, Apache Doris ready).
- **`packages/shared` (`@toktaken/shared`)**: Framework-agnostic domain types, API response envelopes, canonical token telemetry event contracts, and storage-agnostic time-series query specifications.

See [AGENTS.md](./AGENTS.md) for full architectural guidelines, component decomposition rules, backend layering standards, and telemetry storage pluggability rules.

### Documentation

- [`docs/design-system.md`](./docs/design-system.md) — Frontend Material Design 3 visual language, layout, and component guidelines.
- [`docs/telemetry-duration.md`](./docs/telemetry-duration.md) — Turn/request runtime duration collection, `durationMs = 0` exclusion semantics, and single-turn capping rules.

## Quick Start

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Start local PostgreSQL (TimescaleDB-ready PG 17)
pnpm db:up

# 3. Configure environment files
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
pnpm --filter @toktaken/api exec node ace generate:key

# 4. Run database migrations
pnpm db:migrate

# 5. Start API (:3333) and Web (:3000)
pnpm dev
```

## Scripts

- `pnpm dev` — Start all apps concurrently via Turborepo
- `pnpm build` — Build `@toktaken/shared`, `@toktaken/api`, and `@toktaken/web`
- `pnpm typecheck` — Run TypeScript typechecking across the workspace
- `pnpm lint` — Run ESLint across apps
- `pnpm test` — Run unit tests across the workspace
- `pnpm db:up` / `pnpm db:down` — Start/stop local PostgreSQL via Docker Compose
- `pnpm db:migrate` — Apply AdonisJS database migrations
