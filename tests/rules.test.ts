import { describe, expect, test } from "bun:test"

import {
    matches,
    evaluateRule,
    evaluateRules,
    tenureYears,
    isActive,
    isValidDate
} from "../src/rules"

import {
    facts,
    loc,
    dept,
    combined1,
    combined2,
    combined3,
    nestedCondition,
    rules
} from "../src/data"

import type { Condition, Rule } from "../src/types"

const date = "2025-07-01"

const contractor: Condition = {
    op: "eq",
    field: "employmentType",
    value: "Contractor"
}

const nonContractor: Condition = {
    op: "not",
    condition: contractor
}

const sampleRule: Rule = {
    id: "test-rule",
    version: 1,
    policyId: "test-policy",
    priority: 100,
    validFrom: "2025-01-01",
    validTo: "2026-01-01",
    condition: loc
}

describe("Equality", () => {

    test("Matches correct location", () => {
        expect(
            matches(loc, facts, "e1", date).matched
        ).toBe(true)
    })

    test("Rejects incorrect location", () => {
        expect(
            matches(loc, facts, "e2", date).matched
        ).toBe(false)
    })

    test("Respects historical relocation", () => {
        expect(
            matches(loc, facts, "e1", "2025-06-30").matched
        ).toBe(false)
    })

    test("Reports missing employee data", () => {
        const result = matches(loc, facts, "e99", date)

        expect(result.matched).toBe(false)
        expect(result.missingData).toBe(true)
    })

    test("Returns explanation details", () => {
        const result = matches(loc, facts, "e1", date)

        expect(result.field).toBe("location")
        expect(result.actual).toBe("US-CA")
        expect(result.expected).toBe("US-CA")
        expect(result.reason.length).toBeGreaterThan(0)
    })
})

describe("Membership", () => {

    test("Accepts Engineering", () => {
        expect(
            matches(dept, facts, "e1", date).matched
        ).toBe(true)
    })

    test("Accepts Finance", () => {
        expect(
            matches(dept, facts, "e2", date).matched
        ).toBe(true)
    })

    test("Rejects Marketing", () => {
        expect(
            matches(dept, facts, "e3", date).matched
        ).toBe(false)
    })

    test("Reports missing membership data", () => {
        expect(
            matches(dept, facts, "e99", date).missingData
        ).toBe(true)
    })
})

describe("Logical operators", () => {

    test("AND accepts all matching conditions", () => {
        expect(
            matches(combined1, facts, "e1", date).matched
        ).toBe(true)
    })

    test("AND rejects partial matches", () => {
        expect(
            matches(combined1, facts, "e2", date).matched
        ).toBe(false)
    })

    test("OR accepts one matching condition", () => {
        expect(
            matches(combined2, facts, "e2", date).matched
        ).toBe(true)
    })

    test("OR rejects when no conditions match", () => {
        expect(
            matches(combined2, facts, "e3", date).matched
        ).toBe(false)
    })

    test("NOT reverses a known true result", () => {
        expect(
            matches(combined3, facts, "e1", date).matched
        ).toBe(false)
    })

    test("NOT reverses a known false result", () => {
        expect(
            matches(combined3, facts, "e2", date).matched
        ).toBe(true)
    })

    test("Evaluates deeply nested conditions", () => {
        const result = matches(
            nestedCondition,
            facts,
            "e1",
            date
        )

        expect(result.matched).toBe(true)
        expect(result.children).toHaveLength(2)
    })

    test("Rejects an empty AND group", () => {
        expect(() =>
            matches(
                { op: "and", conditions: [] },
                facts,
                "e1",
                date
            )
        ).toThrow()
    })

    test("Rejects an empty OR group", () => {
        expect(() =>
            matches(
                { op: "or", conditions: [] },
                facts,
                "e1",
                date
            )
        ).toThrow()
    })
})

