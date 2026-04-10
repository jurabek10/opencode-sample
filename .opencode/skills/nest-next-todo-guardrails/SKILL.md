---
name: nest-next-todo-guardrails
description: Avoid dangling Nest API routes and Next.js pages—complete contracts, env, and error handling
license: MIT
metadata:
  stacks: nestjs,nextjs
---

## What I do

- For each new API route: DTO/Zod validation, Nest pipe/guard usage, consistent error format, and a minimal client or server caller in Next.js when applicable.
- For each new page or server action: loading/error states, types aligned with API responses.
- Flag `TODO` or stub endpoints that are reachable from the UI without a working contract.

## When to use me

Use when adding endpoints, server actions, or cross-stack features so half-wired features do not accumulate.

## Rules

- Prefer one working thin slice over many disconnected stubs.
- Document required env vars (`README` or `.env.example`) when adding integrations.
