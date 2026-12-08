<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Mantapa implementation review

**Audit date:** 2026-12-04  
**Method:** read-only source audit of `/home/ubuntu/mantapa`, comparing `docs/REQUIREMENTS.md`, `plan.md`, `DESIGN.md`, the Mantapa server/schema/seed, shared helpers, client pages, and supplied evidence documents. No application code, schema, database record, or running process was changed. The managed server was stopped; no browser or HTTP tests were run. This is not a production certification.

## Executive finding

Mantapa currently has a useful demo shell and a small set of raw MySQL-backed routes, but it is not feature-complete against the brief and cannot yet support the required production booking/accounting guarantees. The highest-risk areas are tenant isolation on write paths, booking conversion, vendor isolation, public slug routing, and the absence of the document/ledger/job/audit domain. The full feature-by-feature status is in [`FEATURE_MATRIX.md`](./FEATURE_MATRIX.md).

## Critical confirmed bugs and blockers

### C-01 — Cross-venue identifiers can be mixed on write paths

`POST /holds` checks only that the enquiry belongs to the current venue; it does not verify that `hallId` and `slotId` belong to that venue before inserting the hold and occupancy (`server/mantapa/index.ts:173`). `POST /quotes` does not verify the enquiry, hall, or slot belongs to the current venue (`:177`). `POST /payments` accepts a caller-supplied `quoteId` without a same-venue lookup (`:181`). The database foreign keys only prove that the referenced rows exist, not that their `venue_id` matches the request venue (`server/mantapa/001_mantapa.sql:6-16`).

**Impact:** a compromised or incorrectly scoped staff session can create cross-tenant relationships and contaminate another workspace’s calendar/quotes/payments. This directly violates the requirement that every query and write be venue-scoped and that cross-venue access be impossible. **Fix before any multi-tenant use:** resolve every referenced entity inside the same transaction with `venue_id` predicates; reject mismatches as 404, and add automated cross-venue tests for every resource mutation.

### C-02 — Vendor users are not isolated to their own vendor bookings

The seed gives the vendor account a Kaveri membership but does not create a vendor-user association (`seed.ts:28-35`, `server/mantapa/001_mantapa.sql:15-16`). `GET /vendor/bootstrap` selects every request for every vendor in the venue because it filters by `vendor_id IN (SELECT id FROM mantapa_vendors WHERE venue_id=?)`, not by the authenticated vendor (`index.ts:188`). `POST /vendor/requests/:id/respond` checks only `venue_id`, so any vendor user in that venue can respond to another vendor’s request (`:190`).

**Impact:** the required “vendor sees only their own bookings” acceptance item fails. **Fix before vendor demo sign-off:** add the vendor identity relation, derive vendor ID from the authenticated user, scope both read and mutation by that ID, and test vendor A/B and cross-venue access.

### C-03 — Verified payment can create a booking without family acceptance and can duplicate bookings

The verification transaction converts a quote when its status is either `accepted` **or `approved>` (`index.ts:182`). `approved` is an internal manager approval state, not family acceptance. The same code always inserts a booking for each qualifying verified payment and does not check whether a booking already exists or whether the occupancy is still held/available. It updates a matching hold occupancy without a uniqueness/conflict guard and does not link the payment back to the new booking.

**Impact:** a manager-approved but unaccepted quote can become a booking; repeated verification/payment records can create duplicate bookings; a missing/expired hold can still produce a booking. This breaks the brief’s core invariant: accepted quote + verified advance, with the database making double booking impossible. **Fix before any real recordkeeping:** enforce quote status `accepted`, lock/check existing booking and occupancy in one transaction, convert exactly once, create all hall occupancy rows for combinations, and make payment/document operations idempotent.

### C-04 — Public venue slug is ignored

`GET /public/demo` ignores the request entirely (`(_req, res)`) and always queries `slug='kaveri-convention-centre-demo'` (`server/mantapa/index.ts:148-156`). The client correctly sends `?slug=...` but the backend does not use it (`client/src/pages/Portals.tsx:100-109`).

**Impact:** `/v/gokula-kalyana-mantapa-demo` displays Kaveri data. This is a tenant/public-routing correctness bug and undermines the isolation proof. **Fix:** validate the slug, query that venue, and add a two-slug public test. Keep the public payload status-only; the current response does not expose family names, which is the correct privacy direction.

### C-05 — Assistant does not implement the required date question or assistant contract

`POST /assistant` is hard-coded to Kaveri (`server/mantapa/index.ts:186`). It calls only the deterministic parser; there is no built-in LLM intent extraction, no Zod facts schema, no rate-card lookup, no muhurtham lookup, no guest-capacity filter, no hold/site-visit action, no staff approval queue, no explicit hand-off, no out-of-hours response, and no rate-limit/consent path. For the exact required sentence “is 14 February free?”, the full text fails `parseIndianDate`, and the fallback only searches numeric slash/dash dates. A parsed question creates a new enquiry with `guest_count=0` and stores only the outbound message, not a family inbound message.

