# Kitchen Display System

The authenticated kitchen display is available at `/dashboard/:tenantId/kitchen`. Only owner, manager, and kitchen memberships can open it. The branch selector contains only active branches assigned to the current membership.

The kitchen queue API is `GET /api/tenants/:tenantId/branches/:branchId/kitchen/orders`. It verifies the current session, active tenant membership, branch assignment, and kitchen-display role on every request. It returns only pending, accepted, and preparing orders for the selected tenant and branch, oldest first, with table names and order item snapshots. It never returns guest contact data or payment information.

The browser refreshes the queue every five seconds while the page is visible. It refreshes immediately when the tab becomes visible or the browser reconnects, pauses background polling while hidden, and displays connection/last-refresh status. This is polling-based near-real-time delivery, not a WebSocket push channel. The current queue is fetched again after reconnect, so changes made while offline are recovered.

Each order shows its table, item quantities, selected modifiers, kitchen note, and elapsed time in its current state. The timer uses `statusUpdatedAt`, falling back to `createdAt` for older records. Status changes update `statusUpdatedAt`. At ten minutes the timer receives a warning treatment; at twenty minutes it receives an alert treatment.

Kitchen staff can move accepted orders to preparing and preparing orders to ready. Owners and managers can also accept pending orders. All writes go through the existing branch-scoped order status API, which enforces the role transition matrix and uses the previous status as a concurrency guard. Waiters and cashiers cannot access the kitchen display.

## Station routing and item completion

Menu items can be assigned to a kitchen station (General, Hot Kitchen, Cold Kitchen, Grill, Bar, or Dessert). The selected station is copied into each QR order line as a snapshot, so later menu edits do not reroute orders that are already placed.

The kitchen board groups each order's lines by station. After an order is accepted, each line can independently move from pending to preparing and then ready. The API checks the user's branch membership and kitchen role, validates one-step transitions, and uses an atomic item-status match to reject stale concurrent updates. The parent order moves to preparing when the first item starts and becomes ready only after every line is ready. Existing order records without a station are shown under General; legacy line items without generated subdocument IDs remain visible but cannot be independently updated.
