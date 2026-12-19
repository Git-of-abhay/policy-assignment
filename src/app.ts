import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import {
  choices,
  history,
  people,
  allRules,
  policies,
  overrides,
} from "./catalog";
import { resolve } from "./resolver";
import { diffAssignments } from "./diff";
import { isValidDate } from "./rules";
import type { FactRecord } from "./types";

export function createApp() {
  const app = new Hono();
  let records = history.slice();
  const audit: object[] = [];
  const known = (id: unknown) => people.some((p) => p.id === id);
  const valid = (date: unknown): date is string =>
    typeof date === "string" && isValidDate(date);
  app.use("*", async (c, next) => {
    const origin = c.req.header("origin");
    if (origin && origin !== new URL(c.req.url).origin)
      return c.json({ error: "Cross-origin request blocked" }, 403);
    if (
      c.req.method === "POST" &&
      c.req.header("content-type")?.split(";")[0] !== "application/json"
    )
      return c.json({ error: "Send JSON" }, 415);
    await next();
    c.header("Cache-Control", "no-store");
    c.header("X-Frame-Options", "DENY");
  });
  app.use("*", bodyLimit({ maxSize: 16384 }));
  app.onError((e, c) =>
    c.json(
      { error: e instanceof SyntaxError ? "Invalid JSON" : "Request failed" },
      e instanceof SyntaxError ? 400 : 500,
    ),
  );
  app.get("/", async (c) =>
    c.html(
      await Bun.file(new URL("../public/index.html", import.meta.url)).text(),
    ),
  );
  app.get("/api/catalog", (c) =>
    c.json({ people, choices, policies, rules: allRules, overrides }),
  );
  app.get("/api/employees/:id/assignments", (c) => {
    const id = c.req.param("id"),
      date = c.req.query("asOf");
    if (!known(id)) return c.json({ error: "Unknown employee" }, 404);
    if (!valid(date))
      return c.json({ error: "Use a real YYYY-MM-DD date" }, 400);
    return c.json({
      ...resolve(id, date, records),
      revision: audit.length,
      history: records
        .filter((f) => f.employeeId === id)
        .sort((a, b) => b.validFrom.localeCompare(a.validFrom)),
    });
  });
  app.post("/api/resolve", async (c) => {
    const { employeeIds, asOf } =
      (await c.req.json<Record<string, unknown>>()) ?? {};
    if (
      !valid(asOf) ||
      !Array.isArray(employeeIds) ||
      !employeeIds.length ||
      employeeIds.length > 100 ||
      !employeeIds.every(known)
    )
      return c.json(
        { error: "Supply 1–100 known employee IDs and a valid asOf date" },
        400,
      );
    return c.json(employeeIds.map((id) => resolve(id, asOf, records)));
  });
  app.get("/api/audit", (c) => c.json(audit));
  app.post("/api/changes/:action", async (c) => {
    const action = c.req.param("action");
    if (!["preview", "apply"].includes(action))
      return c.json({ error: "Unknown action" }, 404);
    const { employeeId, attribute, value, validFrom, reason, revision } =
      (await c.req.json<Record<string, unknown>>()) ?? {};
    const person = people.find((p) => p.id === employeeId);
    if (
      typeof employeeId !== "string" ||
      typeof value !== "string" ||
      !person ||
      !valid(validFrom) ||
      validFrom < person.joined ||
      typeof attribute !== "string" ||
      !Object.hasOwn(choices, attribute) ||
      !choices[attribute as keyof typeof choices].includes(value)
    )
      return c.json(
        { error: "Choose a supported change on or after hire" },
        400,
      );
    if (revision !== audit.length)
      return c.json(
        { error: "Records changed. Refresh and preview again." },
        409,
      );
    const fact: FactRecord = { employeeId, attribute, value, validFrom };
    if (
      records.some(
        (f) =>
          f.employeeId === employeeId &&
          f.attribute === attribute &&
          f.validFrom === validFrom,
      )
    )
      return c.json(
        { error: "A record already starts that day. Choose another date." },
        409,
      );
    const before = resolve(employeeId, validFrom, records);
    if (before.attributes[attribute] === value)
      return c.json({ error: "Choose a different value" }, 400);
    const next = [...records, fact];
    const after = resolve(employeeId, validFrom, next);
    const diff = diffAssignments(before, after);
    if (action === "apply") {
      if (typeof reason !== "string" || !reason.trim() || reason.length > 240)
        return c.json({ error: "Enter a reason (1–240 characters)" }, 400);
      audit.push({
        revision: audit.length + 1,
        at: new Date().toISOString(),
        actor: "Demo admin",
        fact,
        previous: before.attributes[attribute] ?? null,
        reason: reason.trim(),
        diff,
      });
      records = next;
    }
    return c.json({ revision: audit.length, diff, after });
  });
  return app;
}
