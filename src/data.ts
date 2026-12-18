import type { FactRecord, Condition ,Rule} from "./types"


// Employee facts

export const facts: FactRecord[] = [
    {
        employeeId: "e1",
        attribute: "location",
        value: "US-NY",
        validFrom: "2024-01-01"
    },
    {
        employeeId: "e1",
        attribute: "location",
        value: "US-CA",
        validFrom: "2025-07-01"
    },
    {
        employeeId: "e1",
        attribute: "department",
        value: "Engineering",
        validFrom: "2024-01-01"
    },
    {
        employeeId: "e2",
        attribute: "location",
        value: "IN-KA",
        validFrom: "2023-03-01"
    },
    {
        employeeId: "e2",
        attribute: "department",
        value: "Finance",
        validFrom: "2023-03-01"
    }
]

// Individual conditions

export const loc: Condition = {
    op: "eq",
    field: "location",
    value: "US-CA"
}

export const dept: Condition = {
    op: "in",
    field: "department",
    values: ["Engineering", "Finance", "Operations"]
}

// Combined conditions

export const combined1: Condition = {
    op: "and",
    conditions: [loc, dept]
}

export const combined2: Condition = {
    op: "or",
    conditions: [loc, dept]
}

export const combined3: Condition = {
    op: "not",
    condition: combined1
}

// Additional employee attributes

facts.push(
    {
        employeeId: "e1",
        attribute: "startDate",
        value: "2023-06-15",
        validFrom: "2023-06-15"
    },
    {
        employeeId: "e1",
        attribute: "employmentType",
        value: "Full-time",
        validFrom: "2023-06-15"
    },
    {
        employeeId: "e2",
        attribute: "startDate",
        value: "2023-03-01",
        validFrom: "2023-03-01"
    },
    {
        employeeId: "e2",
        attribute: "employmentType",
        value: "Contractor",
        validFrom: "2023-03-01"
    },
    {
        employeeId: "e3",
        attribute: "location",
        value: "US-TX",
        validFrom: "2024-01-01"
    },
    {
        employeeId: "e3",
        attribute: "department",
        value: "Marketing",
        validFrom: "2024-01-01"
    }
)

export const nestedCondition: Condition = {
    op: "and",
    conditions: [
        {
            op: "eq",
            field: "department",
            value: "Engineering"
        },
        {
            op: "or",
            conditions: [
                {
                    op: "eq",
                    field: "location",
                    value: "US-CA"
                },
                {
                    op: "eq",
                    field: "location",
                    value: "US-NY"
                }
            ]
        }
    ]
}

export const rules: Rule[] = [
    {
        id: "r1",
        version: 1,
        policyId: "california-compliance",
        priority: 100,
        validFrom: "2024-01-01",
        condition: loc
    },
    {
        id: "r2",
        version: 1,
        policyId: "engineering-stipend",
        priority: 80,
        validFrom: "2024-01-01",
        condition: {
            op: "eq",
            field: "department",
            value: "Engineering"
        }
    },
    {
        id: "r3",
        version: 1,
        policyId: "enhanced-leave",
        priority: 90,
        validFrom: "2024-01-01",
        condition: {
            op: "tenureGte",
            years: 2
        }
    },
    {
        id: "r4",
        version: 1,
        policyId: "employee-benefits",
        priority: 70,
        validFrom: "2024-01-01",
        condition: {
            op: "not",
            condition: {
                op: "eq",
                field: "employmentType",
                value: "Contractor"
            }
        }
    },
    {
        id: "r5",
        version: 1,
        policyId: "equipment-basic",
        priority: 60,
        validFrom: "2024-01-01",
        validTo: "2025-07-01",
        condition: nestedCondition
    },
    {
        id: "r5",
        version: 2,
        policyId: "equipment-premium",
        priority: 60,
        validFrom: "2025-07-01",
        condition: nestedCondition
    }
]