describe("Missing data protection", () => {

    test("Full-time employee passes NOT contractor", () => {
        expect(
            matches(nonContractor, facts, "e1", date).matched
        ).toBe(true)
    })

    test("Contractor fails NOT contractor", () => {
        expect(
            matches(nonContractor, facts, "e2", date).matched
        ).toBe(false)
    })

    test("Missing employment type cannot pass NOT", () => {
        const result = matches(
            nonContractor,
            facts,
            "e3",
            date
        )

        expect(result.matched).toBe(false)
        expect(result.missingData).toBe(true)
    })

    test("Unknown employee cannot pass NOT", () => {
        const result = matches(
            nonContractor,
            facts,
            "unknown",
            date
        )

        expect(result.matched).toBe(false)
        expect(result.missingData).toBe(true)
    })

    test("Known OR match can succeed with missing sibling", () => {
        const condition: Condition = {
            op: "or",
            conditions: [
                {
                    op: "eq",
                    field: "department",
                    value: "Marketing"
                },
                contractor
            ]
        }

        const result = matches(
            condition,
            facts,
            "e3",
            date
        )

        expect(result.matched).toBe(true)
        expect(result.missingData).toBe(true)
    })
})

describe("Tenure", () => {

    test("Calculates completed years", () => {
        expect(
            tenureYears("2023-06-15", "2025-07-01")
        ).toBe(2)
    })

    test("Before anniversary", () => {
        expect(
            tenureYears("2023-06-15", "2025-06-14")
        ).toBe(1)
    })

    test("Exact anniversary", () => {
        expect(
            tenureYears("2023-06-15", "2025-06-15")
        ).toBe(2)
    })

    test("Future start date", () => {
        expect(
            tenureYears("2027-01-01", date)
        ).toBeUndefined()
    })

    test("Invalid start date", () => {
        expect(
            tenureYears("invalid", date)
        ).toBeUndefined()
    })

    test("Employee qualifies after tenure threshold", () => {
        expect(
            matches(
                { op: "tenureGte", years: 2 },
                facts,
                "e1",
                date
            ).matched
        ).toBe(true)
    })

    test("Employee fails before tenure threshold", () => {
        expect(
            matches(
                { op: "tenureGte", years: 2 },
                facts,
                "e1",
                "2025-06-14"
            ).matched
        ).toBe(false)
    })

    test("Missing start date is flagged", () => {
        expect(
            matches(
                { op: "tenureGte", years: 2 },
                facts,
                "e3",
                date
            ).missingData
        ).toBe(true)
    })
})

describe("Rule activation and versioning", () => {

    test("Rule inactive before start", () => {
        expect(
            isActive(sampleRule, "2024-12-31")
        ).toBe(false)
    })

    test("Rule active on start date", () => {
        expect(
            isActive(sampleRule, "2025-01-01")
        ).toBe(true)
    })

    test("Rule inactive on exclusive end date", () => {
        expect(
            isActive(sampleRule, "2026-01-01")
        ).toBe(false)
    })

    test("Inactive rule cannot assign a policy", () => {
        const result = evaluateRule(
            sampleRule,
            facts,
            "e1",
            "2026-02-01"
        )

        expect(result.active).toBe(false)
        expect(result.matched).toBe(false)
    })

    test("Active rule evaluates its condition", () => {
        const result = evaluateRule(
            sampleRule,
            facts,
            "e1",
            date
        )

        expect(result.active).toBe(true)
        expect(result.matched).toBe(true)
    })

    test("Historical rule version is selected", () => {
        const result = evaluateRules(
            rules,
            facts,
            "e1",
            "2025-06-30"
        )

        const active = result.filter(
            (r) => r.ruleId === "r5" && r.active
        )

        expect(active).toHaveLength(1)
        expect(active[0]?.version).toBe(1)
    })

    test("New rule version replaces previous version", () => {
        const result = evaluateRules(
            rules,
            facts,
            "e1",
            date
        )

        const active = result.filter(
            (r) => r.ruleId === "r5" && r.active
        )

        expect(active).toHaveLength(1)
        expect(active[0]?.version).toBe(2)
    })
})

describe("Validation", () => {

    test("Accepts valid leap day", () => {
        expect(isValidDate("2024-02-29")).toBe(true)
    })

    test("Rejects impossible calendar date", () => {
        expect(isValidDate("2025-02-29")).toBe(false)
    })

    test("Rejects invalid evaluation date", () => {
        expect(() =>
            matches(loc, facts, "e1", "invalid")
        ).toThrow()
    })

    test("Rejects excessive recursion", () => {
        let condition: Condition = loc

        for (let i = 0; i < 55; i++) {
            condition = {
                op: "not",
                condition
            }
        }

        expect(() =>
            matches(condition, facts, "e1", date)
        ).toThrow()
    })
})