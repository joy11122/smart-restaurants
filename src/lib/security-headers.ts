export type SecurityHeader = { key: string; value: string };

export function getSecurityHeaders(isProduction = process.env.NODE_ENV === "production"): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "X-DNS-Prefetch-Control", value: "on" },
    { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
    { key: "Origin-Agent-Cluster", value: "?1" },
  ];

  // HSTS is emitted only for HTTPS production deployments. Avoid includeSubDomains
  // because tenant custom domains may be hosted beneath customer-controlled zones.
  if (isProduction) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000" });

    // CSP is generated per request in src/proxy.ts so Next.js can attach a fresh nonce.
    // The proxy sends it in Report-Only mode until browser testing is complete.
  }

  return headers;
}
