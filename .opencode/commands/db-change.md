---
description: Make a database schema change — alter tables, add columns, create new entities, run migrations safely
agent: implementer
---

Goal: $ARGUMENTS

You are making a **database schema change**. Load the **drizzle-migration-safety** skill before touching any schema file.

Constraints:
- Load **drizzle-migration-safety** first — do not skip it, even for "simple" changes.
- Align the schema change with the entity definitions in `docs/spec.md §5`.
- Do **not** modify frontend files or unrelated backend logic.
- Do **not** run destructive migrations (drop columns, drop tables) without explicitly flagging the data-loss risk to the user first.

Steps:
1. Load the **drizzle-migration-safety** skill.
2. Read the relevant entity definitions in `docs/spec.md §5`.
3. Explore existing schema files to understand current table shapes and relations.
4. Make the schema change incrementally — one entity or relation at a time.
5. Generate the migration file. Do not apply it automatically — tell the user the exact command to run.
6. Identify downstream impacts: which API DTOs, Zod schemas, or service queries need updating after this migration.
7. Summarize: tables/columns changed, migration filename, the run command, and follow-up tasks for `/api-change` or `/ui-change` if needed.
