import { facts, rules } from "./data";
import type { Condition, FactRecord, Rule } from "./types";

export const people = [
  { id: "e1", name: "Asha Rao", joined: "2023-06-15" },
  { id: "e2", name: "Rahul Shah", joined: "2023-03-01" },
  { id: "e3", name: "Priya Jain", joined: "2024-01-01" },
];
export const choices = {
  department: ["Engineering", "Marketing", "Finance", "Operations"],
  location: ["US-CA", "US-NY", "US-TX", "IN-KA"],
  employmentType: ["Full-time", "Contractor"],
  securityGroup: ["Member", "Outside"],
};
export const history: FactRecord[] = [
  ...facts,
  ...people.map((p) => ({
    employeeId: p.id,
    attribute: "active",
    value: "yes",
    validFrom: p.joined,
  })),
  {
    employeeId: "e1",
    attribute: "securityGroup",
    value: "Member",
    validFrom: "2024-01-01",
  },
];
export const modes = {
  Payroll: "ONE",
  Vacation: "ONE",
  Equipment: "ONE",
  Training: "MANY",
  Benefits: "MANY",
  Stipends: "MANY",
  Access: "MANY",
} as const;
type Policy = { name: string; category: keyof typeof modes; task?: string };
export const policies: Record<string, Policy> = {
  "california-compliance": {
    category: "Training",
    name: "California meal breaks",
    task: "Sign the California break policy",
  },
  "engineering-stipend": {
    category: "Stipends",
    name: "Engineering stipend",
    task: "Submit your equipment preferences",
  },
  "enhanced-leave": { category: "Vacation", name: "Enhanced leave" },
  "standard-leave": { category: "Vacation", name: "Standard leave" },
  "employee-benefits": {
    category: "Benefits",
    name: "Employee benefits",
    task: "Confirm your benefit elections",
  },
  "equipment-basic": { category: "Equipment", name: "Basic equipment" },
  "equipment-premium": { category: "Equipment", name: "Premium equipment" },
  monthly: { category: "Payroll", name: "Monthly pay" },
  biweekly: { category: "Payroll", name: "Biweekly pay" },
  security: {
    category: "Training",
    name: "Security essentials",
    task: "Complete security training",
  },
  vault: {
    category: "Access",
    name: "Team vault",
    task: "Activate your vault account",
  },
};
const active: Condition = { op: "eq", field: "active", value: "yes" };
function make(
  id: string,
  policyId: string,
  priority: number,
  condition: Condition = active,
): Rule {
  return {
    id,
    version: 1,
    policyId,
    priority,
    condition,
    validFrom: "2023-01-01",
  };
}
export const allRules = [
  ...rules,
  make("r6", "monthly", 10),
  make("r7", "biweekly", 50, {
    op: "in",
    field: "location",
    values: ["US-CA", "US-TX", "US-NY"],
  }),
  make("r8", "standard-leave", 10),
  make("r9", "security", 10),
  make("r10", "vault", 50, {
    op: "eq",
    field: "securityGroup",
    value: "Member",
  }),
];
export type Override = {
  id: string;
  employeeId: string;
  policyId: string;
  owner: string;
  reason: string;
  validFrom: string;
  validTo: string;
};
export const overrides: Override[] = [
  {
    id: "manual-1",
    employeeId: "e1",
    policyId: "monthly",
    owner: "HR operations",
    reason: "Temporary payroll transition",
    validFrom: "2025-08-01",
    validTo: "2025-09-01",
  },
];
