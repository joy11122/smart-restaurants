# Product Roadmap

1. Foundation: Next.js, strict TypeScript, Tailwind, Zod, MongoDB connection, environment validation, health endpoint, CI/build verification. (Complete)
2. Identity and tenancy: authentication, tenant onboarding, memberships, role permissions, tenant and branch isolation tests. (Complete)
3. Restaurant setup: branch settings, floor/table management, QR credentials, staff invitations. (Complete)
4. Menu management: localized categories/items, modifiers, pricing, availability, branch-scoped APIs and validation. (Complete)
5. Ordering: public QR menu and cart, server-side price validation, idempotent order creation, table sessions, branch-scoped staff order queue, role-based status transitions, session closure, and lifecycle tests. (Complete)
6. Kitchen display: branch-scoped queue, MongoDB change-stream push with polling fallback, reconnect recovery, elapsed timers, menu-item station routing, independent item preparation states, atomic item transitions, and queue/workflow tests. (Complete)
7. POS and billing: branch-scoped open table checks, fixed/percentage discounts, VAT/service charge recalculation, cash/card/mobile/bank split tender, cash change, idempotent payment ledger, transactional settlement, checkout lock, printable receipts. (Complete)
8. MVP hardening: production readiness probe, environment validation, secure response headers, keyboard navigation, tenant isolation and recovery tests, operational verification. (In progress)
9. Local payments: bKash, Nagad, Rocket, cards, SSLCommerz adapters, verified webhooks, refunds.
10. Guest retention: guest profiles, consent, loyalty ledger, coupons, review prompts.
11. SaaS growth: plans, trials, billing, usage limits, multi-branch controls, analytics.
12. Production hardening: security review, load tests, monitoring, incident alerts, operational runbooks.
