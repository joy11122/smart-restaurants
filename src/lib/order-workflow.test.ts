import { describe, expect, it } from "vitest";
import { canTransitionOrder } from "@/lib/order-workflow";

describe("staff order workflow permissions", () => {
  it("allows the normal owner and manager lifecycle", () => {
    for (const role of ["owner", "manager"]) {
      expect(canTransitionOrder(role, "pending", "accepted")).toBe(true);
      expect(canTransitionOrder(role, "accepted", "preparing")).toBe(true);
      expect(canTransitionOrder(role, "preparing", "ready")).toBe(true);
      expect(canTransitionOrder(role, "ready", "served")).toBe(true);
    }
  });

  it("allows kitchen staff to control preparation only", () => {
    expect(canTransitionOrder("kitchen", "accepted", "preparing")).toBe(true);
    expect(canTransitionOrder("kitchen", "preparing", "ready")).toBe(true);
    expect(canTransitionOrder("kitchen", "pending", "accepted")).toBe(false);
    expect(canTransitionOrder("kitchen", "ready", "served")).toBe(false);
  });

  it("allows waiters to accept and serve, but not edit kitchen states", () => {
    expect(canTransitionOrder("waiter", "pending", "accepted")).toBe(true);
    expect(canTransitionOrder("waiter", "ready", "served")).toBe(true);
    expect(canTransitionOrder("waiter", "accepted", "preparing")).toBe(false);
  });

  it("prevents invalid roles, skipped states, and terminal-state changes", () => {
    expect(canTransitionOrder("cashier", "pending", "accepted")).toBe(false);
    expect(canTransitionOrder("owner", "pending", "ready")).toBe(false);
    expect(canTransitionOrder("owner", "served", "accepted")).toBe(false);
    expect(canTransitionOrder("manager", "cancelled", "accepted")).toBe(false);
  });

  it("allows managers to cancel only before preparation begins", () => {
    expect(canTransitionOrder("manager", "pending", "cancelled")).toBe(true);
    expect(canTransitionOrder("manager", "accepted", "cancelled")).toBe(true);
    expect(canTransitionOrder("manager", "preparing", "cancelled")).toBe(false);
  });
});
