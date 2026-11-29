# Browser end-to-end testing

Playwright runs Chromium against the Next.js development server in CI. API responses are intercepted in the browser tests, so these tests validate the guest QR-menu UI and request contract without requiring a production database or payment credentials.

## Run locally

1. Install dependencies with `npm install`.
2. Install Chromium with `npx playwright install chromium`.
3. Run `npm run test:e2e`.

## Current coverage

- Guest QR menu renders restaurant, branch, category, and menu item data.
- Guest adds a menu item and submits an order with an idempotency key and item/modifier payload.
- Guest receives a safe unavailable-menu state for an invalid QR token.

These are browser UI/contract tests, not full backend integration tests. Tenant isolation, MongoDB transactions, payment processing, and real QR token resolution continue to be covered by server-side tests and deployment verification; dedicated database-backed E2E fixtures are still needed for those flows.
