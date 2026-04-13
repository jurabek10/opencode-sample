# E-Commerce MVP (Phases 1-4)

Monorepo implementation for the MVP delivery plan in `docs/spec.md` (Foundation + Commerce Core + Operations + Growth) using pnpm workspaces.

## Workspace Layout

- `apps/api` — NestJS REST API (`/api/v1/...`) with JWT auth, RBAC baseline, Zod request validation, and consistent JSON errors.
- `apps/web` — Next.js App Router + Tailwind v4 storefront/admin shell pages.
- `packages/db` — Drizzle ORM PostgreSQL schema + migrations.
- `packages/validation` — shared Zod schemas for API + frontend reuse.

## Environment

1. Copy `.env.example` to `.env`
2. Fill values (at minimum `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`)

### Create the database (required)

`DATABASE_URL` points at a database name (the sample uses `opencode_sample`). **That database must exist** in PostgreSQL before `pnpm db:migrate` or any API route that touches the DB.

```bash
# If PostgreSQL is installed locally (examples):
createdb opencode_sample
# or: psql -U postgres -c "CREATE DATABASE opencode_sample;"
```

Then apply migrations:

```bash
pnpm db:migrate
```

If the database is missing, auth and catalog endpoints will return **500** with a generic “Internal server error” in the JSON body.

Additional API env for local browser integration:

- `API_CORS_ORIGINS`: comma-separated allowlist for browser origins (default local web origins)
- `JWT_EXPIRES_IN`: access-token TTL (default `1h`)
- `JWT_REFRESH_EXPIRES_IN`: refresh-token TTL (default `7d`)
- `AUTH_REFRESH_COOKIE_NAME`: refresh cookie key (default `refresh_token`)
- `AUTH_REFRESH_COOKIE_PATH`: refresh cookie path scope (default `/api/v1/auth`)
- `AUTH_REFRESH_COOKIE_DOMAIN`: optional refresh cookie domain
- `AUTH_REFRESH_COOKIE_SECURE`: set `true` in HTTPS environments
- `AUTH_REFRESH_COOKIE_SAME_SITE`: `lax` (default), `strict`, or `none` (requires secure)
- `AUTH_REFRESH_COOKIE_MAX_AGE_MS`: optional explicit cookie max-age override
- `AUTH_RATE_LIMIT_WINDOW_SECONDS`: auth endpoint limiter window (default `60`)
- `AUTH_RATE_LIMIT_MAX`: max requests/IP+route per auth window (default `10`)
- `REQUEST_ID_HEADER`: optional inbound correlation-id header name (default `x-request-id`)
- `ERROR_MONITOR_DSN`: optional error-monitoring hook DSN (when set, server emits monitor hook events)

## Commands

Install dependencies:

```bash
pnpm install
```

Generate Drizzle migration files:

```bash
pnpm db:generate
```

Apply migrations:

```bash
pnpm db:migrate
```

Open [Drizzle Studio](https://orm.drizzle.team/docs/drizzle-kit-studio) (browse/edit data in the browser):

```bash
pnpm db:studio
```

Run API + Web in dev mode:

```bash
pnpm dev
```

Build all workspaces:

```bash
pnpm build
```

Typecheck all workspaces:

```bash
pnpm typecheck
```

Run full checkout/order/payment testing baseline (unit + integration + e2e):

```bash
pnpm test
```

Run API test suites individually:

```bash
pnpm --filter @repo/api test:unit
pnpm --filter @repo/api test:integration
pnpm --filter @repo/api test:e2e
```

## API Notes

- Base path: `/api/v1`
- CORS: configured from `API_CORS_ORIGINS` and supports credentialed browser requests from allowed origins
- Browser session flow:
  - `register`/`login`/`refresh` now set refresh tokens in `HttpOnly` cookies.
  - Web client keeps access tokens in-memory only (no `localStorage`).
  - Protected requests auto-call `POST /api/v1/auth/refresh` on 401 and retry once.
- Error response format:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [],
    "path": "/api/v1/...",
    "timestamp": "2026-01-01T00:00:00.000Z",
    "requestId": "req_123"
  }
}
```

- Observability baseline:
  - Structured JSON request logs (`http_request_completed`) with method/path/status/duration and `requestId`.
  - Correlation id per request (defaults to `x-request-id`, generated when absent), echoed in response headers and error payloads.
  - Optional monitoring hook via `ERROR_MONITOR_DSN` for error event forwarding integration.

- Product listing supports cursor pagination via `cursor` + `limit` query params.
- Growth Phase 4 backend routes added under `/api/v1`:
  - `reviews` (create + product list + vote + moderation)
  - `wishlist` (get/add/remove my items)
  - `promotions` (admin coupon/promotion management + checkout discount validate/apply)
  - `analytics/events` (admin event feed from in-memory analytics hooks)

### Growth Phase 4 endpoint additions

- Reviews
  - `POST /api/v1/reviews/:id/vote` (auth required; up/down vote)
  - `PATCH /api/v1/reviews/:id/moderation` (admin/manager approve or reject)
- Promotions/Coupons (admin/manager)
  - `POST /api/v1/promotions/coupons`
  - `GET /api/v1/promotions/coupons`
  - `PATCH /api/v1/promotions/coupons/:id`
  - `POST /api/v1/promotions`
  - `GET /api/v1/promotions`
  - `PATCH /api/v1/promotions/:id`
- Analytics
  - `GET /api/v1/analytics/events` (cursor pagination)

### Web admin pages

- `/admin/coupons` — create/list/toggle coupons
- `/admin/promotions` — create/list/toggle promotions
- `/admin/analytics` — basic event-log feed (ephemeral in-memory data)
- Auth refresh rotation:
  - `POST /api/v1/auth/refresh` rotates refresh tokens and revokes token families on reuse detection.
  - Refresh endpoint accepts token from `HttpOnly` cookie by default (JSON body token remains optional for non-browser clients).
  - Auth-sensitive endpoints (`register`, `login`, `refresh`) are protected by baseline rate limiting.
