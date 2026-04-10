---
name: spec-driven-implementation
description: Implement features strictly from docs/spec.md with phased delivery and acceptance checks
license: MIT
metadata:
  stack: nest-next-drizzle
---

## What I do

- Map the user’s request to sections of `docs/spec.md` (domains, entities, API conventions).
- Propose an implementation order: shared types/schemas → backend module → DB (Drizzle) → API routes → frontend → tests.
- List acceptance checks (e.g. validation errors, pagination, RBAC) before writing code.

## When to use me

Use when starting a new feature or vertical slice, or when scope might drift from the product spec.

## Rules

- If the spec does not cover a case, flag it and suggest a spec addition instead of inventing product behavior.
- Keep REST versioning and error-shape conventions from the spec unless explicitly overridden.