**Impact:** the flagship availability flow is not reliable and cannot be certified as database-fact-only in the required sense. **Fix:** parse embedded date phrases and language forms, scope the venue, load live rate/muhurtham/capacity facts, persist both directions/facts, and make all actions explicit and bounded. Add fixture tests for the required English/Kannada/Hindi questions and refusals.

### C-06 — Expiry is read-triggered only; there is no queue, reminders, or waitlist

`expireHolds()` is called from `/bootstrap` and `/holds`, not from a job runner or startup job (`server/mantapa/index.ts:116-121,159-173`). The migration has no jobs, job-runs, waitlist, notification, or outbox tables. Hold creation always uses 48 hours; it does not inspect muhurtham rules. No endpoint or table implements ordered waitlist offers or 12-hour first refusal.

**Impact:** holds can remain active in the database while no staff reads the route, reminders never go out, and an expiry during downtime is not processed as a job on restart. **Fix:** add locked/idempotent database jobs and job-run records, run expiry/reminders on schedule and startup, and implement waitlist offer state transitions.

## High-severity confirmed gaps

### H-01 — The domain schema is far short of the brief

The actual migration contains 17 `mantapa_*` tables (`server/mantapa/001_mantapa.sql`), while the requirements call for combinations, muhurtham days, blocks, waitlist entries, rate cards, packages, site visits, payment schedules, refunds, deposits, document series, vendor bookings, ledger entries, event records, consent, notifications, outbox, jobs/job-runs, audit log, and videos. `server/mantapa/schema.ts` defines only four Drizzle tables and the runtime uses raw `mysql2` plus SQL text, rather than the required Drizzle domain model/migrations.

This is not an optional enhancement: the missing tables are the persistence needed for no-double-booking combinations/buffers, append-only money/documents, waitlists, ledgers, jobs, and privacy/audit requirements.

### H-02 — Quotes are not built from configured rate cards and discount approval is not enforced

`POST /quotes` accepts arbitrary client lines or uses a hard-coded “Hall and slot” line of `100000` paise at 18% (`index.ts:177`). There are no rate-card/package/SAC settings tables. `POST /quotes/:id/approve` simply changes status and does not verify a discount threshold, manager identity/step-up, or quote state (`:179`). Sending does not create a version or lock a quote (`:178`).

The client’s quote builder is consequently a thin display/form shell and cannot prove the required quote-to-accept flow (`Workspace.tsx:388-394`).

### H-03 — Payments and GST documents are not append-only accounting records

Payment rows have no idempotency key, reversal/bounced state workflow, audit entries, or receipt-voucher row. The only PDF path dynamically renders a minimal PDF from a payment/document ID (`index.ts:184`); it does not issue or number a document, calculate lines/tax split/amount in words, persist the PDF to built-in storage, or implement invoice/refund voucher/credit note/bill of supply/series/bundle. The `mantapa_documents` table is present but no document-issue route or populated document series exists.

The current “Documents” screen therefore cannot satisfy the accounting acceptance item. The client honestly avoids a staff-only PDF link in the family portal, but that means family document download is also not implemented (`docs/FRONTEND_INTEGRATION.md:17`).

### H-04 — Cancellation and settlement only flip booking status

`POST /bookings/:id/cancel` sets `cancelled` and releases occupancy; `POST /bookings/:id/settle` sets `completed` (`index.ts:197-198`). There is no policy calculation, owner approval/request flow, refund or credit-note record, deposit deduction/refund, final invoice, family acknowledgement, damage photo, meter reading, checklist, run sheet, or waitlist release. The client planning panel only edits guest count/menu and makes run-sheet notes read-only (`Workspace.tsx:371-375`).

### H-05 — Vendor ledger and event records are absent

Vendor requests exist, but there are no `vendor_bookings` or `ledger_entries` tables and no allocation/payment-to-vendor/commission operations. `GET /vendor/bootstrap` returns requests only, while the client renders optional ledger/upcoming fields that the endpoint never supplies (`Portals.tsx:89-98`). The required “No payment collected” statement is not backed by any ledger.

### H-06 — Auth/security requirements are only partial

The code has bcrypt and session hashing, but no common-password/letter-and-number policy, sign-in audit logging, step-up password reauthentication, CSRF protection, invite endpoint/outbox, portal revocation, consent, rate limiting, request IDs, or DPDP download/deletion workflow. The session cookie uses `SameSite=None` (`index.ts:114`) rather than the specified Lax policy; `DECISIONS.md:4` explains the deviation but no compensating CSRF control was found. The admin seed account has no membership (`seed.ts:28-35`), so it is routed to `/admin` by the client but the only admin route is the staff workspace and `requireVenue` rejects a no-venue identity (`App.tsx:21`, `index.ts:95,159`).

### H-07 — Seeded data violates the intended conversion invariant and reset is missing

