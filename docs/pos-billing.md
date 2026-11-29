# POS and Billing (Phase 7)

The authenticated POS workspace is available at `/dashboard/:tenantId/pos` to owner, manager, and cashier memberships. It lists open table sessions and creates one bill per session.

## Bill calculation

The server builds line snapshots from persisted order records. Prices submitted by the browser are never accepted. Monetary values are converted to integer poisha for billing calculations. The service charge is calculated from the subtotal; VAT is calculated from subtotal plus service charge. Fixed discounts are entered in BDT and percentage discounts are bounded at 100%. Branch-configured service-charge and VAT percentages are used.

## Split tender

A check can receive multiple payments until its balance reaches zero. Supported recorded methods are cash, card, manual/bank transfer, bKash, Nagad, and Rocket. The latter three are manual records only in this phase; this does not initiate a gateway transaction or verify a provider webhook. Cash payments record the amount received and calculated change. Non-cash payments must match the amount tendered.

Payment writes use an atomic outstanding-balance condition and an idempotency key to prevent duplicate submissions and overpayment. Every payment records the cashier, method, amount, reference, and timestamp. A check becomes paid when its paid amount equals its total.

## Scope and limitations

This phase currently records payment settlement and prints an itemized receipt in the browser. It does not yet connect to payment gateways, issue refunds, or automatically close a table session. A table session remains an operational lifecycle and must be closed separately after orders are served/cancelled. Payment settlement does not itself release the table.
