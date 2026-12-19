# Policy desk · instructions for future contributors

## Product goal

Given an employee and a calendar date, return all eligible policies with enough evidence for HR to explain each decision. Preserve historical answers when a later change takes effect. Keep the prototype runnable locally with Bun, Hono and synthetic data. A change is complete when it is understandable in the admin UI, reproducible through the API and protected by tests.

## File ownership and design rationale

| Path | Responsibility and reason | Check when changing |
| --- | --- | --- |
| src/types.ts | Shared contracts for dated facts, discriminated conditions, recursive evidence and rule versions. Typed operators make mistakes visible at compile time. | Update matcher, scoring and tests together for every new operator. External JSON still needs validation. |
| src/facts.ts | Pure attribute lookup. Choose the latest validFrom at or before the query, regardless of input order. Filtering makes the initial implementation easy to inspect. | Preserve undefined before first record. Never sort the caller's array in place. Reject duplicate effective keys on write. |
| src/data.ts | Phase 1 and 2 sample facts, reusable predicates and rule fixtures. Keep boundary dates stable so examples remain reproducible. | Check July 1 relocation, both r5 versions and incomplete e3 data. |
| src/rules.ts | Interpret exactly one condition tree or dated rule at a time. Return evidence for every branch. | Preserve missing-data handling under NOT, OR with known matches, calendar anniversaries and depth limits. No policy selection here. |
| src/catalog.ts | Company configuration, employee roster, category modes, tasks, additional defaults and overrides. Combines with data.ts to form the full catalog. | Every policy reference must resolve. Add dates, owner and reason for grants. Use unique IDs and non-overlapping rule versions. |
| src/resolver.ts | Pure employee/date decision. Enforce active employment, rank winners, collect losing evidence, deduplicate grants, flag uncovered mandatory categories and derive onboarding tasks. | Test ordering independent of array order. ONE groups by category. MANY groups by policy. Do not silently break ties by insertion order. |
| src/diff.ts | Compare two resolutions by policy ID. Separate a different winning source from an entitlement being granted or removed. | A source-only change must never trigger deprovisioning. |
| src/app.ts | Hono route factory. Own session records, API validation, preview, revision guard and append-only session audit. A fresh factory isolates each test. | Preview must be side-effect free. Apply must recompute, reject stale writes and record the reason. No asynchronous gap between revision check and mutation. |
| src/server.ts | Bind the API to loopback and select PORT. Keeping startup separate lets tests call the app without a listener. | Do not expose this unauthenticated demo to a network. |
| public/index.html | Admin controls, effective-date selection, winning explanations, preview before apply, employee checklist, history and rules. Single-page HTML avoids a build step. | Escape all dynamic HTML. Clear stale previews. Verify keyboard use, narrow screens, unknown facts and errors. Never duplicate resolution logic in the UI. |
| tests/facts.test.ts | Lookup regression tests across people, dates and missing fields. | Add out-of-order and boundary cases for lookup changes. |
| tests/conditions.test.ts | Check fixture shapes and nesting. | These tests do not prove matching behavior. Add semantic cases in rules.test.ts. |
| tests/rules.test.ts | Matcher, dates, tenure, missing values and recursion. | Include true, false and unknown for changed operators. |
| tests/resolver.test.ts | End-to-end domain and HTTP regressions including simultaneous writes. | Exercise overrides, ties, deduplication, stale revisions and history. |
| package.json | Runtime dependency and start/check/test scripts. | Keep one-command startup. Justify new dependencies. |
| bun.lock | Generated reproducible dependency versions. | Regenerate with Bun after dependency edits. Never manually patch checksums. |
| tsconfig.json | Strict no-emit type checks for source and tests. | Keep strict mode. Runtime tests alone do not catch type errors. |
| .gitignore | Exclude installed packages, environment files and logs. | Keep credentials, local recordings and HR exports outside version control. |
| README.md | Reviewer entry point, setup, examples, time disclosure and video links. | Verify commands from a clean checkout. Preserve real author and submission information. |
| docs/DESIGN.md | HLD, LLD, diagram, reconciliation and trade-offs. | Keep within the five-page brief. Label proposed infrastructure clearly. |
| AGENTS.md | Maintenance map for future contributors. | Update this table whenever responsibilities move or files are introduced. |

## Decision rules

1. Treat YYYY-MM-DD as a calendar date. Start is inclusive, end exclusive. Calculate completed years as of the requested date.
2. Eligibility requires positive evidence. Missing records never become an entitlement through negation. Surface uncertainty to HR even when a known OR branch succeeds.
3. For competing grants use manual, priority, specificity, earliest start, then source ID. Keep losers and explain the winner. Specificity is a heuristic. Test any ranking change on a fixed fixture before adopting it.
4. This demo computes on read. Changes and audit events live in one process. Never claim durable history or production-grade authentication. Keep synthetic data in demos.
5. Preserve the user's Git history. Leave commits and pushes to the owner unless explicitly asked. Do not publish recordings, change visibility or alter remotes as part of a code change.

## How to extend safely

- **New policy** — add a category mode if needed, a unique catalog entry, a versioned rule and a fixture. Check an eligible person, an ineligible person and a conflict.
- **New operator** — define its TypeScript shape, runtime bounds, missing-data semantics, scoring and explanatory evidence. Add a compound condition test under NOT and OR.
- **Rule editor** — start with a validated predicate builder. Preview affected employees under old and new versions. End the old interval and append its successor atomically. Capture actor and reason. Never accept executable code.
- **Persistence** — implement the schema in docs/DESIGN.md behind the route factory. Use scoped authorization, per-employee revisions, transactional audit and idempotent event delivery before enabling real data.
- **Scale** — benchmark 10,000 employees and 100 policies against the current resolver before changing storage. Index facts by employee and attribute, binary-search dates, then compare output including explanations against the reference. Record hardware and percentiles. No such benchmark is included here.

## Definition of done

Run `bun install --frozen-lockfile`, `bun run check` and `bun test`. Start with `bun run start` and repeat the README walkthrough from a fresh process. Check that a transfer preview leaves History unchanged, applying once creates one audit event, and querying the day before returns the old department. Update the documented limitations and API contract if behavior changes.
