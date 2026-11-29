# Tenant Self-Service Onboarding

## Product decision
Restaurant owners self-register. Provisioning creates a tenant, default branch, owner membership, and a 14-day trial subscription. Admin approval is optional and configurable; platform administrators retain approval, suspension, and reactivation controls.

## Provisioning invariants
- The authenticated user ID is supplied by the server session, never accepted from the request body.
- Create tenant, default branch, owner membership, and trial subscription in one MongoDB transaction.
- MongoDB Atlas must run as a replica set (Atlas clusters do) for transaction support.
- Tenant slug is globally unique. Branch slug is unique within its tenant.
- One user may belong to multiple tenants.
- Trial duration is a server-side policy, not a client-provided value.
- Tenant status and subscription status are separate: platform suspension always blocks access regardless of payment status.
- Re-activation must not silently grant a paid plan; subscription entitlements are evaluated separately.

## Trial defaults
- Plan: trial
- Duration: 14 days
- Currency: BDT
- Timezone: Asia/Dhaka
- Default branch: Main branch

## Admin governance
- Approve: pending review or trialing tenant to active.
- Suspend: any tenant to suspended, with actor and reason recorded.
- Reactivate: suspended tenant to trialing; billing status remains independently evaluated.

## Remaining integration work
Authentication/session issuance, platform-admin authorization, registration API, slug availability UI, email verification, trial-expiry scheduler, audit log events, rate limits, and end-to-end tests must be implemented before onboarding is production-enabled.
