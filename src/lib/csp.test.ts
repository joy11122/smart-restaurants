import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy } from "@/lib/csp";

describe("per-request Content Security Policy", () => {
  it("allows nonce-authorized scripts without unsafe-inline", () => {
    const policy = buildContentSecurityPolicy("dGVzdC1ub25jZQ==");
    expect(policy).toContain("script-src 'self' 'nonce-dGVzdC1ub25jZQ==' 'strict-dynamic'");
    expect(policy).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it("rejects an invalid nonce", () => {
    expect(() => buildContentSecurityPolicy("not a nonce")).toThrow("Invalid CSP nonce.");
  });
});
