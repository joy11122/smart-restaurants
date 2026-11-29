# Production security review

## Controls verified in the application

- Tenant-owned data is scoped by tenant ID; branch resources additionally require branch membership or assignment. Authorization is performed on the server rather than trusting browser-supplied tenant IDs.
- Public QR access uses revocable, high-entropy table tokens. MongoDB document IDs are not authorization credentials.
- Order totals, modifiers, discounts, taxes, and payment settlement are calculated or verified server-side.
- Payment credentials are encrypted at rest; SSLCommerz notifications are validated server-to-server before ledger settlement. Risky or mismatched transactions are held for review.
- Authentication uses verified email for credentials accounts, hashed passwords, and a database-backed rate-limit bucket. Guest ordering has a separate table-scoped rate limit.
- Logs use allowlisted event, route-template, method, and error-class fields; exception messages, stacks, request bodies, credentials, and user data are excluded.
- Production responses include HSTS and baseline browser security headers. HSTS deliberately omits `includeSubDomains` because tenant custom domains may be customer-controlled.

## Release-gate review

Run these checks against an isolated staging environment before public launch:

1. Test cross-tenant and cross-branch reads and mutations with two unrelated tenant accounts.
2. Verify owner, manager, kitchen, and staff permissions for every protected workflow.
3. Rotate and revoke QR tokens; verify old tokens stop resolving.
4. Replay identical QR order and payment notifications; verify exactly-once financial effects.
5. Test malformed, oversized, and unexpected content types on public and webhook endpoints.
6. Confirm authentication and QR rate limits behave consistently across multiple server instances.
7. Verify secrets are server-only, production HTTPS is enforced, and no secrets appear in browser bundles or logs.
8. Review dependency advisories and the latest CI checks before every production promotion.
9. Complete an independent penetration test and a manual accessibility review before handling significant customer volume.

## Known residual risks / external work

- Automated CI E2E tests mock QR APIs; they do not replace database-backed multi-tenant, payment, or kitchen integration tests.
- A staging penetration test, production-like database benchmark, and manual device/browser accessibility audit have not been run by CI.
- Security headers are defense in depth, not a complete Content Security Policy or independent security audit.
- Rate-limit buckets use MongoDB TTL cleanup, which is asynchronous; expiry is not an exact deletion deadline.
- Configure hosting-level WAF/bot protection and alerting. Do not expose database, auth, payment, or internal diagnostic details in public health endpoints.
