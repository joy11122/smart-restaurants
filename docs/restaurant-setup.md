# Phase 3 — Restaurant Setup

## Implemented
- Tenant-scoped branch listing and owner-only branch creation.
- Branch profile settings: address, city, phone, timezone, service charge, VAT and receipt footer.
- Dining table records scoped to both tenant and branch, with capacity, section and availability state.
- Unique table names within a branch and generated public QR links.
- QR credential rotation invalidates the previous link.
- Owner/manager authorization for branch settings and table operations; owner-only branch creation and table deletion.
- Staff invitations remain available from Phase 2 and are scoped to tenant and branch permissions.

## Operational notes
- QR URLs are stable public identifiers, not authentication credentials; the public QR ordering route is delivered in Phase 5.
- Branch currency inherits the tenant's immutable BDT currency; timezone defaults to Asia/Dhaka.
- Table state changes are administrative at this stage; live occupancy/order synchronization arrives with Ordering and KDS phases.
