---
description: Implement a feature slice per docs/spec.md using the implementer agent
agent: implementer
---


Goal: $ARGUMENTS

Use @docs/spec.md as the source of truth.

1. Load the **spec-driven-implementation** skill and scope the slice.
2. If touching the database schema, load **drizzle-migration-safety** before migrations.
3. Load **nest-next-todo-guardrails** to keep API and frontend wiring complete.
4. Implement incrementally and summarize files touched and follow-up tasks.
