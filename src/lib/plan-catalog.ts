export type PlanCode = "trial" | "starter" | "pro" | "multi_branch";

export type PlanLimits = {
  branches: number;
  tables: number;
  menuItems: number;
  staff: number;
};

export const PLAN_CATALOG: Record<PlanCode, {
  name: string;
  monthlyPriceBdt: number | null;
  limits: PlanLimits;
  description: string;
}> = {
  trial: {
    name: "14-day Trial",
    monthlyPriceBdt: 0,
    limits: { branches: 1, tables: 10, menuItems: 100, staff: 5 },
    description: "Explore the complete restaurant workflow.",
  },
  starter: {
    name: "Starter",
    monthlyPriceBdt: null,
    limits: { branches: 1, tables: 20, menuItems: 200, staff: 10 },
    description: "For a single-location restaurant.",
  },
  pro: {
    name: "Pro",
    monthlyPriceBdt: null,
    limits: { branches: 3, tables: 60, menuItems: 1000, staff: 30 },
    description: "For growing restaurant teams.",
  },
  multi_branch: {
    name: "Multi-branch",
    monthlyPriceBdt: null,
    limits: { branches: 10, tables: 250, menuItems: 5000, staff: 100 },
    description: "For restaurant groups and larger operations.",
  },
};

export function getPlanLimits(planCode: string): PlanLimits {
  return PLAN_CATALOG[planCode as PlanCode]?.limits ?? PLAN_CATALOG.trial.limits;
}
