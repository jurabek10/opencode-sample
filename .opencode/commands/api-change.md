---
description: Make a backend/API-only change — touches no frontend, no schema migrations
agent: implementer
---

Goal: $ARGUMENTS

You are making a **backend/API-only change**. Load the **api-implementation** skill before starting.

Constraints:
- Touch only backend files: modules, controllers, services, route handlers, middleware, guards, DTOs, Zod schemas.
- Do **not** modify frontend files, UI components, or pages.
- Do **not** run database schema migrations unless explicitly asked — scope that to `/db-change` instead.
- Follow API conventions in `docs/spec.md §7` (versioned routes, error format, pagination, idempotency).
- Follow validation strategy in `docs/spec.md §6`.

Steps:
1. Load the **api-implementation** skill.
2. Explore the relevant backend module to understand existing patterns before editing.
3. Make the change — keep it to one module or vertical slice.
4. Summarize: endpoints added/changed, request/response shapes, validation rules applied, any follow-up tasks.
