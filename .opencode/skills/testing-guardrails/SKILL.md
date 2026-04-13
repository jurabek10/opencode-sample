---
name: testing-guardrails
description: Testing scope and quality guardrails — prevents production code edits, enforces coverage strategy, and distinguishes unit from e2e rules
license: MIT
---

## What I do

- Establish which test type applies (unit vs e2e) and enforce the correct rules for each.
- Verify the test framework already in the project — do not install a new one.
- Check `docs/spec.md §9` for mandated coverage areas before deciding what to test.
- Catch common testing mistakes before they happen: leaking state between tests, mocking the DB in e2e, hitting real APIs in unit tests, testing implementation details instead of behaviour.

## When to use me

Load me at the start of any `/unit-test` or `/e2e-test` task, and whenever the orchestrator delegates a testing slice to the tester agent.

## Unit test rules

- Isolate: mock every external dependency (DB, HTTP clients, queue, email, third-party SDKs).
- Assert on return values and thrown errors — not on internal implementation details.
- One logical assertion per test where possible; group related assertions into a single `it` block.
- Test file lives next to the source file it covers.
- Coverage targets per `docs/spec.md §9` — flag if a changed module has no test file at all.

## E2E test rules

- Never mock the database — use a dedicated test database seeded fresh per test.
- Each test is fully independent: seeds its own preconditions, cleans up after itself.
- Assert on observable outcomes: HTTP status codes, response body shape, final DB state.
- Mandatory flows to cover (from `docs/spec.md §9`): checkout flow, order lifecycle. Flag if these are missing.
- Do not call internal service methods directly — only interact through the public API (HTTP or browser).

## Hard rules (both types)

- Never edit production source files. If a bug is discovered, report it with a clear reproduction — do not patch it.
- Never introduce a new test runner, assertion library, or test utility without flagging it first.
- After running tests, always report: total passed / failed / skipped, which behaviours are now covered, and what gaps remain.
