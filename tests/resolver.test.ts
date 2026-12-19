import { expect, test } from "bun:test";
import { history, allRules } from "../src/catalog";
import { resolve } from "../src/resolver";
import { createApp } from "../src/app";
import type { Rule } from "../src/types";
const day = "2025-07-15";
const results = (date = day) => resolve("e1", date, history).assignments;
const pay = (date: string) =>
  results(date).find((a) => a.category === "Payroll");
test("ONE picks highest priority and explains the losing candidate", () => {
  expect(pay(day)?.policyId).toBe("biweekly");
  expect(pay(day)?.rejected[0]?.policyId).toBe("monthly");
});
test("manual beats priority until exclusive expiry", () => {
  expect(pay("2025-08-01")?.winner.manual).toBe(true);
  expect(pay("2025-08-31")?.policyId).toBe("monthly");
  expect(pay("2025-09-01")?.policyId).toBe("biweekly");
});
test("MANY keeps distinct trainings and removes duplicates", () => {
  const duplicate = { ...allRules.find((r) => r.id === "r1")!, id: "another" };
  const a = resolve("e1", day, history, [duplicate, ...allRules]).assignments;
  expect(a.filter((x) => x.category === "Training")).toHaveLength(2);
});
test("rule order has no effect on winners", () => {
  expect(
    resolve("e1", day, history, [...allRules].reverse()).assignments,
  ).toEqual(results());
});
test("overlapping versions fail explicitly", () => {
  expect(() => resolve("e1", day, history, [...allRules, allRules[0]])).toThrow(
    "Overlapping",
  );
});
test("tie breakers use specificity, oldest start, then ID", () => {
  const a: Rule = { ...allRules[0], id: "z", policyId: "monthly" };
  const b: Rule = { ...a, id: "a", policyId: "biweekly" };
  const winner = (x: Rule, y: Rule) =>
    resolve("e1", day, history, [x, y]).assignments[0].policyId;
  expect(winner(a, b)).toBe("biweekly");
  expect(winner(a, { ...b, validFrom: day })).toBe("monthly");
  expect(
    winner(
      {
        ...a,
        condition: {
          op: "and",
          conditions: [
            a.condition,
            { op: "eq", field: "department", value: "Engineering" },
          ],
        },
      },
      b,
    ),
  ).toBe("monthly");
});
test("missing data does not grant benefits", () => {
  const r = resolve("e3", day, history);
  expect(r.assignments.some((a) => a.category === "Benefits")).toBe(false);
  expect(r.warnings.length).toBeGreaterThan(0);
});
test("before hire no assignments", () =>
  expect(results("2020-01-01")).toHaveLength(0));
test("dated equipment switches with version", () => {
  expect(
    results("2025-06-30").some((a) => a.policyId === "equipment-basic"),
  ).toBe(true);
  expect(
    results("2025-07-01").some((a) => a.policyId === "equipment-premium"),
  ).toBe(true);
});
const change = {
  employeeId: "e1",
  attribute: "department",
  value: "Marketing",
  validFrom: day,
  reason: "Transfer",
  revision: 0,
};
function setup() {
  const app = createApp();
  const post = (path: string, body: unknown) =>
    app.request("/api/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const read = async (date: string) =>
    (
      await app.request("/api/employees/e1/assignments?asOf=" + date)
    ).json() as Promise<{ attributes: { department: string } }>;
  return { app, post, read };
}
test("preview is read-only, save reconciles and preserves history", async () => {
  const { app, post, read } = setup();
  const preview = await post("changes/preview", change);
  expect(preview.status).toBe(200);
  expect(await preview.json()).toMatchObject({
    diff: {
      removed: [
        { policyId: "equipment-premium" },
        { policyId: "engineering-stipend" },
      ],
    },
  });
  expect((await read(day)).attributes.department).toBe("Engineering");
  expect((await post("changes/apply", change)).status).toBe(200);
  expect((await read(day)).attributes.department).toBe("Marketing");
  expect((await read("2025-07-14")).attributes.department).toBe("Engineering");
  expect(await (await app.request("/api/audit")).json()).toHaveLength(1);
  expect(
    (await post("changes/apply", { ...change, value: "Finance" })).status,
  ).toBe(409);
});
test("concurrent edits with one revision have one winner", async () => {
  const { post } = setup();
  const responses = await Promise.all(
    ["Marketing", "Finance"].map((value) =>
      post("changes/apply", { ...change, value }),
    ),
  );
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
});
test("bad inputs cannot change state", async () => {
  const { post, read } = setup();
  for (const patch of [
    { attribute: "unknown" },
    { validFrom: "2025-02-29" },
    { reason: " " },
    { employeeId: "ghost" },
    { value: "unknown" },
  ]) {
    expect((await post("changes/apply", { ...change, ...patch })).status).toBe(
      400,
    );
  }
  expect((await read(day)).attributes.department).toBe("Engineering");
});
test("batch and unknown employee", async () => {
  const { app, post } = setup();
  const res = await post("resolve", {
    employeeIds: ["e1", "e2", "e3"],
    asOf: day,
  });
  expect(await res.json()).toHaveLength(3);
  expect(
    (await app.request("/api/employees/nobody/assignments?asOf=" + day)).status,
  ).toBe(404);
});
test("group membership revokes access", async () => {
  const { post } = setup();
  const r = await post("changes/preview", {
    ...change,
    attribute: "securityGroup",
    value: "Outside",
  });
  expect(await r.json()).toMatchObject({
    diff: { removed: [{ policyId: "vault" }] },
  });
});
