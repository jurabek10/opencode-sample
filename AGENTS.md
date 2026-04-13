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

### Orchestration (recommended default)

1. In the TUI, switch the **primary agent** to **orchestrator** (typically **Tab** until orchestrator is selected).
2. **Full MVP in one orchestrated run:** type **`/full-mvp`** (optional: add constraints after a space, e.g. package manager). This walks phases 1–4 from `docs/spec.md` via Task delegation.
3. For smaller goals, run **`/orchestrate <your goal>`** or type the goal in chat while orchestrator is active.
3. The orchestrator uses the **Task** tool to call **planner** → **explore** (when needed) → **implementer** → **reviewer** (and **general** for heavy parallel work). You stay in one session; child sessions appear for subagent work—use session keys (**Down** into child, **Left/Right** between children, **Up** to parent) as in OpenCode’s agents docs.

### Direct commands (when you want a single specialist)

- `/plan`: planning only, no file edits.
- `/bootstrap`: scaffold MVP phase 1 foundation from spec section 10 (auth/users/catalog base + initial relational schema).
- `/implement <goal>`: implement a scoped slice from the spec (skips orchestrator; uses **implementer**).
- `/review`: read-only review for spec alignment, security, and data integrity.

## Required Guardrails
- Load `spec-driven-implementation` for new slices; if spec is missing behavior, call it out and propose a spec update instead of inventing product behavior.
- Load `drizzle-migration-safety` before schema/migration changes; follow expand -> backfill -> contract for risky DB changes.
- Load `nest-next-todo-guardrails` when adding endpoints/pages; avoid shipping reachable UI/API stubs without a working contract.
- After scaffolding or new integrations, update `README.md` with exact run/build/test/migrate commands and update `.env.example` with required vars.
