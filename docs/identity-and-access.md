# Phase 2 — Identity and Access

## Implemented
- Auth.js credentials login with bcrypt (cost 12), JWT sessions and optional Google OAuth.
- Google OAuth accepts only provider-verified email addresses.
- Email/password registration requires email verification before sign-in.
- Single-use, hashed, expiring verification and password-reset tokens.
- Resend verification and password-reset request flows use non-enumerating responses.
- Password reset invalidates outstanding reset tokens.
- Public registration always assigns platformRole=user; admin role is granted out-of-band only.
- Protected dashboard and platform-admin routes.
- Tenant creation derives ownerUserId from the authenticated session.
- Zod validation and safe duplicate-key handling.
- MongoDB-backed fixed-window rate limits for registration, tenant creation, credential login, verification and password reset.
- Platform-admin tenant approval, suspension and reactivation API/UI.
- Audit records for platform-admin tenant state changes and staff invitation acceptance.
- Staff invitation creation and one-time acceptance, scoped to tenant membership and branch permissions.
- Tenant/branch access helper checks membership, tenant status and assigned branch.
- GitHub Actions CI runs typecheck, lint, Vitest authorization tests and production build on main pushes and pull requests.

## Environment
- MONGODB_URI
- MONGODB_DB_NAME=smart_restaurants
- AUTH_SECRET (long random secret)
- NEXT_PUBLIC_APP_URL
- GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (optional)
- RESEND_API_KEY
- AUTH_EMAIL_FROM (sender must be verified in Resend for production)

## Setup
Configure the Google OAuth callback as `{NEXT_PUBLIC_APP_URL}/api/auth/callback/google`.
Grant platform admin only by changing `platformRole: "admin"` on a trusted user document directly in MongoDB.
For production email, verify a sending domain in Resend and set AUTH_EMAIL_FROM to that domain. Without RESEND_API_KEY, email messages cannot be delivered; registration can be created but credentials sign-in remains blocked until email is verified.

## Security notes and remaining work
- Rate-limit buckets are stored in MongoDB; TTL deletion is asynchronous.
- Tenant/branch helper is available to all tenant operations; each future route must call it and enforce role-specific permissions.
- Initial automated tenant/branch authorization coverage protects malformed IDs, membership status, tenant status and branch assignment. Broader route-level authorization and full audit coverage remain for Phase 8 hardening.
- MongoDB transactions require a replica set (Atlas supports this).
