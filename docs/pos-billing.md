# POS and Billing

The cashier workspace is available at `/dashboard/:tenantId/pos` to owners, managers, and cashiers. It lists open table sessions for the selected branch and combines non-cancelled orders into one check.

## Billing rules
- The server calculates check subtotal from saved order snapshots; browser totals are never trusted.
- Fixed and percentage discounts are applied to subtotal before branch service charge and VAT are recalculated.
- Discounts are locked after the first payment is recorded.
- Branch service-charge and VAT settings remain the source of truth for POS recalculation.

## Payments
- Supported tender types: cash, card, mobile money, bank transfer, and other/manual tender.
- Each payment is a separate immutable ledger record with a per-session idempotency key, receiving staff member, amount, optional reference, and timestamp.
- Split tender is supported by recording multiple payments until the outstanding amount is zero.
- Cash records the amount tendered and calculates change; only the amount applied to the bill reduces the outstanding balance.
- Payment writes use a MongoDB transaction and compare-and-set on the table session version and settled amount. The payment ledger record and session balance commit together; concurrent payment/discount attempts are rejected without leaving orphaned payment records. The POS browser reuses the same idempotency key after network failures, including page refreshes, so a retry cannot create a second payment.
- New QR orders atomically reserve a check version. Once settlement begins or a discount/check recalculation is saved, additional QR orders are rejected to avoid changing a bill after its total has been set.
- Payment is accepted only after all non-cancelled orders are served. A session can only close after it is fully paid and all orders are served or cancelled.

## Receipts
The POS screen includes an itemized receipt with order numbers, modifiers, discounts, taxes, service charge, payment breakdown, paid amount, balance, cash received, change, branch details, and configured receipt footer. Use the browser print action to print or save as PDF.

## Operational notes
- Payment methods other than cash are manual tender records; no card terminal or mobile-wallet gateway is integrated in this phase.
- This phase records settlement and receipts; automated refunds and payment-provider webhooks are part of the later Local Payments phase.
