<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Mantapa implementation plan

The supplied `REQUIREMENTS.md` remains authoritative. A check below means the named implementation milestone has evidence, not that its complete acceptance clauses have passed. No publish is authorized by a phase tick; UI, feature, film and deployed acceptance gates remain mandatory.

## Structure

`client/src/pages/` contains marketing, custom login, staff, admin, family/vendor and public venue surfaces. `client/src/components/` contains calendar, brand and reusable UI. `client/src/styles/tokens.css` owns the palette and type scales; restored staff, portal and calendar base layers precede domain addenda. `server/mantapa/` owns REST, tenant/role authorization, SQL migrations, scheduling/queue, management, assistant, platform and append-only accounting. `shared/` owns credits, dates and money. `film/` owns narrated-film sources and measured timing. `docs/` and `scripts/` retain measured evidence and reproducible checks.

## Section 18 phases

| Phase | Status | Implementation and remaining gate |
|---|---|---|
| 1 Skills and plan | Partial | Requested repository cloned/reviewed; account Skills-page imports not performed. |
| 2 Design system and credits | Partial | Tokens, fonts, brand, motion and 3D present. Independent review found missing staff/portal base CSS; restored layers are integrated and targeted recapture passed. Full specimens, strict design/bundle/frame guard remain incomplete. |
| 3 Model, money, dates, seed | Partial | Managed SQL seed and 160 date tests exist; full Drizzle model coverage and seed financial documents are not yet complete. No reset/reseed. |
| 4 Auth, roles, step-up, isolation | Partial | Seven sign-ins, vendor denial, cross-venue/family document refusal measured. Remaining full endpoint-role, step-up, reset/invite, CSRF/privacy passes. |
| 5 Venue configuration | Partial | Management CRUD/configuration exists; not every required editor is exposed/tested. |
| 6 Calendar and concurrency | Partial | Real20-way HTTP race: one201/nineteen409. Buffers/Full-day conflict passed. Full calendar pagination/aggregation, SSE and performance acceptance remain. |
| 7 Holds, jobs, waitlists | Partial | Central transactional expiry wrapper integrated in source; real expiry/restart/order tests pending. |
| 8 Enquiries and follow-ups | Partial | Persisted enquiry, board/list/details and staff controls exist; full drag/site-visit/large-data audit pending. |
| 9 Simulator and assistant | Partial | Database facts, multilingual parser/refusals and public venue-scoped chat implemented. Full multilingual/handoff timing flow pending. |
| 10 Quotes and acceptance | Partial | Configured builders, real register, approval/send/acceptance guards; quantity-weighted paise fix in source. Complete version/signature/schedule lifecycle audit pending. |
| 11 Payments | Partial | Record/verify/receipt/booking/replay/reversal real API flow passed. Same-key replay/mismatch/missing-key and step-up denial passed; complete step-up/dues reminders pending. |
| 12 GST documents | Partial | Five types persist/download. PDF inspection found invalid financial year in first issued QA receipt; new issue-date/FY/PDF wording verified; historical reconciliation remains a release blocker. |
| 13 Vendors and ledger | Partial | Request/respond and append-only ledger/statement modules connected; full vendor isolation/limits/month commission execution pending. |
| 14 Event planning and settlement | Partial | Run sheets, checklists, readings, damage/deposit/settlement controls exist; complete family acknowledgement, photos and settlement audit pending. |
| 15 Cancellations/reports/admin/jobs | Partial | Real modules exist and report role redaction is in source; required coverage, exports/drilldowns and queue tests pending. |
| 16 Landing/public/guides/contact | Partial | Landing and original illustration, film position, contact and public enquiry/chat exist. Film/clips are deliberately not published as placeholders. |
| 17 Hardening/performance | Partial | Latest completed suite214 tests and typecheck passed. Hold/PDF latency budgets not met; strict design/security/readiness checks incomplete. |
| 18 UI audit | Open | Independent17-route report retained;238-entry base plus42 passing targeted rechecks. All-state/role/manual accessibility/performance scores still required. |
| 19 Feature execution audit | Open | Real32-check HTTP flow evidence retained. It is not every feature/control/job/persistence test. |
| 20 Product film | Blocked | Native115.96-second narration/timestamps prepared; rawWER9.3%, picture/actions unverified. Do not render/release before phases18/19 pass. |
| 21 Checklist/delivery | Open | No deployed acceptance, no live publication. Deliver honest evidence and explicit next steps only. |

## Working rules

Only the managed database and storage. No money movement, external payment/queue/database, real wedding photos, fabricated proof or guessed tax. Retain labeled fictional QA records, append-only financial evidence and historical before reports. Restart the declared managed runtime through its configuration API, not an independent shell service.
