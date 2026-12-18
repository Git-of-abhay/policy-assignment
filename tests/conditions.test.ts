import { describe, test, expect } from "bun:test"

import {
    loc,
    dept,
    combined1,
    combined2,
    combined3
} from "../src/data"

describe("Condition data model", () => {

    test("Equality condition stores a single value", () => {
        expect(loc).toEqual({
            op: "eq",
            field: "location",
            value: "US-CA"
        })
    })

    test("Membership condition stores multiple values", () => {
        expect(dept).toEqual({
            op: "in",
            field: "department",
            values: ["Engineering", "Finance", "Operations"]
        })
    })

    test("AND combines multiple conditions", () => {
        expect(combined1).toEqual({
            op: "and",
            conditions: [loc, dept]
        })
    })

    test("OR combines multiple conditions", () => {
        expect(combined2).toEqual({
            op: "or",
            conditions: [loc, dept]
        })
    })

    test("NOT wraps a single condition", () => {
        expect(combined3).toEqual({
            op: "not",
            condition: combined1
        })
    })

})