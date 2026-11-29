# System Architecture

## Architecture style
Start as a modular monolith in one Next.js application. Keep business logic in domain modules and route handlers thin. Extract services only when measured load requires it.

## Client applications
- Guest web: mobile-first QR menu and ordering.
- Restaurant workspace: owner and manager administration.
- Kitchen display: branch-scoped live order queue.
- POS: active tables, checks, split tenders, cash reconciliation.
- Platform admin: tenant, subscription, and support operations.

## Domain modules
Identity/access; tenancy; catalog; floor/tables; ordering; kitchen; billing; payments; guest engagement; reporting; subscriptions.

## Multi-tenant security
Every tenant-owned document includes tenantId; branch-scoped records also include branchId. Resolve tenant and branch access from authenticated membership on the server. Never authorize using a tenant ID supplied only by the browser. Use tenant-first compound indexes. Public QR access uses a high-entropy, revocable QR token mapped server-side to a table. Do not expose MongoDB IDs as authorization credentials.

Membership is separate from User so one person can work with multiple restaurant tenants. Role permissions are enforced server-side and branch grants narrow access further.

## Order and payment invariants
- Calculate prices, discounts, VAT, and service charges on the server.
- Persist order item names, options, unit prices, and tax treatment as immutable snapshots.
- Enforce explicit order state transitions and reject invalid transitions.
- Use MongoDB transactions for multi-document settlement when the deployment supports replica sets.
- Verify gateway signatures and amounts before marking payments successful.
- Make webhook handling idempotent using provider event IDs.
- Never mark an order paid from a client redirect alone.

## Real-time
MongoDB is the source of truth. After a committed order write, publish events to tenant-and-branch-scoped channels. KDS clients subscribe only after server-side authorization. Use Socket.IO with a dedicated Node runtime/service where persistent WebSocket support is needed; do not treat Vercel serverless functions as a persistent Socket.IO host. A managed realtime provider is an alternative.

## Bangladesh defaults
Currency BDT, stored as integer poisha where fractional precision is required. Timezone Asia/Dhaka; persist timestamps in UTC. Locale keys bn, en, bi. VAT and service charge are tenant/branch configurable and copied to order snapshots. Cash/manual settlement is the MVP payment path; gateway adapters follow in Phase 2.
