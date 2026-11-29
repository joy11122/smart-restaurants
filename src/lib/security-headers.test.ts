import { describe, expect, it } from "vitest";
import { getSecurityHeaders } from "@/lib/security-headers";

describe("security response headers", () => {
  it("includes baseline browser protections", () => {
    expect(getSecurityHeaders(false)).toEqual(expect.arrayContaining([
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
      { key: "Origin-Agent-Cluster", value: "?1" },
    ]));
  });

  it("adds HSTS only to production responses", () => {
    expect(getSecurityHeaders(false).some((header) => header.key === "Strict-Transport-Security")).toBe(false);
    expect(getSecurityHeaders(true)).toContainEqual({
      key: "Strict-Transport-Security",
      value: "max-age=31536000",
    });
  });

  it("does not force HSTS onto customer-controlled subdomains", () => {
    const hsts = getSecurityHeaders(true).find((header) => header.key === "Strict-Transport-Security");
    expect(hsts?.value).not.toContain("includeSubDomains");
  });
});
