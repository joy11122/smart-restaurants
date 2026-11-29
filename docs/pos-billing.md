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
- Cash, card terminal, mobile money, and bank transfer entries remain manual tenders unless the SSLCommerz online checkout is used.
- Online provider settlements are recorded only after the server-side IPN validation flow succeeds. Automated refunds remain in Phase 12.

## Online payments (Phase 9)

- Restaurant owners open `/dashboard/:tenantId/payments` to configure SSLCommerz (backed by `PUT /api/tenants/:tenantId/payment-gateways/sslcommerz`). Credentials are encrypted using AES-256-GCM; set `PAYMENT_ENCRYPTION_KEY` to a unique 32-byte hexadecimal key before saving credentials. The key must remain stable across deployments and must never be committed.
- Sandbox is enabled by default in the configuration request. Use the merchant's own SSLCommerz sandbox/live store credentials; the platform does not collect or share merchant funds.
- Cashier/owner/manager starts a full-balance checkout from the POS. Only BDT 10.00–500,000.00 is accepted by the provider integration.
- SSLCommerz redirects guests to its hosted checkout. The IPN endpoint validates the transaction server-to-server and checks transaction ID, amount, BDT currency, and risk level before writing the payment ledger. Browser return URLs never mark a check paid.
- Configure the merchant IPN URL as `https://YOUR_APP_HOST/api/webhooks/sslcommerz` in the SSLCommerz merchant panel.
- The aggregator exposes supported card, bank, and mobile banking channels (including bKash where enabled on the merchant account). Direct bKash/Nagad merchant APIs are not separately integrated in this phase.
- Refund initiation and automated reconciliation remain Phase 12 work; risky/mismatched transactions are held for manual review.
