import {
  people,
  policies,
  modes,
  allRules,
  overrides,
  type Override,
} from "./catalog";
import { isValidDate, evaluateRule, isActive } from "./rules";
import { valueAsOf } from "./facts";
import type { FactRecord, Rule, Condition, MatchResult } from "./types";

function specificity(c: Condition): number {
  switch (c.op) {
    case "and":
      return c.conditions.reduce((n, x) => n + specificity(x), 0);
    case "or":
      return Math.min(...c.conditions.map(specificity));
    case "not":
      return specificity(c.condition);
    default:
      return 1;
  }
}
type Candidate = {
  id: string;
  policyId: string;
  manual: boolean;
  priority: number;
  specificity: number;
  from: string;
  reason: string;
  result?: MatchResult;
  override?: Override;
};
function compare(a: Candidate, b: Candidate) {
  return (
    Number(b.manual) - Number(a.manual) ||
    b.priority - a.priority ||
    b.specificity - a.specificity ||
    a.from.localeCompare(b.from) ||
    a.id.localeCompare(b.id)
  );
}
export function resolve(
  employeeId: string,
  date: string,
  records: FactRecord[],
  rules: Rule[] = allRules,
  manual: Override[] = overrides,
) {
  const person = people.find((p) => p.id === employeeId);
  if (!person || !isValidDate(date))
    throw Error("Unknown employee or invalid date");
  const facts = records.filter((f) => f.employeeId === employeeId);
  const attributes = Object.fromEntries(
    [...new Set(facts.map((f) => f.attribute))].map((k) => [
      k,
      valueAsOf(facts, employeeId, k, date),
    ]),
  );
  const active = person.joined <= date && attributes.active === "yes";
  const evaluations = active
    ? rules
        .filter((r) => isActive(r, date))
        .map((rule) => ({
          rule,
          evaluation: evaluateRule(rule, facts, employeeId, date),
        }))
    : [];
  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  const warnings: string[] = [];
  if (!active) warnings.push("No active employment on this date");
  for (const { rule, evaluation: e } of evaluations) {
    if (seen.has(rule.id)) throw Error("Overlapping versions for " + rule.id);
    seen.add(rule.id);
    if (e.result?.missingData)
      warnings.push(policies[e.policyId].name + " · " + e.reason);
    if (e.matched)
      candidates.push({
        id: rule.id + " v" + rule.version,
        policyId: e.policyId,
        manual: false,
        priority: rule.priority,
        specificity: specificity(rule.condition),
        from: rule.validFrom,
        reason: e.reason,
        result: e.result,
      });
  }
  for (const o of manual) {
    if (
      active &&
      o.employeeId === employeeId &&
      o.validFrom <= date &&
      date < o.validTo
    ) {
      candidates.push({
        id: o.id,
        policyId: o.policyId,
        manual: true,
        priority: 0,
        specificity: 0,
        from: o.validFrom,
        reason: o.reason,
        override: o,
      });
    }
  }
  const groups = new Map<string, Candidate[]>();
  for (const c of candidates.sort(compare)) {
    const category = policies[c.policyId].category;
    const key =
      modes[category] === "ONE" ? category : category + "/" + c.policyId;
    const group = groups.get(key) ?? [];
    group.push(c);
    groups.set(key, group);
  }
  const assignments = [...groups.values()]
    .map(([winner, ...rejected]) => {
      const policy = policies[winner.policyId];
      return {
        ...policy,
        policyId: winner.policyId,
        mode: modes[policy.category],
        winner,
        rejected,
      };
    })
    .sort(
      (a, b) =>
        a.category.localeCompare(b.category) ||
        a.policyId.localeCompare(b.policyId),
    );
  for (const category of ["Payroll", "Vacation"]) {
    if (active && !assignments.some((a) => a.category === category))
      warnings.push("Missing mandatory " + category);
  }
  const due = new Date(person.joined + "T00:00:00Z");
  due.setUTCDate(due.getUTCDate() + 30);
  const checklist = assignments
    .filter((a) => a.task)
    .map((a) => ({
      policyId: a.policyId,
      task: a.task,
      due: due.toISOString().slice(0, 10),
    }));
  return {
    person,
    date,
    active,
    attributes,
    assignments,
    warnings,
    checklist,
    evaluations: evaluations.map((x) => x.evaluation),
  };
}
export type Resolution = ReturnType<typeof resolve>;
