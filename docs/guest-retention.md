# Guest retention

## QR guest capture

QR ordering remains fully anonymous by default. The checkout optionally accepts a guest name and at least one contact channel (phone or email). Contact details are stored in a tenant-scoped customer profile and linked to the order; no cross-restaurant customer identity is created.

Phone numbers are normalized before matching. Email addresses are lowercased. Profiles track order count, lifetime order value (not settled revenue), first/last seen timestamps, and tenant-local identity. Unique tenant/contact indexes prevent duplicate profiles for the same phone or email.

## Marketing consent

The marketing checkbox is unchecked by default. A positive selection records consent and its timestamp. No marketing message is sent by this feature; delivery requires a separately configured provider and an approved campaign workflow. Guests can place orders without sharing details or consenting to marketing.

## Operational notes

- Customer capture is best-effort and does not cause a valid order to fail if profile persistence is unavailable.
- Customer data is tenant-scoped. Never query a customer by contact details without the tenant ID.
- The owner/manager guest directory supports contact search and marketing-consent revocation. Guest self-service order history, loyalty rewards, coupons, and outbound marketing automation are not included.
