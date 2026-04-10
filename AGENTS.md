# AGENTS

## Repo State
- Repo is docs/automation only right now: `docs/spec.md`, `.opencode/*`, `opencode.json`, `AGENTS.md`.
- No runnable project/tooling config exists yet (`package.json`, lockfiles, CI workflows, lint/test/typecheck configs are absent).
- Do not guess commands like `npm test`/`pnpm lint` until scaffolding adds scripts.

## Sources of Truth
- Product and architecture baseline: `docs/spec.md`.
- OpenCode workflow rules: `.opencode/commands/*.md` and `.opencode/skills/*/SKILL.md`.
- Treat NestJS + Next.js + PostgreSQL + Drizzle + Zod + Tailwind v4 in the spec as target architecture until code exists.

## OpenCode Workflow
- `/plan`: planning only, no file edits.
- `/bootstrap`: scaffold MVP phase 1 foundation from spec section 10 (auth/users/catalog base + initial relational schema).
- `/implement <goal>`: implement a scoped slice from the spec.
- `/review`: read-only review for spec alignment, security, and data integrity.

## Required Guardrails
- Load `spec-driven-implementation` for new slices; if spec is missing behavior, call it out and propose a spec update instead of inventing product behavior.
- Load `drizzle-migration-safety` before schema/migration changes; follow expand -> backfill -> contract for risky DB changes.
- Load `nest-next-todo-guardrails` when adding endpoints/pages; avoid shipping reachable UI/API stubs without a working contract.
- After scaffolding or new integrations, update `README.md` with exact run/build/test/migrate commands and update `.env.example` with required vars.
