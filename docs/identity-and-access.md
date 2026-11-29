# Phase 2 — Identity and Access

## Implemented
- Auth.js credentials sign-in with bcrypt password hashes and JWT sessions.
- Optional Google OAuth; Google sign-in upserts a MongoDB user and records provider-verified email.
- Public registration always assigns platformRole=user. Admin privileges are granted out-of-band only.
- Protected dashboard and platform-admin routes.
- Tenant provisioning derives ownerUserId from the authenticated session, never from request input.
- Registration and tenant creation use Zod validation and safe duplicate-key responses.

## Environment
- MONGODB_URI and MONGODB_DB_NAME
- AUTH_SECRET: generate a long random secret.
- GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET: optional; both enable Google sign-in.
- NEXT_PUBLIC_APP_URL

## Setup
Configure the Google OAuth callback as `{NEXT_PUBLIC_APP_URL}/api/auth/callback/google`.
Grant platform admin only by changing `platformRole: "admin"` on a trusted user document directly in MongoDB. Never expose this field in public forms or APIs.

## Remaining security work
Email/password accounts are not email-verified yet. Email verification delivery, password reset, distributed rate limiting, staff invitations, full audit logs, and tenant/branch permission tests remain follow-up tasks. Do not treat a password account as verified. Production must use HTTPS and a strong AUTH_SECRET. MongoDB transactions require a replica set (Atlas supports this).
