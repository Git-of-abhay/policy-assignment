import type {
    Condition,
    FactRecord,
    MatchResult,
    Rule,
    RuleEvaluation
} from "./types"

import { valueAsOf } from "./facts"

const MAX_DEPTH = 50

export function isValidDate(date: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return false
    }

    const parsed = new Date(`${date}T00:00:00Z`)

    return !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === date
}

export function tenureYears(
    startDate: string,
    date: string
): number | undefined {

    if (
        !isValidDate(startDate) ||
        !isValidDate(date) ||
        startDate > date
    ) {
        return undefined
    }

    const start = new Date(`${startDate}T00:00:00Z`)
    const current = new Date(`${date}T00:00:00Z`)

    let years =
        current.getUTCFullYear() - start.getUTCFullYear()

    const beforeAnniversary =
        current.getUTCMonth() < start.getUTCMonth() ||
        (
            current.getUTCMonth() === start.getUTCMonth() &&
            current.getUTCDate() < start.getUTCDate()
        )

    if (beforeAnniversary) {
        years--
    }

    return years
}

export function isActive(
    rule: Rule,
    date: string
): boolean {

    if (
        !isValidDate(date) ||
        !isValidDate(rule.validFrom) ||
        (
            rule.validTo !== undefined &&
            !isValidDate(rule.validTo)
        )
    ) {
        return false
    }

    return rule.validFrom <= date &&
        (
            rule.validTo === undefined ||
            date < rule.validTo
        )
}

export function matches(
    condition: Condition,
    facts: FactRecord[],
    employeeId: string,
    date: string,
    depth = 0
): MatchResult {

    if (depth > MAX_DEPTH) {
        throw new Error("Maximum condition depth exceeded")
    }

    if (!isValidDate(date)) {
        throw new Error("Invalid evaluation date")
    }

    switch (condition.op) {

        case "eq": {

            const actual = valueAsOf(
                facts,
                employeeId,
                condition.field,
                date
            )

            const missingData = actual === undefined

            const matched =
                !missingData && actual === condition.value

            return {
                op: "eq",
                matched,
                missingData,
                field: condition.field,
                expected: condition.value,
                actual,

                reason: missingData
                    ? `No record for ${condition.field}`
                    : matched
                        ? `${condition.field} equals ${condition.value}`
                        : `${condition.field} is ${actual}, expected ${condition.value}`
            }
        }

        case "in": {

            const actual = valueAsOf(
                facts,
                employeeId,
                condition.field,
                date
            )

            const missingData = actual === undefined

            const matched =
                actual !== undefined &&
                condition.values.includes(actual)

            return {
                op: "in",
                matched,
                missingData,
                field: condition.field,
                expected: condition.values,
                actual,

                reason: missingData
                    ? `No record for ${condition.field}`
                    : matched
                        ? `${actual} is an allowed ${condition.field} value`
                        : `${actual} is outside the allowed ${condition.field} values`
            }
        }

        case "tenureGte": {

            if (
                !Number.isInteger(condition.years) ||
                condition.years < 0
            ) {
                throw new Error("Invalid tenure threshold")
            }

            const startDate = valueAsOf(
                facts,
                employeeId,
                "startDate",
                date
            )

            const actual = startDate === undefined
                ? undefined
                : tenureYears(startDate, date)

            const missingData = actual === undefined

            const matched =
                actual !== undefined &&
                actual >= condition.years

            return {
                op: "tenureGte",
                matched,
                missingData,
                field: "tenure",
                expected: condition.years,
                actual,

                reason: missingData
                    ? "Missing or invalid employment start date"
                    : `Completed ${actual} years, requires at least ${condition.years}`
            }
        }

        case "and":
        case "or": {

            if (condition.conditions.length === 0) {
                throw new Error(
                    "Logical groups require at least one condition"
                )
            }

            const children = condition.conditions.map(
                (child) => matches(
                    child,
                    facts,
                    employeeId,
                    date,
                    depth + 1
                )
            )

            const missingData = children.some(
                (child) => child.missingData
            )

            const matched = condition.op === "and"
                ? children.every((child) => child.matched)
                : children.some((child) => child.matched)

            return {
                op: condition.op,
                matched,
                missingData,
                children,

                reason: condition.op === "and"
                    ? matched
                        ? "All conditions satisfied"
                        : "One or more required conditions failed"
                    : matched
                        ? "At least one condition satisfied"
                        : "No condition satisfied"
            }
        }

        case "not": {

            const child = matches(
                condition.condition,
                facts,
                employeeId,
                date,
                depth + 1
            )

            const matched =
                !child.missingData && !child.matched

            return {
                op: "not",
                matched,
                missingData: child.missingData,
                children: [child],

                reason: child.missingData
                    ? "Cannot safely negate missing information"
                    : matched
                        ? "The inner condition was not satisfied"
                        : "The inner condition was satisfied"
            }
        }

        default:
            throw new Error("Unsupported condition operator")
    }
}

export function evaluateRule(
    rule: Rule,
    facts: FactRecord[],
    employeeId: string,
    date: string
): RuleEvaluation {

    if (!isValidDate(date)) {
        throw new Error("Invalid evaluation date")
    }

    const active = isActive(rule, date)

    const base = {
        ruleId: rule.id,
        version: rule.version,
        policyId: rule.policyId,
        employeeId,
        date,
        active
    }

    if (!active) {
        return {
            ...base,
            matched: false,
            reason: "Rule is inactive on the requested date"
        }
    }

    const result = matches(
        rule.condition,
        facts,
        employeeId,
        date
    )

    return {
        ...base,
        matched: result.matched,
        reason: result.reason,
        result
    }
}

export function evaluateRules(
    rules: Rule[],
    facts: FactRecord[],
    employeeId: string,
    date: string
): RuleEvaluation[] {

    return rules.map(
        (rule) => evaluateRule(
            rule,
            facts,
            employeeId,
            date
        )
    )
}