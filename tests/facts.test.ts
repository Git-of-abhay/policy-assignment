import { describe, test, expect } from "bun:test"
import { valueAsOf } from "../src/facts"
import { facts } from "../src/data"

describe("Employee historical lookup", () => {

    test("Returns location before relocation", () => {
        expect(
            valueAsOf(facts, "e1", "location", "2025-06-30")
        ).toBe("US-NY")
    })

    test("Returns location on relocation date", () => {
        expect(
            valueAsOf(facts, "e1", "location", "2025-07-01")
        ).toBe("US-CA")
    })

    test("Returns location after relocation", () => {
        expect(
            valueAsOf(facts, "e1", "location", "2025-08-01")
        ).toBe("US-CA")
    })

    test("Returns undefined before first record", () => {
        expect(
            valueAsOf(facts, "e1", "location", "2023-01-01")
        ).toBeUndefined()
    })

    test("Returns undefined for unknown employee", () => {
        expect(
            valueAsOf(facts, "e99", "location", "2025-07-01")
        ).toBeUndefined()
    })

    test("Returns undefined for unknown attribute", () => {
        expect(
            valueAsOf(facts, "e1", "salary", "2025-07-01")
        ).toBeUndefined()
    })

    test("Returns correct department", () => {
        expect(
            valueAsOf(facts, "e2", "department", "2025-07-01")
        ).toBe("Finance")
    })

})