---
name: api-implementation
description: Backend/API-only implementation guardrails — routes, services, validation, no frontend or schema migration touches
license: MIT
---

## What I do

- Scope the change to backend files only: modules, controllers, services, middleware, guards, DTOs, Zod/validation schemas.
- Verify the API conventions from `docs/spec.md §7` before writing any route: versioned paths (`/api/v1/...`), consistent error shape, cursor pagination for lists, idempotency for payment/checkout endpoints.
- Enforce the validation strategy from `docs/spec.md §6` — shared Zod schemas, strict enum/numeric constraints.
- Check domain alignment: the module being changed should map to a domain in `docs/spec.md §4`.

## When to use me

Use when the task is backend-focused: adding or editing endpoints, writing service logic, adding guards/middleware, updating DTOs or Zod schemas, fixing API response shapes.

## Rules

- Never touch: frontend components, pages, or styles.
- Never add database schema changes or migrations — scope those to a `/db-change` task with the **drizzle-migration-safety** skill.
- Always wire up Zod validation on new inputs — never accept raw unvalidated request bodies.
- Always apply RBAC guards where the spec defines access control (§3 role definitions).
- If an API change requires a UI update to consume it, note it as a follow-up task for `/ui-change`.
- After changes, list: new/changed endpoints, HTTP method + path, request shape, response shape, auth requirement.
