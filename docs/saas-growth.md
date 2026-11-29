# SaaS plans and usage limits

## Plans

| Plan | Branches | Tables | Menu items | Staff |
| --- | ---: | ---: | ---: | ---: |
| 14-day Trial | 1 | 10 | 100 | 5 |
| Starter | 1 | 20 | 200 | 10 |
| Pro | 3 | 60 | 1,000 | 30 |
| Multi-branch | 10 | 250 | 5,000 | 100 |

Paid plan prices are intentionally not published until commercial pricing is approved. Plan changes and recurring subscription collection require a billing-provider integration; this phase must not represent a manual plan selection as a successful payment.

## Trial lifecycle

New workspaces receive a 14-day trial. Trial access ends at the stored `trialEndsAt` timestamp. Expired trials are transitioned to the expired subscription and tenant states and no longer receive authenticated workspace or public QR menu access.

## Enforcement

Plan limits are enforced server-side. Client-side UI may display usage but is never authoritative. Branch creation uses a transaction and serializes entitlement checks against the subscription record to prevent concurrent requests from exceeding the branch quota.

## Billing boundary

The existing SSLCommerz integration handles restaurant POS checkout. It is not a subscription billing integration. Subscription payment collection, invoices, recurring billing, tax documents, and automated dunning remain production follow-up work until a dedicated billing provider and merchant agreement are configured.
