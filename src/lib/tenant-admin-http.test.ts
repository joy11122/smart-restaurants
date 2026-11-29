import { describe, expect, it } from "vitest";
import { getTenantAdminErrorResponse } from "@/lib/tenant-admin-http";

describe("tenant admin API error mapping", () => {
  it("maps invalid IDs to a safe 400 response", () => {
    expect(getTenantAdminErrorResponse(new Error("Invalid tenant ID."))).toEqual({
      error: "Invalid tenant.",
      status: 400,
    });
  });

  it("maps missing tenants to 404 without exposing service details", () => {
    expect(getTenantAdminErrorResponse(new Error("Tenant not found."))).toEqual({
      error: "Tenant not found.",
      status: 404,
    });
  });

  it("maps invalid tenant state transitions to 409", () => {
    expect(getTenantAdminErrorResponse(new Error("Tenant not found or is not suspended."))).toEqual({
      error: "This tenant cannot perform that action in its current state.",
      status: 409,
    });
  });

  it("does not expose unexpected database or system error messages", () => {
    const secret = "mongodb://user:password@cluster.example/private";
    expect(getTenantAdminErrorResponse(new Error(secret))).toBeNull();
    expect(getTenantAdminErrorResponse("sensitive error")).toBeNull();
  });
});
