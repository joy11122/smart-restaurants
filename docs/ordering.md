# QR Ordering and Staff Operations

Guests scan the per-table QR URL created during table setup. The public menu is available at `/q/:token`; its data endpoint is `GET /api/public/menu/:token`. A valid token must resolve to an active branch and a tenant in trial or active status. Inactive and reserved tables are not orderable.

Guests can add available menu items and modifier choices to a cart, add a kitchen note, and submit an order through `POST /api/public/orders/:token`. The browser sends item IDs, quantities, modifier group IDs, and option IDs only. The server re-reads all menu records within the QR table's tenant and branch, verifies active categories and available items/options, checks modifier selection bounds, and recalculates all line and order totals. Client totals are never trusted.

The order endpoint applies a database-backed limit of 12 attempts per table per minute. Each request includes an idempotency key; a unique tenant/branch/table/key index prevents duplicate order creation when a client retries. The browser retains the same key after a failed network attempt and generates a new one when cart contents or the note change.

The first successful order opens a table session and marks the table occupied. Orders begin in `pending` status and retain item/modifier name and price snapshots. Service charge is calculated from subtotal; VAT is calculated from subtotal plus service charge. Currency is taken from the tenant configuration.

## Staff order management

The branch-scoped staff workspace is available at `/dashboard/:tenantId/orders`. Owners and managers can move orders through pending → accepted → preparing → ready → served, or cancel pending/accepted orders. Kitchen staff can move accepted orders to preparing and preparing orders to ready. Waiters can accept pending orders and mark ready orders served. Every update is validated server-side against the staff member's active branch membership and role; status updates use the previous status as a concurrency guard.

Open table sessions are visible to branch staff. Owners, managers, and cashiers can close a session only after all of its orders are served or cancelled. Closing a session marks the dining table available again. This action is an operational session close, not a payment or settlement; POS billing and payment collection are part of Phase 7.

The public guest flow does not require a guest account.
