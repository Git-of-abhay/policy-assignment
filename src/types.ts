export type FactRecord = {
    employeeId: string
    attribute: string
    value: string
    validFrom: string
}

export type Condition =
    | {
        op: "eq"
        field: string
        value: string
    }
    | {
        op: "in"
        field: string
        values: string[]
    }
    | {
        op: "and"
        conditions: Condition[]
    }
    | {
        op: "or"
        conditions: Condition[]
    }
    | {
        op: "not"
        condition: Condition
    }
    | {
        op: "tenureGte"
        years: number
    }

export type MatchResult = {
    op: Condition["op"]
    matched: boolean
    missingData: boolean
    reason: string
    field?: string
    expected?: string | string[] | number
    actual?: string | number | undefined
    children?: MatchResult[]
}

export type Rule = {
    id: string
    version: number
    policyId: string
    priority: number
    condition: Condition
    validFrom: string
    validTo?: string
}

export type RuleEvaluation = {
    ruleId: string
    version: number
    policyId: string
    employeeId: string
    date: string
    active: boolean
    matched: boolean
    reason: string
    result?: MatchResult
}