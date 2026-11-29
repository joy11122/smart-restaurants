# MVP Hardening (Phase 8)

## Implemented safeguards

- `GET /api/health` remains a lightweight process/liveness check.
- `GET /api/health/ready` verifies that the MongoDB connection can be established and is in the connected state. It returns HTTP 503 when the database is unavailable and disables caching.
- Production environment validation now fails closed when `MONGODB_URI` is missing.
- MongoDB connection management retries after a disconnected/dropped connection instead of returning a stale cached connection.
- Global response headers disable MIME sniffing and framing, constrain browser permissions, and set a strict referrer policy.
- Keyboard users receive a skip-to-main-content link, consistent focus-visible outlines, and reduced-motion support.
- Automated tests cover tenant/branch membership boundaries, production environment validation, database readiness/reconnect states, kitchen queue rules, billing precision, and safe structured logging.
- The branch order-list API now logs structured event/error-class/route metadata without serializing exception messages, stacks, credentials, database URIs, request bodies, or user data.

## Deployment checks

Before promoting a deployment:

1. Configure `MONGODB_URI`, `MONGODB_DB_NAME`, `AUTH_SECRET`, and `NEXT_PUBLIC_APP_URL` in the deployment environment.
2. Confirm `/api/health` returns HTTP 200.
3. Confirm `/api/health/ready` returns HTTP 200 while MongoDB is reachable.
4. Temporarily test with an unavailable database in a non-production preview and confirm readiness returns HTTP 503 without exposing connection details.
5. Verify sign-in, tenant creation, branch membership, QR ordering, kitchen status transitions, POS split payments, and table closure using separate test accounts/tenants.
6. Verify keyboard-only navigation, visible focus, reduced-motion preference, mobile layout, and printed receipts.
7. Review GitHub Actions for typecheck, lint, tests, production build, and dependency advisories.

## Known limitations

- CI currently runs unit/helper tests and a production build; browser-driven end-to-end tests are not yet configured.
- Structured logging is introduced for the branch order-list failure path; remaining API catch blocks still need migration.
- Security headers are baseline protections, not a replacement for a full Content Security Policy or a security review.
- Dependency advisories are reported in CI and must be reviewed; they are not automatically treated as a clean audit.
- External payment provider verification, refunds, load testing, and production alerting remain later roadmap work.
