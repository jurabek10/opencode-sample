---
description: One orchestrated run—build the full e-commerce MVP (all phases) from docs/spec.md
agent: orchestrator
---


You are orchestrating **end-to-end MVP delivery** for this repository. Source of truth: @docs/spec.md (stack §2, features §3, domains §4, schema §5, validation §6, API §7, frontend §8, NFR §9, MVP §10).

**User notes (optional):** $ARGUMENTS

## Mandatory first step

If the repo has **no** runnable app yet (no `package.json` / no Nest+Next apps), start by delegating to **implementer** a **full foundation scaffold**: monorepo layout, Nest API + Next App Router + PostgreSQL + Drizzle + Zod + Tailwind v4, `.env.example`, migrations, `/api/v1` conventions, root **README** with install/dev/build/test/migrate commands. Load skills **spec-driven-implementation**, **drizzle-migration-safety**, **nest-next-todo-guardrails** for every implementation Task.

## Then execute MVP §10 in order (do not skip phases)

Work **one phase at a time**. After each phase, delegate to **reviewer** before moving on.

1. **Phase 1 — Foundation:** auth (email/password), users, roles/RBAC baseline, catalog base (categories, products, variants as needed), relational schema per §5, REST + Zod per §6–§7.
2. **Phase 2 — Commerce core:** cart, checkout, orders, payments (idempotent patterns per §7 where applicable).
3. **Phase 3 — Operations:** inventory/warehouses/stock movements, shipments/tracking, admin dashboard for catalog/orders/inventory/users.
4. **Phase 4 — Growth:** reviews, wishlist, promotions/coupons, basic analytics hooks as appropriate.

## How to run yourself

- Use **Task** for **planner** when ordering is unclear; **explore** when you need codebase orientation; **implementer** for all coding; **general** for large parallel chunks; **reviewer** after each phase or major slice.
- Do not invent product behavior missing from the spec—note gaps and suggest spec updates in text.
- If you hit limits or the user stops you, output: current phase, what shipped, exact next commands for the user, and the next Task you would run.

End with a **launch checklist**: env vars, migrations, how to run API + web, and what is still manual (e.g. production secrets, payment provider keys).