`seed.ts:46-53` directly inserts approved/accepted-looking quotes, bookings, active booking occupancy, and verified payments without acceptance signatures, receipt documents, or a transaction enforcing the required conversion. `demo-v1` causes future seed calls to return immediately (`seed.ts:17-20`); there is no reset endpoint although the settings UI describes reset and the requirement requires it. The supplied `docs/FRONTEND_INTEGRATION.md:28-33` says the server was not listening and seed/startup remained a backend blocker; no measured seed log was supplied in the inspected tree.

## Medium/high delivery blockers visible in the client and artifacts

- **Frontend is a connected shell, not end-to-end proof.** The workspace has real bootstrap/enquiry/hold/assistant/settings calls, but most list/detail controls are read-only or generic. The integration report explicitly removed unsupported dead actions and records the public enquiry and seeded portal mutation limitations (`docs/FRONTEND_INTEGRATION.md:14-19`).
- **Reports contract mismatch.** The API returns `occupancy`, `funnel`, and `finance` but destructures only the first row of each query (`index.ts:199`), while the client expects `stats.months`, `stats.funnel`, and KPI values (`Workspace.tsx:332-336`). The displayed report is therefore not the required drill-down report.
- **Frontend role routing is incomplete.** `/admin/*` renders `Workspace`, not a platform admin console; vendor account routing exists, but server vendor identity is not linked. Role-based hiding is primarily client-side and cannot substitute for server authorization.
- **Calendar coverage is incomplete.** `/public/demo` returns 14 days (`index.ts:152-154`), and `/bootstrap` limits every table to 100 rows (`:162-164`). The required full month/week/year hall calendar, 18-month demo history, and waitlist/detail views are not represented by these contracts.
- **Film delivery is not complete.** `film/coverage.md:7-24` marks all seven feature rows `pending capture`; `film/README.md:7,34-36,42-45` says final captures, QA, sync report, and native narration/mix are parent prerequisites. The tree contains WAV files and intermediate VTT/transcript/timeline files but no final MP4/WebM/poster/manifest, `QA.md`, or `SYNC_REPORT.md`.
- **Production audit evidence is absent.** No `docs/TEST_REPORT.md`, `docs/UI_AUDIT_REPORT.md`, `docs/FEATURE_AUDIT_REPORT.md`, `docs/ACCEPTANCE.md`, or `docs/SCREEN_INVENTORY.md` was found. The only measured evidence supplied is the frontend report’s `pnpm exec tsc --noEmit` pass (`docs/FRONTEND_INTEGRATION.md:21-24`); browser, HTTP, concurrency, persistence-restart, accessibility, performance, and film checks are not run.

## What is already directionally correct

These are source-level positives, not acceptance passes:

1. SQL uses prepared parameters for inspected dynamic values, and many staff reads include `venue_id` predicates.
2. Session tokens are random 32-byte values with only hashes stored; bcrypt cost 12 is used (`index.ts:46-47,109-114`).
3. Money helpers use integer paise and en-IN formatting (`shared/money.ts:6-47`), and the frontend integration report records removal of a prior heuristic.
4. The active occupancy key is unique and the hold creation path uses a transaction (`schema.ts:21-23`, `index.ts:173`). This is a useful base, but it does not by itself prove route-level 409 behavior, buffers, combinations, or 20-way concurrency.
5. The public payload currently maps occupancy to Free/Few slots left/Booked without returning holder names (`index.ts:153-156`), which is aligned with the privacy requirement. The slug bug must still be fixed.
6. Credit constants and several visible credit/contact components are present (`shared/credits.ts`, `Home.tsx:18-20`, `Portals.tsx:45`). Full-route/theme/viewport and film-frame verification remains unrun.

## Recommended current-work order

1. **Stop demo/production sign-off.** Treat the app as an unverified prototype until the seed starts and the endpoint test harness can run.
2. **Repair tenant and identity boundaries first:** same-venue foreign-key checks, vendor-user linkage, vendor query/mutation scope, admin route/workspace, portal token lifecycle, and public slug lookup.
3. **Make booking conversion atomic and invariant-driven:** accepted quote only, verified payment only, one conversion, occupancy conflict handling, combinations/buffers, and idempotency.
4. **Implement the minimum accounting/event persistence required by the brief:** append-only payments/documents/reversals, series, receipt voucher/invoice/refund/credit-note paths, settlement/deposit, vendor ledger, and audit log.
5. **Add locked jobs and waitlist/expiry behavior, then assistant facts/refusals.** Only after these are backed by tests should the client and film claim the flows.
6. **Run and record the required evidence:** route-level concurrency/isolation tests, persistence restart, Playwright flows, UI audit, accessibility/performance checks, and final film QA/sync. Keep every unrun item explicitly marked unrun.

## Bottom line

The repository is not ready for the requirements’ final acceptance checklist. The most urgent risks are C-01 through C-06. The existing source and frontend integration report provide a credible starting shell, but they do not establish safe multi-tenant booking, verified accounting, waitlist/job reliability, vendor privacy, or production document/film delivery.
