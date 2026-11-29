# Production operations and incident runbooks

## Deployment prerequisites

Configure these server-side values in the production deployment:

- `MONGODB_URI` and `MONGODB_DB_NAME`
- `AUTH_SECRET`
- `PLATFORM_ADMIN_EMAILS` with the verified email address(es) of platform administrators (comma-separated). Matching accounts receive platform-admin access after successful sign-in; keep this list restricted to trusted operators.
- `NEXT_PUBLIC_APP_URL` using the canonical HTTPS origin
- `PAYMENT_ENCRYPTION_KEY` when SSLCommerz credentials are configured
- Google OAuth credentials and email delivery credentials only when those features are enabled

Never commit production secrets or expose them through `NEXT_PUBLIC_*` variables. Keep a separate staging database and payment sandbox account.

## Monitoring and alert configuration

The application exposes two probes:

- `GET /api/health`: process/liveness probe; expected HTTP 200.
- `GET /api/health/ready`: MongoDB readiness probe; expected HTTP 200 only while the database is reachable, otherwise HTTP 503.

Configure an external uptime monitor against both endpoints. Alert on:
- Any liveness failure for 2 consecutive checks.
- Readiness failures for 2 consecutive checks or sustained failure for 2 minutes.
- Elevated HTTP 5xx rate, latency, and database connection errors.
- Failed deployment or failed CI on the main branch.
- Payment intents stuck in pending/review beyond the merchant's reconciliation window.

Use the hosting provider's runtime logs/metrics and configure notifications to an actively monitored email or incident channel. Add an on-call owner and test each alert destination before launch. This repository does not silently send alerts: external monitoring credentials and destinations must be configured by the operator.


## Controlled read-only load test

Use the k6 script from a staging environment with isolated data:

```sh
k6 run -e BASE_URL=https://staging.example.com load-tests/read-only.js
```

The default test targets only `/api/health`, ramps from 5 to 25 virtual users, and checks for less than 1% request failures and p95 latency below 1 second. To test another read-only endpoint, pass `-e LOAD_TEST_PATH=/api/health/ready`. Increase load gradually only after reviewing database and hosting limits. Do not point this script at production without an approved change window, and do not use mutating order, POS, or payment endpoints in a generic load test.

## Incident response checklist

1. Acknowledge the alert and record start time, affected tenant/branch scope, and incident owner.
2. Check deployment status and recent changes; roll back the last known bad deployment when appropriate.
3. Check liveness, readiness, database provider status, and sanitized server logs.
4. Preserve payment and audit records. Never manually mark a payment successful based only on a browser redirect.
5. Communicate customer impact without sharing another tenant's data or internal secrets.
6. Record timeline, root cause, remediation, and follow-up tests after recovery.

## Runbook: database unavailable

1. Check `/api/health` and `/api/health/ready`.
2. Check MongoDB provider status, network access rules, connection limits, and credential rotation.
3. Confirm `MONGODB_URI` and `MONGODB_DB_NAME` are configured in the active deployment environment.
4. Do not disable tenant authorization or switch to an unverified database.
5. Restore connectivity, verify readiness returns 200, then test login, QR menu reads, order creation, and POS reads in staging.

## Runbook: payment delayed or disputed

1. Locate the payment intent and compare its tenant, branch, amount, currency, and transaction ID.
2. Validate the transaction through the provider's server-side validation API.
3. Keep mismatched, risky, duplicate, or closed-session transactions in manual review.
4. Reconcile provider settlement records against the internal payment ledger.
5. Never retry a financial mutation without the idempotency key and a confirmed provider state.

## Runbook: authentication or elevated error rate

1. Check recent deployment, OAuth provider status, email provider status, and database readiness.
2. Review safe event names and error classes; do not enable logging of passwords, tokens, request bodies, or raw exception messages.
3. Apply temporary hosting/WAF controls if abuse is suspected.
4. Rotate compromised credentials and invalidate affected sessions/tokens as appropriate.
5. Verify sign-in, email verification, password reset, and tenant isolation after recovery.

## Backup and recovery

Enable automated MongoDB backups and point-in-time recovery with the database provider. Define and document business-approved RPO/RTO targets, restrict restore permissions, and perform a restore drill into an isolated database at least quarterly. A backup is not considered verified until a restore has been tested.
