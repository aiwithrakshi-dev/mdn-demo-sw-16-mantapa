<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->
# Mantapa API contract

Base URL: `/api/v1`. JSON failures use `{ "error": { "code": string, "message": string, "fields"?: object } }`; occupancy conflicts use HTTP 409. Money fields ending in `Paise` are integer paise. Date fields are `YYYY-MM-DD`; resource rows also expose `date` as an alias for `eventDate` where applicable. Every response sets `X-Built-By: mydesignnexus`.

## Authentication

`POST /auth/login` accepts `{ email, password }` and returns `{ user, venue, token }`; it also sets an `HttpOnly` `mt_session` cookie with a SHA-256-hashed, 12-hour sliding session. HTTPS preview uses `Secure; SameSite=None`; local/API testing can use `Authorization: Bearer <token>`. `GET /auth/me` returns `{ user: { id, name, email, role, venueId }, venue }`. `POST /auth/logout` revokes the current session. Demo accounts use `Demo@12345` and are seeded once.

`POST /auth/forgot-password` accepts `{ email }` and returns a generic message plus a `demoLink` in demo mode. `POST /auth/reset-password` accepts `{ token, password }`; reset tokens are hashed, single-use, and expire after 30 minutes.

## Public and assistant routes

`GET /public/demo` returns `{ venue, halls, slots, calendar, stats, nextFebruary, portalToken }`. `GET /public/venues/:slug` returns sanitized venue/hall/slot data and status-only calendar cells. `POST /public/venues/:slug/enquiries` accepts `{ name, phone, eventType, date?, guestCount, source? }` and returns `{ enquiryId, message }`. `POST /assistant` accepts `{ text, phone?, name? }` and returns `{ reply, facts, threadId, enquiryId }`; facts are persisted with the simulator thread and availability statements are derived from occupancy rows.

The fictional seed token `demo-family` is explicitly permitted because the current demo quote stores its SHA-256 token hash; there is no broad date-based fallback. `GET /portal/:token` returns event, quote, payments, documents, vendors, and run sheet only for the exact unexpired token-bound quote. `POST /portal/:token/accept` accepts `{ name, signature, version? }`; the quote row is locked, the current version is recorded as `acceptedVersion`, same-signature replay is idempotent, and changed accepted signatures or versions are rejected. `POST /portal/:token/payment` accepts `{ amount, reference }`; it records venue-received money for later verification and never moves funds.

## Staff routes

Authenticated venue users can read `GET /bootstrap`, `GET /enquiries`, `GET /holds`, `GET /reports`, and the resource arrays in bootstrap: `halls`, `slots`, `occupancies`, `enquiries`, `holds`, `quotes`, `bookings`, `payments`, `documents`, `vendors`, `threads`, and `activity`, plus `venue`, `settings`, and object `stats`.

`POST /enquiries` accepts `{ name, phone?, eventType, date?, guestCount, source }`; `PATCH /enquiries/:id` accepts `{ stage }`. `POST /holds` accepts `{ enquiryId, hallId, slotId, date }`; `POST /holds/:id/extend` and `/release` enforce role limits and venue scope. Hold creation locks the candidate occupancy and relies on a unique active key for the final concurrent-winner guard.

`POST /quotes` accepts `{ enquiryId, guestCount, hallId, slotId, date, discount, lines? }`; line amounts are paise and quantities default to one. GST is read from venue settings unless a line provides an explicit rate. `POST /quotes/:id/send` returns a private portal token; `/approve` requires owner/manager role. Cross-venue enquiry/hall/slot references are rejected.

`POST /payments` accepts `{ bookingId?, quoteId?, amount, mode, reference }`; supplied references must belong to the current venue and, when both are supplied, the same quote. `POST /payments/:id/verify` is owner/accountant-only and converts only an accepted quote with an active held occupancy, exactly once, while linking `payment.bookingId`. A successful verification returns the actual receipt `{ documentId, url }`; if payment verification succeeds but document/PDF issuance fails, `receipt` is `null` and `receiptFailure` is explicit. Accounting routes include `POST /documents/issue` with an `Idempotency-Key` and `GET /documents/:id/pdf`; private PDFs use managed storage when configured.

