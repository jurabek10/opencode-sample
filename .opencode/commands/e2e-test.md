---
description: Write and run e2e tests for a complete user flow (checkout, order lifecycle, auth, etc.)
agent: tester
---

Flow to test: $ARGUMENTS

You are writing **e2e tests** for the specified user flow. Load the **testing-guardrails** skill first.

Scope:
- Read `docs/spec.md §9` — the NFR testing section defines which flows must have e2e coverage (checkout and order lifecycle are mandatory minimums).
- Each test must be fully independent: seed its own data, clean up after itself.
- Use a real test database — do not mock the DB layer in e2e tests.
- Assert on final observable state (HTTP response codes, response bodies, DB records where appropriate).

Test the full flow end-to-end:
1. Setup — create necessary preconditions (user, products, cart, etc.).
2. Execute — run the user actions in sequence.
3. Assert — verify the outcome matches `docs/spec.md` behaviour.
4. Teardown — clean up seeded data.

Do **not** modify production source files. If you find a bug, report it with reproduction steps — do not fix it here.

After running tests, report: flows covered, assertions made, pass/fail, and which flows from the spec still lack e2e coverage.
