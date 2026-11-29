import { describe, expect, it } from "vitest";
import { getConnectionAction } from "@/lib/db-state";

describe("MongoDB connection recovery", () => {
  it("reuses an established connection", () => {
    expect(getConnectionAction(1, true)).toBe("reuse");
    expect(getConnectionAction(1, false)).toBe("reuse");
  });

  it("waits for an in-flight connection attempt", () => {
    expect(getConnectionAction(2, true)).toBe("wait");
  });

  it.each([0, 2, 3])("starts a new connection for readyState %i when no attempt is pending", (state) => {
    expect(getConnectionAction(state, false)).toBe("connect");
  });

  it("reconnects after a dropped or disconnected connection", () => {
    expect(getConnectionAction(0, true)).toBe("connect");
    expect(getConnectionAction(3, true)).toBe("connect");
  });
});
