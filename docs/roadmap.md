# Product Roadmap

1. Foundation: Next.js, strict TypeScript, Tailwind, Zod, MongoDB connection, environment validation, health endpoint, CI/build verification. (Complete)
2. Identity and tenancy: authentication, tenant onboarding, memberships, role permissions, tenant and branch isolation tests. (Complete)
3. Restaurant setup: branch settings, floor/table management, QR credentials, staff invitations. (Complete)
4. Menu management: localized categories/items, modifiers, pricing, availability, branch-scoped APIs and validation. (Complete)
5. Ordering: public QR menu and cart, server-side price validation, idempotent order creation, table sessions, branch-scoped staff order queue, role-based status transitions, session closure, and lifecycle tests. (Complete)
6. Kitchen display: branch-scoped queue, reconnect recovery, elapsed timers, menu-item station routing, independent item preparation states, atomic item transitions, and queue/workflow tests. (Complete)
7. POS and billing: branch-scoped open table checks, fixed/percentage discounts, VAT/service charge recalculation, split tender, idempotent payment ledger, transactional settlement, checkout lock, printable receipts. (Complete)
8. MVP hardening: production readiness probe, environment validation, secure response headers, keyboard navigation, tenant isolation and recovery tests, operational verification. (Complete)
9. Local payments: tenant-scoped SSLCommerz hosted checkout, encrypted credentials, verified IPN/payment validation, idempotent ledger, risk review. (Complete; direct bKash/Nagad APIs and refunds remain follow-up work)
10. Guest retention: guest profiles, consent-aware QR capture, tenant-scoped directory, consent revocation. (Complete; outbound campaigns are not included)
11. SaaS growth: plan catalog, 14-day trial lifecycle, server-side branch/table/menu/staff quotas, transactional quota checks, subscription and usage dashboard, last-30-day order analytics. (Implementation in progress; subscription payment collection requires a dedicated provider)
12. Production hardening: security review, load tests, monitoring, incident alerts, operational runbooks. (Remaining)

See [saas-growth.md](./saas-growth.md) for current plan limits and billing boundaries.
