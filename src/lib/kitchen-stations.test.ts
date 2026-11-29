import { describe, expect, it } from "vitest";
import { canMarkKitchenOrderReady, canTransitionKitchenItem, getKitchenStationNames } from "@/lib/kitchen-stations";

describe("station-level kitchen workflow", () => {
  it("allows only one-step item preparation transitions", () => {
    expect(canTransitionKitchenItem("pending", "preparing")).toBe(true);
    expect(canTransitionKitchenItem("preparing", "ready")).toBe(true);
    expect(canTransitionKitchenItem("pending", "ready")).toBe(false);
    expect(canTransitionKitchenItem("ready", "preparing")).toBe(false);
    expect(canTransitionKitchenItem("ready", "ready")).toBe(false);
  });

  it("completes an order only when every line is ready", () => {\n    expect(canMarkKitchenOrderReady([{ kitchenStatus: "ready" }, { kitchenStatus: "ready" }])).toBe(true);\n    expect(canMarkKitchenOrderReady([{ kitchenStatus: "ready" }, { kitchenStatus: "preparing" }])).toBe(false);\n    expect(canMarkKitchenOrderReady([{ }])).toBe(false);\n    expect(canMarkKitchenOrderReady([])).toBe(false);\n  });\n\n  it("normalizes, deduplicates, and sorts station names", () => {
    expect(getKitchenStationNames([
      { kitchenStation: "Bar" }, { kitchenStation: "Hot Kitchen" },
      { kitchenStation: "Bar" }, { kitchenStation: " " }, {},
    ])).toEqual(["Bar", "General", "Hot Kitchen"]);
  });
});
