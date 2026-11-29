# MVP Hardening (Phase 8)

## Implemented safeguards

- `GET /api/health` remains a lightweight process/liveness check.
- `GET /api/health/ready` verifies that the MongoDB connection can be established and is in the connected state. It returns HTTP 503 when the database is unavailable and disables caching.
- Production environment validation fails closed when `MONGODB_URI` is missing.
- MongoDB connection management retries after a disconnected/dropped connection instead of returning a stale cached connection.
- Global response headers disable MIME sniffing and framing, constrain browser permissions, and set a strict referrer policy.
- Keyboard users receive a skip-to-main-content link, consistent focus-visible outlines, and reduced-motion support.
- Automated tests cover tenant/branch membership boundaries, production environment validation, database readiness/reconnect states, kitchen queue rules, billing precision, safe structured logging, and safe platform-admin tenant error mapping.
- Safe structured logging is used across authentication, registration, password reset/verification, invitations, tenant provisioning/admin actions, branch setup, public menu and QR ordering, kitchen, order management, tables/sessions, and POS failure paths. Logs contain only allowlisted event, error-class, route-template, and method metadata; they do not serialize exception messages, stacks, credentials, database URIs, request bodies, or user data.
- Expected tenant-admin validation/state errors retain deliberate 400/404/409 responses; unexpected failures return a generic 500 and are logged safely.
- CI runs TypeScript, ESLint, unit tests, Playwright browser tests, and a production build.

## Deployment checks

Before promoting a deployment:

1. Configure `MONGODB_URI`, `MONGODB_DB_NAME`, `AUTH_SECRET`, and `NEXT_PUBLIC_APP_URL` in the deployment environment.
2. Confirm `/api/health` returns HTTP 200.
3. Confirm `/api/health/ready` returns HTTP 200 while MongoDB is reachable.
4. Temporarily test with an unavailable database in a non-production preview and confirm readiness returns HTTP 503 without exposing connection details.
5. Verify sign-in, tenant creation, branch membership, QR ordering, kitchen status transitions, POS split payments, and table closure using separate test accounts/tenants.
6. Verify keyboard-only navigation, visible focus, reduced-motion preference, mobile layout, and printed receipts.
7. Review GitHub Actions for typecheck, lint, tests, Playwright E2E, production build, and dependency advisories.

## Known limitations

- Current Playwright E2E coverage mocks the QR menu/order APIs. It verifies browser rendering, cart submission/idempotency payload, and safe unavailable-menu state, but does not replace database-backed end-to-end tests for tenant isolation, payment, and kitchen workflows.
- No production-like database load test or hands-on browser/device accessibility audit has been executed from this repository workflow. Complete these against a staging deployment with isolated test data before public launch.
- Security headers are baseline protections, not a replacement for a full Content Security Policy or an independent security review.
- External payment provider verification, refunds, production alerting, and operational runbooks remain later roadmap work.
