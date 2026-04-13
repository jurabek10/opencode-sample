---
description: Write and run unit tests for a specific module, service, or function
agent: tester
---

Target: $ARGUMENTS

You are writing **unit tests** for the specified target. Load the **testing-guardrails** skill first.

Scope:
- Identify the file(s) to test from the argument. If unclear, explore the codebase to find the relevant unit.
- Cover: happy path, validation errors, edge cases, and all error branches.
- Mock all external dependencies (DB, HTTP, third-party services).
- Place test files next to their source following the existing project convention.

Do **not** modify production source files. If you find a bug, report it — do not fix it here.

After running tests, report: how many passed/failed/skipped, what is now covered, and what gaps remain.
