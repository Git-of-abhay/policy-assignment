import type { FactRecord } from "./types"

export function valueAsOf(
    facts: FactRecord[],
    employeeId: string,
    attribute: string,
    date: string
): string | undefined {

    const mine = facts.filter(
        (f) => f.employeeId === employeeId &&
               f.attribute === attribute
    )

    const req = mine.filter(
        (f) => f.validFrom <= date
    )

    req.sort(
        (a, b) => a.validFrom.localeCompare(b.validFrom)
    )

    return req.at(-1)?.value
}