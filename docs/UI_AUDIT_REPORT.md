/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

# Mantapa UI audit synthesis

**Review posture:** Independent current-work UI reviews synthesized; **not production acceptance** and not a release-readiness claim.

**Review date:** 2026-12-04  
**Project:** `/home/ubuntu/mantapa`  
**Scope:** 17 main routes, each reviewed from supplied 390/1440 light/dark captures plus current read-only source inspection where stated.  
**Source reports:** `docs/ui-review/today.md`, `calendar.md`, `enquiries.md`, `holds.md`, `quotes.md`, `bookings.md`, `payments.md`, `documents.md`, `vendors.md`, `inbox.md`, `reports.md`, `settings.md`, `activity.md`, `about.md`, `design-system.md`, `family.md`, `venue.md`.

## Plain-language summary

The independent reviews agree on a simple overall picture: the supplied staff-route captures mostly show an unstyled shell and an empty main workspace, so they cannot be used as current visual acceptance evidence. The current source is newer than many of those captures and now contains more route bodies than the images show; therefore the blank-body observations are retained as historical/capture-era evidence, not automatically described as current runtime failures. However, the source still has a broad current blocker: the active workspace stylesheet does not define the base `ws-*` shell, page, card, table, form, state, responsive-navigation, or route-specific layout rules used by the newer JSX. The family portal and public venue page have the same class-without-CSS problem in their `portal-*` and `public-*` surfaces.

There are also route-specific source gaps: calendar hold countdown and accessibility semantics; incorrect calendar week range; misleading “Free” when configuration is missing; mouse-only table rows; incomplete quote register/builder/preview/version/signature coverage; missing payment reversal and bounced-payment UI; incomplete reports metrics and front-desk data boundary; incomplete settings categories and permissions; stale inbox selection after reply; missing About credit/version/contact reuse; incomplete design-system specimens; missing family Toran and component affordances; and a required availability chat absent from the public venue page.

The machine audit is reassuring only in a narrow sense: all 68 supplied route/theme entries reported `overflow: false`, no reported axe violations (`violations: []`), and no reported page errors (`errors: []`). It did not prove that route content was present, styled, semantically accessible, state-complete, visually correct, or tested at the missing widths and roles. No report supports an “all audits pass,” “zero open issues,” or production acceptance statement.

## Evidence boundary and capture scope

### Supplied capture matrix

- **17 main routes:** S-01 through S-17.
- **Four supplied combinations per route:** 390 and 1440 widths, light and dark themes.
- **68 captures total:** 17 × 4.
- Most staff capture files are approximately `390×1035` and `1440×1014`; the family portal uses `390×1016` and `1440×900`; the public venue page uses `390×1530` and `1440×1098`. These height differences do not expand the width/theme coverage.
- The required full viewport matrix was not supplied. The mandatory widths are listed in the remaining-work section below.

### Machine evidence

The supplied route-audit packet reports the following for all 68 entries:

- `overflow: false`.
- `violations: []` — no reported automated axe/violation findings in the machine packet.
- `errors: []` — no reported page errors in the machine packet.

The same packet commonly reports `heading: []` and shell-only extracted text for staff routes. A no-overflow/no-error result can coexist with a blank or unstyled body; it is not a visual, semantic, state, interaction, or acceptance pass.

### Stale-capture caveat

Many staff screenshots predate the newer `Workspace.tsx` route implementations. Today, Calendar, Enquiries, Holds, Bookings, Payments, Documents, Vendors, Inbox, Reports, Settings, Activity, About and Design System all have newer source paths than the supplied images. Their shell-only or blank-body findings are therefore preserved as evidence of the supplied captures and as a reason to recapture, but not automatically as proof that the current JSX still renders no body. The current stylesheet gaps and other static source findings remain open because they were observed in the current source. The family portal remains representative of the current source because its emitted `portal-*` classes still have no matching rules. The venue page likewise has current public CSS, calendar, form, feature, and content-coverage gaps. The About 390-light capture is a particularly invalid historical baseline: it is a blank pure-white canvas with no shell or credit.

No reviewed route received a browser retest, database operation, keyboard-only pass, screen-reader pass, motion pass, full contrast/axe rerun, or post-fix capture. Where source inspection identifies a defect, it is explicitly a static source finding rather than a claim about an unexecuted runtime.

## Consolidated route score table

The lowest score is the lowest **verified evidence score** reported by each independent review. `null` means the category could not be responsibly scored from the supplied evidence; it is not a pass. The `C/H/M` column is the supplied count of Critical, High, and Medium findings for that route; it is not a release gate.

