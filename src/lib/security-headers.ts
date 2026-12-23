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

    // Start in Report-Only mode: collect policy violations without blocking resources.
    // Keep this intentionally observable and review reports before enforcing a policy.
    headers.push({
      key: "Content-Security-Policy-Report-Only",
      value: [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'self' https://accounts.google.com https://*.sslcommerz.com",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        "connect-src 'self' https: wss:",
        "frame-src 'self' https://accounts.google.com https://*.sslcommerz.com",
      ].join("; "),
    });
  }

  return headers;
}
