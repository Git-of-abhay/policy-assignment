import type { Resolution } from "./resolver";
export function diffAssignments(before: Resolution, after: Resolution) {
  const index = (r: Resolution) =>
    new Map(r.assignments.map((a) => [a.policyId, a]));
  const old = index(before),
    next = index(after);
  return {
    added: after.assignments.filter((a) => !old.has(a.policyId)),
    removed: before.assignments.filter((a) => !next.has(a.policyId)),
    changed: after.assignments.filter(
      (a) =>
        old.has(a.policyId) && old.get(a.policyId)?.winner.id !== a.winner.id,
    ),
    retained: after.assignments.filter(
      (a) => old.get(a.policyId)?.winner.id === a.winner.id,
    ),
  };
}