| ID | Route / screen | C/H/M findings | Lowest verified score | Capture/current-work status | Key unverified categories |
|---|---|---:|---:|---|---|
| S-01 | `/app` Today | 5 | 1/10 | Capture body is shell-only; newer Today source exists; base shell CSS and phone More sheet remain open | Runtime after source change, all states, roles, keyboard/screen reader, motion, missing widths, contrast, calendar semantics |
| S-02 | `/app/calendar` | 9 | 0/10 | Shell-only captures are historical; current calendar source exists but base styles and multiple correctness/a11y gaps remain | Post-change render, 7-width matrix, data/state variants, interactions, keyboard/screen reader, motion, backend/concurrency |
| S-03 | `/app/enquiries` | 6 | null | Four shell-only captures; newer board/list source exists; CSS, truncation and keyboard-row issues remain | Rendered board/list, states, all widths, interaction, stress, accessibility, contrast, API/database |
| S-04 | `/app/holds` | 4 | 0/10 | Shell-only captures are capture-era; newer Holds source exists; base shell/mobile CSS and hold pattern remain open | Runtime/countdown/expiry/waitlist states, roles, keyboard/table semantics, motion, wider matrix, persistence/concurrency |
| S-05 | `/app/quotes` | 6 | 0/10 | Shell-only captures; `/app/quotes` still falls through to generic placeholder; builder coverage is incomplete | Keyboard/a11y, runtime states, all widths/zoom, contrast, motion, quote arithmetic/approval/signature/PDF/versioning/data |
| S-06 | `/app/bookings` | 4 | 1/10 | Shell-only captures; route/table source exists; active workspace/table CSS and keyboard row action remain open | Populated/state/detail flows, keyboard/screen reader, phone table, motion, contrast/touch targets |
| S-07 | `/app/payments` | 3 | 1/10 | Shell-only captures; source typecheck passed; workspace CSS and reversal/bounced-payment UI remain open | Full matrix, table/dialog states, permissions/idempotency, reversal states, keyboard/a11y, motion, contrast, data execution |
| S-08 | `/app/documents` | 5 | 0/10 | Unsettled shell-only captures; source has route/table/empty/action paths; base CSS and settled recapture required | Populated/loading/error/role/dialog/PDF states, keyboard/a11y, reduced motion, widths/zoom, Indic/rupee cases, PDF correctness |
| S-09 | `/app/vendors` | 5 | null | Stale shell-only captures; current table/ledger source exists; CSS, keyboard rows and month commission statement remain open | Current render, widths/zoom, states/dialogs, keyboard/screen reader, motion, contrast, API/DB/roles |
| S-10 | `/app/inbox` | 6 | 0/10 | Shell-only captures; newer thread/reply source exists; CSS, hard-coded badge and stale selected-thread state remain open | Keyboard/screen reader, motion, all states/roles, wider matrix/reflow, offline/slow device, API/database |
| S-11 | `/app/reports` | 5 | 0/10 | Shell-only captures; newer ReportsView exists; CSS, required metrics, role boundary and empty-state pattern remain open | Keyboard/a11y, all states/roles/long content, motion, reflow/slow 4G, live-data reconciliation, recapture |
| S-12 | `/app/settings` | 5 | 0/10 | Shell-only captures; newer SettingsView exists; CSS, missing categories, permissions, draft initialization and nav semantics remain open | Keyboard/hash/screen reader, motion, all form states/roles, full matrix/reflow, contrast/performance, persistence/authorization |
| S-13 | `/app/activity` | 5 | 0/10 | Shell-only captures; current ActivityView exists; base CSS, shell modes, state treatment and CSS header remain open | All states/roles, keyboard/screen reader, motion, contrast, missing widths/zoom, offline/API data, final acceptance |
| S-14 | `/app/about` | 4 | 1/10 | One blank and three shell-only stale captures; current AboutView exists; base CSS and credit/contact/version content remain open | Keyboard/screen reader, contrast, reflow/zoom, motion, bootstrap errors, long links, outbound behavior, wider matrix |
| S-15 | `/app/design-system` | 4 | 0/10 | Shell-only/blank style-guide captures; current route exists but CSS and specimen inventory are materially incomplete | Keyboard/a11y, all component/state specimens, motion/reduced motion, exact contrast/axe, missing widths/reflow, performance |
| S-16 | `/p/demo-family` | 5 | 1/10 | Current portal remains effectively unstyled; portal hierarchy, responsive layout, controls and Toran are open | Keyboard/a11y, mutation/states, motion, contrast/zoom/reflow, missing widths, touch/performance, API/database |
| S-17 | `/v/:slug` | 9 | 1/10 | Current public page is not ready for recapture; layout/calendar/form/media and required availability chat remain open | Full matrix, keyboard/a11y, chat and all async states, motion/performance, long data/media/API behavior |

