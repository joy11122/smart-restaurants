import { describe, expect, it } from "vitest";
import { getPlanLimits, PLAN_CATALOG } from "@/lib/plan-catalog";

describe("SaaS plan catalog", () => {
  it("defines increasing branch capacity across paid tiers", () => {
    expect(PLAN_CATALOG.trial.limits.branches).toBe(1);
    expect(PLAN_CATALOG.starter.limits.branches).toBe(1);
    expect(PLAN_CATALOG.pro.limits.branches).toBe(3);
    expect(PLAN_CATALOG.multi_branch.limits.branches).toBe(10);
  });

  it("keeps every plan limit positive", () => {
    for (const plan of Object.values(PLAN_CATALOG)) {
      for (const limit of Object.values(plan.limits)) {
        expect(limit).toBeGreaterThan(0);
      }
    }
  });

  it("falls back to conservative trial limits for unknown plan codes", () => {
    expect(getPlanLimits("unknown")).toEqual(PLAN_CATALOG.trial.limits);
  });
});
