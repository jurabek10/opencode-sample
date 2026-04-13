---
description: Make a frontend/UI-only change — touches no backend, no schema, no API routes
agent: implementer
---

Goal: $ARGUMENTS

You are making a **frontend/UI-only change**. Load the **ui-implementation** skill before starting.

Constraints:
- Touch only frontend files (components, pages, styles, layout, client-side state).
- Do **not** modify backend files, API routes, database schema, or migrations.
- Use the UI framework and design system defined in `docs/spec.md §2` and §8.
- Match existing component structure, naming, and file colocation patterns.

Steps:
1. Load the **ui-implementation** skill.
2. Explore the relevant frontend files to understand existing patterns before editing.
3. Make the change incrementally — one component or page at a time.
4. Summarize: files changed, what the user should verify visually, any follow-up tasks.