Across the supplied result summaries, there are **90 Critical/High/Medium findings** across the 17 routes. This is a synthesis count of report findings, not a severity-weighted acceptance score.

## Category score table and evidence limits

| Review category | What the supplied evidence supports | What remains unverified or cannot be inferred |
|---|---|---|
| Layout and spacing | Most staff captures visibly show raw left-flow shell, blank main area, or absent route body; family and venue visibly lack the required card/grid spacing. | Current post-source-change layout, intermediate widths, clipping/overlap, settled data layout, long content, and post-fix recapture. |
| Alignment | Staff shell/content grid alignment is visibly broken in the supplied captures; family/venue labels and values visibly run together or remain left-anchored. | Correct alignment after CSS repair, table/card columns, dialog/form alignment, and 200% zoom. |
| Hierarchy | Most staff route titles and task bodies are absent from captures; family/venue hierarchy is flattened. | Newer source hierarchy at runtime, populated/empty/error states, role-specific hierarchy, and full route content. |
| Typography | Several reports support low evidence scores for default-flow/browser-like text treatment; family/venue type scale is not visibly applied. | Computed font metrics, line lengths, Indic strings, text-spacing override, zoom, and final contrast. |
| Colour and theme | Light/dark backgrounds and broad theme switching are visible; some reports note token-like background values. | Component surfaces, state colors/patterns, focus contrast, status semantics, full WCAG contrast and colour-vision behavior. |
| Components and states | Many captured staff routes show no route component/state at all; family/venue show plain text rather than designed cards/controls. Source confirms some newer component branches. | Runtime loading, populated, empty, error, permission-limited, dialog, mutation, offline, long-content, and conflict states. |
| Responsiveness | 390 and 1440 capture failures are consistent; phone sidebar/bottom-nav separation is visibly wrong in staff captures; family/venue use a single unstyled flow. | The full seven-width matrix, 320px reflow, 200% zoom, touch geometry, phone tables/drawers/sheets, and actual post-fix overflow. |
| Accessibility | No route was given a completed manual accessibility pass. Static source findings identify non-focusable table rows, incomplete tab/slot semantics, missing live regions, and missing nav names in specific routes. | Keyboard order, focus visibility/return, Escape/backdrop, screen-reader announcements, semantic tables/tabs, touch targets, text spacing, and rerun axe. |
| Motion | No supplied capture or review proves motion behavior. Several source reviews note missing or unwired motion paths. | Normal/reduced motion, timing, cleanup, countdown/month transitions, route changes, replay, and 60 fps/performance. |
| Copy and state language | Shell credit is visible in most entries; some reports identify glued labels such as `Inbox0` and `MStaff memberOwner`; family/venue business-boundary copy is directionally clear. | Current rendered route copy, complete state messaging, role-limited explanations, exact credit placement, and all long/localized copy. |

## Cross-route findings: severity, fix, and status

### Critical: the evidence and presentation path are not reviewable

1. **Shell-only or blank supplied staff captures.** The four supplied images for most S-01–S-15 routes do not expose the route body. This is a Critical capture/evidence finding, not a blanket claim that newer JSX is absent. **Fix:** restore the route presentation, wait for bootstrap/API settlement, capture populated and explicit states at the target heights, and retain the old images as before evidence. **Status:** open recapture requirement for the affected routes.
2. **Missing base staff workspace visual system.** The current imported `client/src/styles/workspace.css` is reported as only a small addendum and lacks definitions for the shell and route classes (`ws-app`, `ws-sidebar`, `ws-main`, `ws-content`, `ws-topbar`, `ws-page-header`, cards, tables, controls, states, dialogs and mobile navigation). **Fix:** restore one token-backed staff stylesheet with desktop grid, mobile off-canvas drawer, fixed phone bottom bar, content max-width, card/table/form/state/focus styles, light/dark rules, safe-area handling and documented breakpoints. **Status:** open current-source blocker across most staff routes; run design and credit checks, then recapture.
3. **Public venue availability chat is absent.** S-17 source and captures lack the required availability chat/assistant hand-off path. **Fix:** add a venue-scoped, live-calendar-backed chat with loading, unsupported/empty, error/retry, hand-off and simulated-channel states; never promise a date; add accessible announcements. **Status:** open current feature gap; S-17 should not be recaptured as ready before implementation.
4. **Family portal has no structural visual CSS.** S-16 emits `portal-*` classes without portal rules. **Fix:** add token-backed portal page/header/main/grid/card/footer/control/Toran rules with desktop two-column and phone one-column layouts. **Status:** open current-source defect.

