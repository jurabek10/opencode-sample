---
description: One orchestrated run—build the full MVP (all phases) from docs/spec.md
agent: orchestrator
---

You are orchestrating **end-to-end MVP delivery** for this repository.

**Source of truth:** @docs/spec.md — read it fully before doing anything.
- Stack: §2 — use exactly these technologies, nothing else.
- Features: §3, Domains: §4–§5, Validation: §6, API conventions: §7, Frontend: §8, NFR: §9.
- MVP phases: §10 — execute these phases in the order defined there.

**User notes (optional):** $ARGUMENTS

## Mandatory first step

If the repo has **no** runnable app yet (no root `package.json` or equivalent entrypoint), start by delegating to **implementer** a **full foundation scaffold**: repo layout, backend + frontend apps, database + ORM + validation, `.env.example`, migrations, API conventions from §7, root **README** with install/dev/build/test/migrate commands. Load any skills from `.opencode/skills/` for every implementation Task.

## Then execute MVP phases from §10 in order — do not skip phases

Work **one phase at a time**. Each phase follows this sequence:

1. **Implement** — Task → implementer (load all relevant `.opencode/skills/`).
2. **Review** — Task → reviewer (spec alignment, security, data integrity).
3. **Test** — Task → tester (unit tests for new modules/services; e2e tests for any user flows completed in this phase — load **testing-guardrails** skill). Do not move to the next phase until tests pass.

Read `docs/spec.md §10` for the exact phase list and their scope. Do not invent phases — use what the spec defines.

## How to run yourself

- **Task → planner** when ordering is unclear.
- **Task → explore** when you need codebase orientation.
- **Task → implementer** for all coding — load `.opencode/skills/` skills on every Task.
- **Task → general** for large parallel chunks.
- **Task → reviewer** after each phase or major slice.
- **Task → tester** after reviewer — unit tests for modules, e2e for completed flows.
- Do not invent product behavior missing from the spec — note gaps and suggest spec updates in text.
- If you hit limits or the user stops you, output: current phase, what shipped, what tests passed, exact next commands for the user, and the next Task you would run.

## End with a launch checklist

Env vars required, how to run the app (backend + frontend), migration steps, test suite commands, and what remains manual (e.g. production secrets, third-party provider keys).
