# Menu Management (Phase 4)

Menu data is scoped to both tenant and branch. Categories support English and Bangla labels, ordering, descriptions, and active state. Menu items support localized names, descriptions, BDT prices, dietary tags, image URLs, availability, sort order, and embedded modifier groups/options with price adjustments.

## API
- GET/POST `/api/tenants/:tenantId/branches/:branchId/menu/categories`
- PATCH/DELETE `/api/tenants/:tenantId/branches/:branchId/menu/categories/:categoryId`
- GET/POST `/api/tenants/:tenantId/branches/:branchId/menu/items`
- PATCH/DELETE `/api/tenants/:tenantId/branches/:branchId/menu/items/:itemId`

All routes require an authenticated active tenant membership with access to the branch. Mutations require owner or manager membership; category deletion is owner-only and blocked while items still reference it. Item creation/update verifies the category belongs to the same tenant and branch.

The API is ready for the ordering phase to consume. Public menu publishing and guest-facing rendering are intentionally part of Phase 5.