### High: route correctness, responsive modes, and accessibility gaps

- **Calendar (S-02):** implement hold countdown text from server expiry, complete per-slot accessible names containing date/hall/slot/state/countdown, correct selected/current week range and navigation, real tabs semantics, explicit no-configuration state instead of “Free,” and motion/reduced-motion behavior. **Status:** all open source findings; runtime unverified.
- **Staff mobile/desktop shell (S-01, S-03, S-04, S-06, S-07, S-08, S-10, S-11, S-13, S-14, S-15):** hide the persistent sidebar/off-canvas it at phone widths, hide the bottom nav on desktop, add active/current state and a real accessible More sheet, reserve safe-area/content bottom padding, and keep 44×44 targets. **Status:** open until source CSS and browser interaction are verified.
- **Keyboard-operable data rows (S-03, S-06, S-09):** replace clickable `<tr>` handlers with real links/buttons or a deliberate focus model with Enter/Space, preserving table semantics and visible focus rings. **Status:** open static source finding; no keyboard retest performed.
- **Quotes (S-05):** make the exact `/app/quotes` information architecture explicit, implement the required QuoteBuilder + QuotePreview/version/signature/payment-schedule/cancellation surfaces, add toran and quote-specific credit below the signature block, add management loading/error branches, and provide a discoverable navigation entry. **Status:** open source coverage gaps.
- **Reports (S-11):** add muhurtham-day use, booked-versus-collected/outstanding/commissions coverage and truthful server aggregates; enforce front-desk pipeline-only data server-side; replace custom chart-empty blocks with standard actionable `EmptyState`. **Status:** open source and contract/role findings.
- **Settings (S-12):** add halls/combinations, slots/buffers, muhurtham days, cancellation policies and document series; split accountant GST access from calendar editing; reset forms from loaded data without overwriting edits; make section navigation announce its current location and provide collection-specific empty states. **Status:** open current-source findings.
- **Public venue page (S-17):** add structural public CSS, visible month/year context and navigation, equal-track calendar grid with Free/Few slots left/Booked patterns, structured enquiry form states, hall card imagery with alt/aspect-ratio handling, and accessible mutation feedback. **Status:** open current-source findings.

### Medium: state clarity, attribution, and design-system completeness

- Add hold-specific patterned status treatment (S-04), payment action header and reversal/bounced states (S-07), month-scoped vendor commission statement with exact “No payment collected” (S-09), inbox non-zero-aware badge and selected-thread synchronization after reply (S-10), hash-aware settings active state and explicit empty actions (S-12), activity state hierarchy and CSS credit header (S-13), About shared credit/contact/version/`noopener` behavior (S-14), and the required Credit/WhatsApp plus full state/component specimen inventory (S-15). **Status:** open source findings; none were runtime accepted.
- Add the required `mydesignnexus` Section 14 CSS header to the imported `workspace.css` where the route reports identify it as missing, then run the credit guard. **Status:** open source-compliance issue across affected staff routes.

## Precise remaining mandatory work

The following work is mandatory before any route can be described as visually accepted. “Recapture at 390/1440” alone is insufficient.

### 1. Seven-viewport capture matrix

For every applicable route and theme, capture the complete matrix:

1. `360×740`
2. `390×844`
3. `768×1024`
4. `1024×768`
5. `1280×800`
6. `1440×900`
7. `1920×1080`

Also run the required **320px reflow**, **200% zoom**, and **text-spacing override** checks. Include both light and dark themes where the route supports them. Retain the supplied images as historical before evidence instead of overwriting them without an annotated before/after relationship.

### 2. Mandatory runtime states

At minimum, render and capture the route-specific applicable versions of:

- Loading/skeleton with dimensional stability.
- Populated/seeded happy path.
- Empty/no-data state with the standard illustration/mark, one sentence and one relevant action.
- API/server error with visible explanation, retry/recovery and preserved context.
- Permission-limited state for each relevant role.
- Long-content/worst-case data: long venue/family/hall/vendor names, Indic strings, large rupee values, many table rows, 60 quote lines, 2,000-enquiry stress/virtualization, many halls/slots, and long messages/documents.
- Offline, slow-network/slow-4G, stale-data and low-end-device behavior where the route is data-backed.
- Route-specific dialogs and mutations: enquiry creation, hold create/extend/release/conflict/waitlist, quote builder/approval/send/acceptance/signature/PDF/version, payment record/verify/reverse/bounced, document issue/PDF, vendor ledger/forms, inbox reply/hand-off, settings save/GST step-up/conflict, public enquiry validation/error/success, family payment/signature/download, and public availability chat loading/error/answer/hand-off.

