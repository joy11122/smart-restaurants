# POS and Billing (Phase 7)

The authenticated POS workspace is available at `/dashboard/:tenantId/pos` to owner, manager, and cashier memberships. It lists open table sessions and creates a bill from orders that have not already been billed. Each table session may have multiple paid checks over time, but only one open check at a time.

## Bill calculation

The server builds line snapshots from persisted order records. Prices submitted by the browser are never accepted. Monetary values are converted to integer poisha for billing calculations. The service charge is calculated from the subtotal; VAT is calculated from subtotal plus service charge. Fixed discounts are entered in BDT and percentage discounts are bounded at 100%. Branch-configured service-charge and VAT percentages are used. Only owners and managers can authorize discounts; cashiers can collect payments.

## Split tender

A check can receive multiple payments until its balance reaches zero. Supported recorded methods are cash, card, manual/bank transfer, bKash, Nagad, and Rocket. The latter three are manual records only in this phase; this does not initiate a gateway transaction or verify a provider webhook. Cash payments record the amount received and calculated change. Non-cash payments must match the amount tendered.

Payment writes use an atomic outstanding-balance condition and a per-check idempotency key to prevent duplicate submissions and overpayment. The browser retains the key across network retries, including page refreshes. Each payment records the cashier, method, amount, reference, and timestamp. The check is marked paid atomically when its paid amount reaches its total.

## Table lifecycle and receipts

An open bill temporarily blocks new QR orders for that table session so the check cannot silently omit newly submitted items. After a check is paid, further orders may be placed and billed as a separate check. A table session can be closed only after every non-cancelled order is served and included in a paid check. Closing the session releases the table.

The POS displays an itemized receipt with subtotal, service charge, VAT, discount, paid amount, outstanding balance, and payment/change details. Receipts can be printed from the browser.

## Scope and limitations

This phase records payment settlement and manual payment references. It does not yet connect to payment gateways, verify provider transactions, issue refunds, or reconcile external card terminals. Gateway adapters and verified webhooks are part of Phase 9.
