# Project Cheatsheet

Quick commands for running the monorepo (API + Web + DB).

## 1) First-time setup

```bash
pnpm install
cp .env.example .env
```

Set at least these in `.env`:
- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_REFRESH_SECRET`
- `NEXT_PUBLIC_API_URL` (default: `http://localhost:3001`)

## 2) Database migrations

Generate migration files after schema changes:

```bash
pnpm db:generate
```

Apply migrations:

```bash
pnpm db:migrate
```

## 3) Run apps (dev)

Run **API + Web together**:

```bash
pnpm dev
```

Default URLs:
- Web: `http://localhost:3000`
- API: `http://localhost:3001/api/v1`

## 4) Run only backend

```bash
pnpm --filter @repo/api dev
```

Build backend:

```bash
pnpm --filter @repo/api build
```

## 5) Run only frontend

```bash
pnpm --filter @repo/web dev
```

Build frontend:

```bash
pnpm --filter @repo/web build
```

## 6) Quality checks

Run all tests:

```bash
pnpm test
```

Run typechecks:

```bash
pnpm typecheck
```

Run full build:

```bash
pnpm build
```

## 7) API test suites (backend only)

```bash
pnpm --filter @repo/api test:unit
pnpm --filter @repo/api test:integration
pnpm --filter @repo/api test:e2e
```
