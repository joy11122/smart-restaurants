# Smart Restaurants

A Bangladesh-focused, multi-tenant restaurant operations SaaS for QR ordering, kitchen display, table billing, and guest retention.

## Product direction

- Next.js App Router, strict TypeScript, Zod, MongoDB Atlas, and Mongoose.
- Modular monolith with tenant-scoped authorization and branch-aware operations.
- Bangla, English, and Banglish localization; BDT currency; Asia/Dhaka timezone.
- MVP: tenant foundation, QR menu, live ordering, KDS, and basic POS billing.

## Architecture

See `docs/architecture.md` and `docs/roadmap.md`.

## Development

The application setup and environment requirements will be documented as Phase 1 is implemented. Never commit real secrets; use `.env.example` as the template.
