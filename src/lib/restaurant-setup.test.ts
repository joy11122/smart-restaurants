import { describe, expect, it } from "vitest";
import { createBranchSchema, createTableSchema, updateTableSchema } from "@/validations/restaurant-setup";

describe("restaurant setup validation", () => {
  it("accepts Bangladesh branch defaults and bounded charge settings", () => {
    const result = createBranchSchema.safeParse({
      name: "Dhanmondi Branch", slug: "dhanmondi", address: "House 12, Road 4", city: "Dhaka",
      timezone: "Asia/Dhaka", serviceChargePercent: 5, vatPercent: 7.5,
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.serviceChargePercent).toBe(5);
  });

  it("rejects malformed branch slugs and excessive tax values", () => {
    expect(createBranchSchema.safeParse({
      name: "Branch", slug: "Invalid Slug", address: "Road 1, Dhaka", city: "Dhaka", vatPercent: 40,
    }).success).toBe(false);
  });

  it("validates table capacity and defaults the section", () => {
    expect(createTableSchema.parse({ name: "T1" })).toMatchObject({ name: "T1", section: "Main", capacity: 4 });
    expect(createTableSchema.safeParse({ name: "T2", capacity: 31 }).success).toBe(false);
  });

  it("allows only supported table statuses", () => {
    expect(updateTableSchema.safeParse({ status: "occupied" }).success).toBe(true);
    expect(updateTableSchema.safeParse({ status: "cleaning" }).success).toBe(false);
  });
});
