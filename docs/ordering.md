# QR Ordering

Guests scan the per-table QR URL created during table setup. The public menu is available at `/q/:token`; its data endpoint is `GET /api/public/menu/:token`. A valid token must resolve to an active branch and a tenant in trial or active status. Inactive and reserved tables are not orderable.

Guests can add available menu items and modifier choices to a cart, add a kitchen note, and submit an order through `POST /api/public/orders/:token`. The browser sends item IDs, quantities, modifier group IDs, and option IDs only. The server re-reads all menu records within the QR table's tenant and branch, verifies active categories and available items/options, checks modifier selection bounds, and recalculates all line and order totals. Client totals are never trusted.

The order endpoint applies a shared database-backed limit of 12 attempts per table per minute. Each request includes an idempotency key; a unique tenant/branch/key index prevents duplicate order creation when a client retries. The browser retains the same key after a failed network attempt and generates a new one when cart contents or the note change.

The first successful order opens a table session and marks the table occupied. Orders begin in `pending` status and retain item/modifier name and price snapshots. Service charge is calculated from subtotal; VAT is calculated from subtotal plus service charge. Currency is taken from the tenant configuration.

The public guest flow does not require a guest account. Staff order queues, order acceptance/state transitions, session settlement/closure, and customer payment are handled in later phases.
