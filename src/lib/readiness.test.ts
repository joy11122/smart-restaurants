import { describe, expect, it } from "vitest";
import { isDatabaseReady } from "@/lib/readiness";

describe("database readiness", () => {
  it.each([0, 2, 3, 99])("reports readyState %i as unavailable", (state) => {
    expect(isDatabaseReady(state)).toBe(false);
  });

  it("reports an established MongoDB connection as ready", () => {
    expect(isDatabaseReady(1)).toBe(true);
  });
});
