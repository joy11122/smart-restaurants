# Kitchen Display System

The authenticated kitchen display is available at `/dashboard/:tenantId/kitchen`. Only owner, manager, and kitchen memberships can open it. The branch selector contains only active branches assigned to the current membership.

The kitchen queue API is `GET /api/tenants/:tenantId/branches/:branchId/kitchen/orders`. It verifies the current session, active tenant membership, branch assignment, and kitchen-display role on every request. It returns only pending, accepted, and preparing orders for the selected tenant and branch, oldest first, with table names and order item snapshots. It never returns guest contact data or payment information.

The browser subscribes to a branch-scoped Server-Sent Events endpoint backed by MongoDB change streams. Order inserts and updates trigger an immediate queue refresh. The stream sends heartbeats, is capped at 60 seconds per serverless invocation, and the browser reconnects automatically. A 30-second safety refresh remains active while push is connected; if the change stream is unavailable, the client falls back to five-second polling. Tab visibility and browser reconnect events also trigger an immediate refresh. The queue is reloaded after reconnect, recovering changes made while offline.

Each order shows its table, item quantities, selected modifiers, kitchen note, and elapsed time in its current state. The timer uses `statusUpdatedAt`, falling back to `createdAt` for older records. Status changes update `statusUpdatedAt`. At ten minutes the timer receives a warning treatment; at twenty minutes it receives an alert treatment.

Owners and managers can accept pending orders. Kitchen staff, owners, and managers can move each accepted order line from pending to preparing and then ready. Item updates use a dedicated branch-scoped API with an atomic item-status match to prevent stale concurrent writes. The parent order moves to preparing when the first item starts and becomes ready only after every item is ready; the general order-status API enforces the same completion rule. Waiters and cashiers cannot access the kitchen display.

## Station routing and item completion

Menu items can be assigned to a kitchen station (General, Hot Kitchen, Cold Kitchen, Grill, Bar, or Dessert). The selected station is copied into each QR order line as a snapshot, so later menu edits do not reroute orders that are already placed.

The kitchen board groups each order's lines by station. Menu managers can assign or change a station on existing menu items. After an order is accepted, each line can independently move from pending to preparing and then ready. The API checks the user's branch membership and kitchen role, validates one-step transitions, and uses an atomic item-status match to reject stale concurrent updates. The parent order moves to preparing when the first item starts and becomes ready only after every line is ready. Existing order records without a station are shown under General; legacy line items without generated subdocument IDs remain visible but cannot be independently updated.
