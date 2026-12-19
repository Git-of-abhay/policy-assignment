# Employee policy assignments

## 1. Architecture and user flow

The system answers a dated question for one or more employees. An HR admin selects an employee and a date. The UI displays the selected policies, the evidence behind each decision and any missing facts. A proposed transfer uses a temporary copy of employee history. Saving records the reason and the policy changes. A later request recomputes the answer from the updated history.

```mermaid
flowchart TD
  UI[Admin UI] --> API[Hono API]
  API --> R[Policy resolver]
  C[Versioned rules and overrides] --> R
  R --> M[Recursive matcher]
  M --> F[Historical facts]
  API --> D[Compare two resolutions]
  D --> P[Preview]
  P --> S[Apply with revision check]
  S --> F
  S --> A[Audit log]
```

**Company setup.** HR defines categories, whether each permits one or many policies, eligible policies and prioritized rules. The prototype reads these from TypeScript fixtures. Production setup would include a guided rule builder, coverage checks and a simulation showing affected people before publishing a version.

**Onboarding.** A new employee's start date anchors a 30-day task list. HR reviews missing attributes, assignment reasons and excluded rules before confirming. The employee should receive a readable list of additions and removals, effective dates and a route to request corrections. The UI demonstrates tasks and preview. Checkmarks are temporary and messages are not sent.

## 2. Decision logic

- Use ISO calendar dates. Each attribute takes the latest record whose start is on or before the request. Employment must be active. A rule is valid on [start, end). The same rule ID can have successive versions. Simultaneously active versions cause an error.
- Equality, membership, AND, OR, NOT and completed tenure produce an explanation tree. Check every branch so HR can inspect the full reason. This costs more than short-circuit evaluation. A February 29 hire reaches the anniversary on March 1 in a non-leap year.
- Missing facts fail leaf checks. OR may succeed on independent positive evidence. NOT fails if any inner evidence is missing, even when ordinary Boolean simplification could decide the expression. The conservative rule can withhold a benefit pending review.
- Group ONE candidates by category. Payroll and Vacation require coverage. Equipment is optional. Group MANY candidates by category and policy ID to keep distinct policies once each. Rank by manual grant, descending priority, descending specificity, earliest effective start, then ascending source ID. Specificity sums AND terms, takes the minimum OR branch and keeps the inner score for NOT. It is a heuristic, so explicit priority comes first among automated rules.
- A manual grant includes owner, reason and expiry. It competes in its category. Production should require approval for sensitive grants and disallow overlapping overrides in the same single-choice category.

**Example.** On July 15, 2025 Asha qualifies for monthly pay at priority 10 and biweekly pay at 50. Biweekly wins. In August an expiring override selects monthly. Keeping both candidates explains why.

## 3. HTTP interface

All dates use YYYY-MM-DD. JSON POSTs require application/json. Read responses contain synthetic employee facts. Restrict to local use until authentication, tenant checks and field-level authorization exist.

| Method and path | Input | Successful response |
| --- | --- | --- |
| GET / | None | Admin HTML |
| GET /api/catalog | None | People, allowed edits, policies, rules and overrides |
| GET /api/employees/:id/assignments | asOf query | Resolution plus full employee history and revision |
| POST /api/resolve | employeeIds array of 1–100 IDs and asOf | Ordered array of resolutions |
| POST /api/changes/preview | Edit body | Proposed resolution, difference and revision |
| POST /api/changes/apply | Edit body with required reason | Applied resolution, difference and new revision |
| GET /api/audit | None | Session edits with actor, timestamp, previous value, fact, reason and difference |

A resolution contains person, date, active, attributes, assignments, warnings, checklist and evaluations. Each assignment carries policyId, name, category, mode, winning evidence and rejected candidates. Differences distinguish additions, removals, source changes and retained assignments. The edit revision comes from the employee GET. Use a fresh session for this example.

```json
{"employeeId":"e1","attribute":"department","value":"Marketing","validFrom":"2025-07-15","reason":"Team transfer","revision":0}
```

Invalid inputs return 400, unknown employee GETs return 404, stale edits or duplicate effective dates return 409. Refresh and re-preview after a conflict. A preview calculates impact on its effective day only. In a single process the revision check and write happen synchronously after reading the request body.

## 4. Production storage and reconciliation

The prototype uses in-memory data and computes on read. For F facts and K eligible rows the lookup scans F and sorts K, costing O(F + K log K). The resolver filters by employee first, then repeats lookup per leaf. Sorting C candidates costs O(C log C). Batch calls repeat resolution. No large-scale performance claim is made.

**Proposed relational schema.** Scope all keys and foreign keys by company ID. Use DATE for business dates and UTC timestamps for audit events.

| Table | Keys and fields |
| --- | --- |
| employees | employee_id PK, name, joined, revision |
| facts | PK (employee_id, attribute, valid_from), value, recorded_at |
| categories / policies | category_id PK, mode, required / policy_id PK, category_id FK, name |
| rule_versions | PK (rule_id, version), policy_id FK, predicate JSON, priority, valid_from, valid_to |
| memberships | PK (group_id, employee_id, valid_from), valid_to |
| overrides | override_id PK, employee_id FK, policy_id FK, owner, reason, valid_from, valid_to |
| assignments | employee_id FK, policy_id FK, slot, valid_from, valid_to, source_version, evidence JSON |
| audit / outbox | event_id PK, actor, effective_date, recorded_at, before, after, reason / event_id PK, payload, delivered_at |

Index facts by employee, attribute and descending effective date. Prevent overlapping intervals per rule and employee slot via exclusion constraints. ONE uses category as slot, MANY uses policy ID. A correction appends an audit event. Reconstructing what the system knew at an earlier time also requires retained transaction-time versions.

**Change handling.** In one transaction verify employee revision, write the new fact, append audit evidence and enqueue an event. For group changes recompute members added or removed. For rule edits use both old and new eligibility plus previous recipients, including employees who now lose eligibility. Use attribute dependency indexes and fall back to a tenant-wide scan if necessary. Schedule tenure anniversaries, rule boundaries and override expiry. Recompute all affected intervals for backdated changes. Diff and upsert idempotently by event and employee, then notify only after commit. A retry queue and periodic full comparison catch failures. Precomputed assignments improve hot reads but introduce invalidation and staleness risks. Keep on-demand resolution as the reference for verification.
