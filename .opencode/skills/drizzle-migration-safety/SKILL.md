---
name: drizzle-migration-safety
description: Safe PostgreSQL schema changes with Drizzle—ordering, reversibility, and data backfills
license: MIT
metadata:
  orm: drizzle
---

## What I do

- Prefer additive migrations first (new nullable columns, new tables) before destructive steps.
- Call out need for backfills, default values, and indexes for foreign keys and list queries.
- Remind to test migrations against a copy of production-like data when possible.

## When to use me

Use before or during any `drizzle-kit` / SQL migration that changes tables used in production paths.

## Checklist

- [ ] Backward-compatible deploy order (expand → migrate data → contract → optional delete).
- [ ] No silent data loss; document breaking changes.
- [ ] Rollback story or feature flags for risky changes.