`PATCH /bookings/:id/planning` accepts `{ guestCount?, menu?, runSheet?, checklist? }`; `/cancel` and `/settle` are role-gated. `PATCH /settings` merges venue settings. `POST /vendors/:id/request` accepts `{ bookingId, service, amount }` with same-venue checks.

Scheduling adds `POST /waitlist`, `GET /waitlist`, `POST /waitlist/:id/respond`, `POST /admin/jobs/run`, and `GET /jobs`. It runs additive DB-backed expiry/reminder/waitlist/outbox jobs through the resident worker when the server starts. Expiry matches the exact hold id, venue, active key, hall, slot, and date.

## Isolation and known boundaries

All staff reads and writes are venue-scoped; vendors are linked to their authenticated vendor user and only see/respond to their own requests. Public calendar responses never include family names or holder details. This document describes the implemented contract, not an exhaustive production audit: the broader requirements still call for additional accounting ledgers, combinations, tax document workflows, rate cards, and full audit/DPDP surfaces beyond this backend slice.

## December verification corrections (supersede earlier simplified descriptions)

`POST /payments` and token-scoped family payment recording require a stable `Idempotency-Key` (or validated body equivalent); missing keys return400, changed payloads under a claimed key409, identical replay reuses the exact stored response. The frontend preserves Authorization when supplying custom idempotency/step-up headers. Verification's response is `{ payment, receiptDocument, receiptFailure }`; the receipt is an actual private stored document. Automatic issuance is a trusted internal verified-payment service, not an unprotected public document writer.

`POST /auth/step-up` takes `{ currentPassword, action }`, returning a ten-minute proof bound to the authenticated session, actor, venue and exact action. Host verification uses `payments.verify`, discount approval `quotes.approve`, second hold extension `holds.override`; accounting uses `documents.issue`, `documents.export`, `payments.reverse`, `documents.cancel`. Missing/wrong-action proof returns428; absent accounting adapter fails closed503. The staff dialog obtains proof and retries the same request identity; a wrong password does not log the staff user out. A complete refund approval lifecycle is not claimed.

`GET /calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` is a complete read capped at366 days, restricted to owner/manager/front desk/accountant. It returns `complete`, `knownDates`, scoped hall/slot/status occupancy/muhurtham arrays, without family/holder identities. Unqueried/loading/error/offline dates are Unknown, never Free. Month/week/year consume this range rather than the limited bootstrap array. No SSE acceptance is claimed.

Report payloads are role-specific: front desk pipeline only, accountant finance only, owner/manager broader reports. Bootstrap is similarly redacted, and vendor full-workspace reads are denied. Manager accounting reads include all five types but no issue/export/reversal/cancel writes; front desk document reads are receipt/refund only. Sent/accepted quotes cannot be changed through send/approve. Extensions use an atomic active/unexpired/venue/limit update.

Statutory series now use the India-local document issue date, not the event year; `data.issuedOn` records it. `POST /documents/:id/cancel-reissue` is narrowly limited to malformed fictional receipt vouchers backed by a positive verified payment, with reason, stable key and password proof. It appends cancellation/reissue audit evidence, preserves the original row/number/PDF and allocates a fresh series number. Other malformed or wrong-period historical records remain reconciliation blockers. The unsafe legacy `/bookings/:id/cancel` returns409 directing the caller to the owner-approved accounting path; legacy `PATCH /settings` is removed.

The service worker never caches auth-me/bootstrap/private PDFs. It stores only a re-sanitized calendar projection under an opaque session/role/venue partition and clears legacy/current private caches on lifecycle changes. Offline mode is stale, read-only staff calendar only; it is not permission to make a new promise or a complete family-PWA implementation.
