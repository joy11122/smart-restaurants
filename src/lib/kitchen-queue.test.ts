import { describe, expect, it } from "vitest";
import { canAccessKitchenDisplay, formatKitchenAge, getKitchenOrderAgeMinutes, isKitchenQueueStatus } from "@/lib/kitchen-queue";

describe("kitchen queue helpers", () => {
  it("restricts the kitchen display to owners, managers, and kitchen staff", () => {
    expect(canAccessKitchenDisplay("owner")).toBe(true);
    expect(canAccessKitchenDisplay("manager")).toBe(true);
    expect(canAccessKitchenDisplay("kitchen")).toBe(true);
    expect(canAccessKitchenDisplay("waiter")).toBe(false);
    expect(canAccessKitchenDisplay("cashier")).toBe(false);
  });

  it("includes only orders that still need kitchen attention", () => {
    expect(isKitchenQueueStatus("pending")).toBe(true);
    expect(isKitchenQueueStatus("accepted")).toBe(true);
    expect(isKitchenQueueStatus("preparing")).toBe(true);
    expect(isKitchenQueueStatus("ready")).toBe(false);
    expect(isKitchenQueueStatus("served")).toBe(false);
    expect(isKitchenQueueStatus("cancelled")).toBe(false);
  });

  it("calculates age from the latest status timestamp and never returns negative time", () => {
    const now = Date.parse("2026-11-29T10:30:00.000Z");
    expect(getKitchenOrderAgeMinutes("2026-11-29T10:00:00.000Z", "2026-11-29T10:20:00.000Z", now)).toBe(10);
    expect(getKitchenOrderAgeMinutes("2026-11-29T11:00:00.000Z", undefined, now)).toBe(0);
    expect(getKitchenOrderAgeMinutes("invalid", undefined, now)).toBe(0);
  });

  it("formats elapsed time as minutes or hours and minutes", () => {
    expect(formatKitchenAge(9)).toBe("9m");
    expect(formatKitchenAge(60)).toBe("1h 0m");
    expect(formatKitchenAge(125)).toBe("2h 5m");
    expect(formatKitchenAge(-4)).toBe("0m");
  });
});
