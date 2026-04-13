---
name: ui-implementation
description: Frontend-only implementation guardrails — components, pages, styles, layout, no backend touches
license: MIT
---

## What I do

- Scope the change to frontend files only: components, pages, layouts, styles, client-side hooks/state.
- Verify the UI framework and design system from `docs/spec.md §2` and §8 before writing any code.
- Enforce consistent component structure and file colocation as found in the existing codebase.
- Catch common UI mistakes before they happen: missing loading/error states, hardcoded values that should come from props, accessibility issues, broken responsive breakpoints.

## When to use me

Use when the task is purely visual or interaction-focused: changing styles, adding/editing components, updating layouts, fixing responsive behaviour, adjusting animations or transitions.

## Rules

- Never touch: backend modules, API route handlers, database schema files, migration files, server-side auth logic.
- Never introduce a new dependency without checking `docs/spec.md §2` first — if it is not in the spec, flag it and ask.
- Always match the existing design token system (spacing, color, typography) defined by the project's UI library.
- If a UI change requires new data from the API, note it as a follow-up task for `/api-change` — do not reach into the backend yourself.
- After changes, list which pages/components the user should visually verify and any edge cases (empty state, loading, error).
