<!-- Mantapa management implementation · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->
# Management implementation

This module is additive and deliberately does not modify `server/mantapa/index.ts`, the seed, the workspace, or accounting. The parent host should run `prepareManagement(pool)` after the existing transactional migration and before seed-dependent management screens are served, then call `registerManagementRoutes(router, deps)` **before** the legacy quote routes. The module exports `managementErrorHandler(deps)` for the host's normal Express error chain.

## Persistence

`server/mantapa/005_management.sql` adds `mantapa_rate_cards`, `mantapa_packages`, `mantapa_policies`, `mantapa_invites`, `mantapa_step_up_authorizations`, and `mantapa_privacy_requests`. It adds approval metadata to `mantapa_quotes`. Existing halls, slots, muhurtham days, memberships, combinations, money rows, documents, and users are preserved. Halls and combinations are soft-deactivated (`active=0`); rate cards, packages, policies, and muhurtham days are also soft-deactivated. No money or statutory document is hard-deleted.

`prepareManagement(pool)` imports only rate-card records explicitly present in a venue's existing `settings.rateCards` or `settings.rate_cards` JSON. It validates referenced venue resources and ignores malformed records. It does not invent a price, GST rate, SAC code, season, package, or tax default. A configured package/rate-card GST rate remains nullable; the legacy quote calculation may use the venue's already-configured GST setting, but this module never guesses one.

## Settings API

All routes are under `/api/v1` when the host mounts the Mantapa router.

| Method | Route | Roles | Behavior |
|---|---|---|---|
| GET | `/management/settings` | owner, manager, front desk, accountant | Returns venue-scoped halls, combinations, slots, muhurtham, active/inactive rate cards and packages, policies, team, and role-redacted settings. GST fields are returned only to owner/accountant. |
| PATCH | `/management/settings` | owner, manager, accountant | Merges only the documented Zod settings keys. General configuration is owner/manager. GST fields (`gstin`, registration/composition/e-invoicing flags, tax-on-advances, GST rate/note) are owner/accountant only and require step-up proof. |
| GET/POST/PATCH/DELETE | `/management/halls` | owner, manager for writes | Existing hall rows are venue-scoped; delete is a soft deactivation. `combinationIds` updates the existing `mantapa_hall_combinations` mapping. |
| GET/POST/PATCH/DELETE | `/management/hall-combinations` | owner, manager | Creates/updates a combination and validates every mapped hall belongs to the venue. Deletion is a soft deactivation. |
| GET/POST/PATCH/DELETE | `/management/slots` | owner, manager for writes | Uses existing slot rows and preserves setup/cleanup buffer minutes. |
| GET/POST/PATCH/DELETE | `/management/rate-cards` | owner, manager for writes | A rate card can target a hall or combination, optionally a slot, and stores integer paise. GST remains nullable. |
| GET/POST/PATCH/DELETE | `/management/packages` | owner, manager for writes | Stores item metadata, optional SAC/GST, integer paise, and `flat` or `per_guest` pricing. |
| GET/POST/PATCH/DELETE | `/management/muhurtham` | owner, manager for writes | Marks/imports dates; Mantapa does not calculate auspicious dates. |
| GET/POST/PATCH/DELETE | `/management/policies` | owner, manager for writes | Stores structured cancellation/policy rules as JSON. |

Every body and path parameter is parsed with strict Zod schemas. Every query includes `venue_id`; resource references from another venue resolve as not found. JSON responses use the existing `result`/`fail` helpers and `X-Built-By: mydesignnexus`.

## Team invitations and authentication

- `POST /management/team/invite` is owner-only. It creates a hashed, single-use, seven-day invite for manager/front desk/accountant, enqueues a simulator outbox item, and returns a `demoLink` only when `DEMO_MODE` is not false.
- `GET /invite/:token` validates the token without exposing a password or accepting it.
- `POST /auth/accept-invite` validates the token again inside a transaction, requires the password policy, refuses to overwrite any existing email account, creates the user and membership, and marks the token used.
- `POST /auth/step-up` validates the current bcrypt password and returns a random ten-minute proof token. Only its SHA-256 hash is stored, bound to the current session hash, actor, venue, and action.
- `validateManagementPassword` requires 10–200 characters, a letter, and a number, and rejects common passwords. `Demo@12345` is allowed only for a fictional `.demo` address while `DEMO_MODE` is enabled, so the seeded demo accounts remain usable without weakening real invitation policy.

## Quote handoff

The module registers `POST /quotes` before the legacy route. It validates the entire input, loads only the requested `rateCardIds` and `packageIds` from the current venue, derives lines from stored amounts, multiplies `per_guest` package quantities by `guestCount`, appends explicitly supplied ad-hoc lines, removes the selector IDs, and calls `next()`. The legacy route remains responsible for persistence, tax arithmetic, and its response. A quote with no configured selectors and no explicit lines is rejected; there is no invented hall/default line.

The module also registers `POST /quotes/:id/send` before legacy sending. It reads the persisted quote and venue discount limit. If the discount exceeds the configured threshold, sending is rejected with `DISCOUNT_APPROVAL_REQUIRED` unless the quote is already manager-approved (`status='approved'` or `approved_by` is populated). The legacy approve endpoint can continue to set the approval status; the parent may additionally populate `approved_by` when it tightens that route.

## Privacy and request security

- `POST /management/privacy/export` and `POST /management/privacy/deletion-request` require explicit `{ consent: true }`, an action-specific step-up proof, and create an auditable privacy request. Export returns the requesting staff identity/workspace snapshot. Deletion returns the statutory-retention list and never deletes payments, documents, or audit records.
- The module sets `X-Request-Id` (preserving a supplied ID) and `X-Built-By` on every request passing through its router.
- Cookie-authenticated POST/PATCH/DELETE requests with an `Origin` header are rejected when the origin does not match the forwarded/request host and protocol. Bearer-token testing remains usable. The host should keep this middleware mounted on the same-origin API and avoid replacing it with a permissive CORS policy.

## Tests

`server/mantapa/management.test.ts` covers the password policy, fictional demo exception, configured rate-card/package line derivation including per-guest quantity, explicit-line behavior with no guessed default, and additive/no-guessed-tax migration checks. The parent integration should add route-level Supertest coverage for owner/manager/accountant/front-desk permissions, cross-venue IDs, step-up expiry, invite replay, privacy consent, and quote handoff ordering.
