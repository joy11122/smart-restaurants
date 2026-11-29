import { afterEach, describe, expect, it, vi } from "vitest";
import { logServerError } from "@/lib/server-logger";

describe("safe structured server logger", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs structured metadata without exposing error messages or stacks", () => {
    const output = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = "mongodb://user:password@cluster.example/private-db";
    logServerError("orders.create.failed", new Error(secret), {
      route: "/api/public/orders/:token",
      method: "POST",
    });

    expect(output).toHaveBeenCalledOnce();
    const record = JSON.parse(String(output.mock.calls[0][0])) as Record<string, string>;
    expect(record).toMatchObject({
      level: "error",
      event: "orders.create.failed",
      errorType: "Error",
      route: "/api/public/orders/:token",
      method: "POST",
    });
    expect(JSON.stringify(record)).not.toContain(secret);
    expect(JSON.stringify(record)).not.toContain("password");
  });

  it("replaces unsafe event and route labels", () => {
    const output = vi.spyOn(console, "error").mockImplementation(() => {});
    logServerError("failure\nsecret", "sensitive-value", {
      route: "/api/orders?token=secret",
      method: "GET",
    });

    const record = JSON.parse(String(output.mock.calls[0][0])) as Record<string, string>;
    expect(record.event).toBe("server_error");
    expect(record.errorType).toBe("UnknownError");
    expect(record.route).toBe("unknown");
    expect(JSON.stringify(record)).not.toContain("secret");
  });
});
