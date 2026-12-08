# Mantapa platform administration

**Design & developed by mydesignnexus — https://www.mydesignnexus.in/**

This module adds a separate platform-admin surface. It intentionally does not reuse the venue staff workspace and does not expose family, event, payment, or other venue-workspace records to the platform role.

## Files

- `server/mantapa/platform.ts` — dependency-injected Express routes and additive preparation.
- `server/mantapa/004_platform.sql` — additive `mantapa_venues.plan_json` metadata column and demo-plan initialization.
- `client/src/pages/Admin.tsx` — route-aware React console for `/admin`, `/admin/venues`, `/admin/plans`, `/admin/watermark`, and `/admin/system`.
- `client/src/styles/admin.css` — responsive, token-based admin shell styling.

## Parent integration

The parent server should import the module and register it on the existing Mantapa router after the base schema and before the final 404 middleware:

```ts
import { preparePlatform, registerPlatformRoutes } from "./platform";

// During the existing database preparation lifecycle:
await preparePlatform(db());

// During createMantapaRouter(), using the existing dependency helpers:
registerPlatformRoutes(router, {
  query,
  execute,
  tx,
  requireAuth,
  role,
  getAuth,
  result,
  fail,
});
```

The routes are relative to the existing `/api/v1` mount:

- `GET /api/v1/admin/bootstrap`
- `PATCH /api/v1/admin/venues/:id/plan`

The parent client should replace the current `/admin/*` staff-workspace route with a lazy `Admin` route. `Admin.tsx` already imports its stylesheet and uses the existing `QueryClientProvider`, `api()` helper, shared `Logo`, and full `Credit` component. No `App.tsx` change is included in this module because route ownership remains with the parent.

## Authorization and data boundary

Both API routes require `requireAuth` and `role("admin")`. The existing role middleware treats the explicit `admin` role as the only accepted role for these routes. The admin account has no venue membership and therefore does not pass venue-scoped staff handlers; the new routes do not call `requireVenue`.

`GET /admin/bootstrap` returns:

- venue identity metadata: id, name, slug, city, state code, and timestamps;
- aggregate usage: active halls, confirmed active bookings, current-month enquiries, team membership count, and active holds;
- persisted demo-plan quotas;
- aggregate plan cards and venue counts;
- queue run metadata without payloads or error text;
- database, queue, schema, and application health state;
- the enforced shared watermark and credit state.

It does **not** return customer/family names, event dates, event details, payment amounts, document contents, job payloads, secrets, or raw queue error messages.

## Plan updates

`PATCH /admin/venues/:id/plan` accepts only a demo plan and bounded non-negative integer quota values:

```json
{
  "plan": "demo",
  "quotas": {
    "halls": 12,
    "activeBookings": 250,
    "monthlyEnquiries": 500,
    "teamMembers": 20
  }
}
```

The body and route id are Zod-safe-parsed. The update runs inside the injected transaction, locks the venue row, preserves other quota values, and stores the result in `mantapa_venues.plan_json`. It is explicitly labelled **Demo plan, no billing**; no checkout, billing, payment gateway, subscription, or money movement is implemented.

## Watermark decision

The shared credit is rendered from the existing `shared/credits.ts` component on the admin shell and returned as read-only state from the bootstrap endpoint. The platform console shows why the watermark cannot be disabled and offers no cosmetic or non-functional toggle. This is deliberate: the requirements make the shared credit mandatory, while a configurable venue-brand watermark is not specified sufficiently to expose a meaningful control.

## UI behavior

The admin page has loading, error, empty, and retry states; keyboard-visible focus; responsive navigation from 360px through wide desktop; light/dark token support; and no browser-side demo arrays. Venue quota editing performs a real PATCH and invalidates the platform bootstrap query. Logout calls the existing `/auth/logout`, removes the bearer token, clears Cache Storage, clears the TanStack Query cache, and navigates to `/login`.

## Limitations and parent-owned integration

- The parent must call `preparePlatform()` during the existing boot preparation lifecycle. The function is additive and idempotent.
- The parent must import and register the client page in its route tree. `App.tsx` was intentionally not edited.
- The current base project has no separate plan catalogue table; plan cards are derived from persisted `plan_json` values grouped by key. The module currently supports the single required demo plan.
- System health is intentionally metadata-only. It reports connectivity and queue state, not infrastructure credentials, raw SQL errors, or job payloads.
- No reset, seed, delete-venue, destructive, billing, or financial operation is provided.
