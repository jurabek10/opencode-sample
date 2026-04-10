---
description: Scaffold the full stack from MVP phase 1 in docs/spec.md (Nest + Next + DB + Drizzle + Zod + Tailwind v4)
agent: implementer
---


You are bootstrapping the application from @docs/spec.md **MVP §10 phase 1 — Foundation** (auth, users, catalog base, relational schema).

1. Load skills: **spec-driven-implementation**, **drizzle-migration-safety**, **nest-next-todo-guardrails**.
2. Create a maintainable repo layout (monorepo with `apps/api` + `apps/web`, or an equivalent structure you document). Use the stack in §2 of the spec.
3. Add PostgreSQL + Drizzle with an initial schema aligned with §5 core entities needed for phase 1 (users/roles, catalog basics). Generate migrations safely.
4. NestJS: modular REST API under `/api/v1`, global validation with Zod, consistent error format per §7.
5. Next.js: App Router, Tailwind v4, minimal health/home that proves the toolchain.
6. Add root **README.md** with exact install, dev, build, test, and DB/migrate commands (required for future agents).
7. Add `.env.example` for DATABASE_URL and other required vars.

Extra goal from user: $ARGUMENTS

Work in small commits or clear steps; summarize what was created and the next command to run locally.
