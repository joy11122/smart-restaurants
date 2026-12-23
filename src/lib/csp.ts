/**
 * Builds the per-request CSP used by the Next.js proxy.
 * The nonce must be cryptographically random and unique for every response.
 */
export function buildContentSecurityPolicy(nonce: string): string {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(nonce)) {
    throw new Error("Invalid CSP nonce.");
  }

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self' https://accounts.google.com https://*.sslcommerz.com",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https: wss:",
    "frame-src 'self' https://accounts.google.com https://*.sslcommerz.com",
  ].join("; ");
}