### 3. Role and permission matrix

Exercise and capture the roles called out in the requirements: **owner, manager, front desk, accountant, and viewer/read-only** as applicable to each route. Verify that hidden or disabled controls have an explanation, that direct navigation cannot bypass the UI boundary, and that the server response also enforces the boundary. Specifically recheck front-desk pipeline-only Reports, accountant GST-only Settings editing, owner/accountant document/payment permissions, hold/enquiry mutation controls, and family/public tenant scoping.

### 4. Manual accessibility and interaction pass

Run keyboard-only traversal for every route and state: logical order, visible 2px focus ring, Enter/Space activation, Escape/backdrop dismissal, focus trap and focus return for dialogs/sheets, skip/navigation landmarks, table links/actions, tabs/segmented controls and mobile drawer/More behavior. Inspect the accessibility tree with a screen reader for headings, names/roles/values, live regions, state words, calendar date/hall/slot/countdown announcements, error/success announcements, and role-limited explanations. Measure touch targets, run contrast/axe/WCAG checks on all surfaces/statuses/focus rings, and repeat at 200% zoom, 320px reflow and text-spacing override.

### 5. Motion and performance pass

Test normal and `prefers-reduced-motion` behavior for month turns, countdown/expiry, route transitions, loading/success/error feedback, dialogs/sheets, quote-total transitions, and portal/public interactions. Confirm final values remain in the DOM, route-scoped GSAP/animation contexts are cleaned up, and reduced motion is immediate/no-pulse. Measure runtime at 4× CPU and slow 4G, including API timing, long tasks, CLS/Core Web Vitals and 60fps expectations where motion is used; test offline/restart/expiry behavior for the relevant flows.

### 6. Data, API, and visual evidence reconciliation

After fixes, rerun the route audit and confirm each route has a real heading, route-specific text, expected credit placement, no errors and no violations. Verify server-backed occupancy/hold/payment/report/settings data, expiry/concurrency, tenant isolation, role authorization, quote arithmetic/versioning, document totals/PDF layout, public status-only data and slug scoping. This synthesis does not claim any of those execution checks were performed.

## Recommended order of operations

1. Restore the shared token-backed staff shell and mobile/desktop mode CSS; add the exact CSS credit header and rerun the credit guard.
2. Restore portal/public structural styles, state patterns, form/table/dialog foundations, focus treatment and required Toran/credit primitives.
3. Fix the current source correctness and permission gaps listed above, starting with calendar, quotes, reports, settings, payments, and public venue chat.
4. Run typecheck/build/design-conformance checks and the full manual accessibility/motion/performance passes.
5. Seed representative data and capture the full seven-viewport/state/role matrix in both themes.
6. Rerun machine evidence and independently review the fresh captures. Only then assign updated category scores; do not convert `null` into a pass by assumption.

## Final disposition

This document synthesizes independent current-work reviews and preserves their evidence limits. It records substantial open Critical/High/Medium work, stale/incomplete supplied captures, and unverified runtime, accessibility, state, role and performance coverage. The correct disposition is **current work remains open; recapture and verification required**. Nothing in this report claims that all audits pass, that all screens are accepted, or that there are zero open issues.

## Populated recapture and targeted correction — 4 December 2026

The next238-capture run reported zero contrast violations and page errors, but still failed six quote-register overflow captures, four inbox scroll-region focus checks and ten Today populated-heading checks. The missing Today captures were actual loading skeletons: an auth-disabled bootstrap query briefly rendered empty Today before auth completed, so the heading-based audit settled too early. They are preserved in `UI_MATRIX_BEFORE_LOADING_FIX.json`, not counted as populated evidence.

Corrections: wait for authentication and bootstrap pending state before populated content; bound the quote table to its own horizontal scroll container; make the actual inbox scrolling card focusable, rather than only its wrapper. A42-capture targeted recheck covers Today, Quotes and Inbox at all seven widths/light-dark. Read its result before resolving machine findings. Other state/role/worst-case/manual/performance/expert findings remain open; no >=9 scores or locked baselines are claimed.

The private snapshot header helper also returned no partition, despite the worker-only fixture test passing. It now returns the opaque partition, and three focused client-helper regressions pass. Worker fixture success is not live offline-app acceptance.

### Targeted result

All42 targeted captures passed the tracked heading, overflow, axe, page-error and credit-presence gates. The merged238-entry matrix replaces only those route/width/theme entries and retains the base captures for the other routes. Phone short-target observations are not a passing gate, and the required all-state/expert/manual audit remains open. No historical finding is blanket-closed by this result.
