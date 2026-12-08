<!--
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
-->

# UI review — Reports

**Screen ID:** S-11  
**Route:** `/app/reports`  
**Review type:** Current-work review, not final acceptance  
**Reviewed:** 2026-12-04  
**Reviewer scope:** Four supplied captures plus read-only source/audit inspection. No browser retest, application edits, or database operations were performed.

## Evidence reviewed

| Evidence | Dimensions/theme | Capture/source evidence |
|---|---:|---|
| `reports-390-light.png` | 390 × 1035, light | `/home/ubuntu/mantapa/docs/screenshots/routes/reports-390-light.png`; file timestamp 14:41:44 UTC |
| `reports-390-dark.png` | 390 × 1035, dark | `/home/ubuntu/mantapa/docs/screenshots/routes/reports-390-dark.png`; file timestamp 14:41:50 UTC |
| `reports-1440-light.png` | 1440 × 1014, light | `/home/ubuntu/mantapa/docs/screenshots/routes/reports-1440-light.png`; file timestamp 14:41:47 UTC |
| `reports-1440-dark.png` | 1440 × 1014, dark | `/home/ubuntu/mantapa/docs/screenshots/routes/reports-1440-dark.png`; file timestamp 14:41:53 UTC |
| Route audit | 390/1440 × light/dark | `docs/ROUTE_AUDIT.json`, reports entries at lines 486–529: `heading: []`, `errors: []`, `violations: []`, shell-only text |
| Current client source | source newer than captures | `client/src/pages/Workspace.tsx` modified at 14:42 UTC; `ReportsView` at lines 470–480 and route dispatch at line 618 |
| Current server source | read-only inspection | `server/mantapa/index.ts`: bootstrap at lines 225–231; reports endpoint at line 306 |

The supplied images were directly readable at their native display and did not require crops or tiles. The reports area is absent rather than textually unreadable.

## Executive finding

All four captures show only a vertically stacked, largely unstyled staff shell at the left edge and an otherwise empty canvas. There is no visible `Review / Reports` page header, report KPI row, occupancy report, enquiry funnel, loading state, error state, or populated/empty report state. This blocks the reports task and makes the captures unsuitable as a baseline.

The captures precede a current client-source change: `Workspace.tsx` now contains a dedicated `ReportsView` and dispatches `/app/reports` to it. Therefore the screenshot absence is a **stale capture finding**, not proof that the current source still has no `ReportsView`. A fresh capture is required. Separately, the current source still has confirmed implementation/design gaps listed below, so recapture must follow the fixes or explicitly record them as remaining work.

## Findings

### RPT-001 — Reports screen is absent in every supplied capture

- **Screen:** S-11
- **Severity:** Critical — blocks the reports task
- **Viewport/theme:** 390 light, 390 dark, 1440 light, 1440 dark
- **Rule:** Requirements Section 5 item 9 (reports must show occupancy, muhurtham-day use, enquiry funnel, booked against collected, dues and commissions); Section 15.3.12 (states must render); Section 15.7 (Critical findings block delivery)
- **Evidence:** All four images show the staff navigation and top controls only. The large content area contains no page title, report cards, chart/table, or report copy. The route audit independently records `heading: []` and shell-only text for all four reports entries.
- **Exact fix:** Re-capture `/app/reports` after the current `ReportsView` and its complete staff-shell styling are actually served. Verify that the page header, KPI/report content, seeded data, and a visible state occupy the content region at all four supplied viewport/theme combinations. Do not use the old images as visual baselines.
- **Status:** **Capture stale; recapture requested.** `Workspace.tsx:470–480` now defines a report view, but it has not been visually verified here.

### RPT-002 — Current source has no matching staff-shell/report CSS rules

- **Screen:** S-11
- **Severity:** Critical — current source is likely to render the classed report view as raw stacked DOM
- **Viewport/theme:** Source-level finding affecting all viewports and both themes
- **Rule:** Requirements Section 6.4 (grid, spacing, control sizes and card depth); Section 6.9.1 (single token-driven source); Section 15.3.4–15.3.7 (spacing, alignment, sizing and typography)
- **Evidence:** `Workspace.tsx` emits classes including `ws-app`, `ws-sidebar`, `ws-main`, `ws-content`, `ws-page-header`, `ws-kpi-grid`, `ws-report-grid`, `ws-funnel`, `ws-card`, and `ws-bottom-nav`. The checked `client/src/styles/workspace.css` contains only 31 lines of waitlist/vendor/accounting rules and no definitions for those shell or report selectors; a project-wide CSS search also found no matching definitions. The supplied captures visibly match this failure mode: icons and labels are stacked at the left edge with no sidebar layout, card surfaces, grid, spacing, or responsive shell.
- **Exact fix:** Restore or add the complete staff workspace stylesheet, imported by the route, using `tokens.css` values only. Implement the shell grid, page header, report KPI/card grid, chart/funnel rows, typography, focus-visible states, 44px phone targets, and documented responsive breakpoints. Add a design-conformance check and recapture S-11 after the stylesheet is loaded.
- **Status:** **Open in current source.** This is not treated as fixed merely because `ReportsView` exists.

### RPT-003 — Required report coverage is incomplete in current source

- **Screen:** S-11
- **Severity:** High — the screen cannot satisfy the stated report brief
- **Viewport/theme:** Source-level finding affecting all viewports and both themes
- **Rule:** Requirements Section 5 item 9; Section 15.3.13 (calendar, money and documents/report correctness); Section 15.7
- **Evidence:** `ReportsView` renders four KPI values (booked value, collected, outstanding, occupancy) and two panels (occupancy by state and enquiry funnel) at `Workspace.tsx:470–480`. It does not render muhurtham-day use or commissions. The `/reports` endpoint at `server/mantapa/index.ts:306` returns only `occupancy`, `funnel`, and `finance`; bootstrap stats at `server/mantapa/index.ts:230` returns counts for enquiries/bookings/collected but no outstanding dues or commission aggregate. The current `outstanding` KPI therefore falls back to zero through `first(stats.outstanding, stats.dues, 0)` unless another payload is added.
- **Exact fix:** Extend the server report contract with venue-scoped, seeded aggregates for muhurtham-day utilisation, booked-versus-collected reconciliation, open dues/aging, and vendor commissions. Render each required section with explicit labels, ₹ Indian grouping, source/date context, and a correct empty state. Add tests that change seed values and confirm every displayed aggregate changes.
- **Status:** **Open in current source.** Requires backend contract, client rendering, and execution tests before acceptance.

### RPT-004 — Front-desk role is not limited to pipeline-only reports

- **Screen:** S-11
- **Severity:** High — permission boundary is not represented in the current screen/data path
- **Viewport/theme:** Source-level finding affecting all viewports and both themes
- **Rule:** Requirements Section 3.2, Reports permission row (owner/manager full reports; front desk pipeline only; accountant finance); Section 15.3.12 and Section 16.5 (roles and isolation)
- **Evidence:** `WorkspaceContent` dispatches `/app/reports` as `<ReportsView data={data} onMenu={onMenu} />` at `Workspace.tsx:618` without passing the current role. `ReportsView` always renders booked value, collected, outstanding and occupancy. The server route middleware permits owner, manager, front desk and accountant, while `server/mantapa/index.ts:306` returns the same full `finance` object to all permitted roles. No source-level branch limits front desk to pipeline-only data.
- **Exact fix:** Pass role context to the view and enforce the boundary on the server response, not just by hiding cards. Return pipeline-only data for front desk; return finance data only to authorised owner/manager/accountant roles; render a clear permission-limited explanation where appropriate. Add role-by-role endpoint and screenshot checks.
- **Status:** **Open in current source.** Not tested interactively; finding is confirmed by the route and endpoint code.

### RPT-005 — Report empty state does not meet the required component pattern

- **Screen:** S-11
- **Severity:** Medium — state quality and actionability gap
- **Viewport/theme:** Source-level finding affecting all viewports and both themes
- **Rule:** Requirements Section 6.5 (standard `EmptyState` component); Section 15.3.12 (loading/empty/error states); Section 15.4 (every empty state has an illustration, one sentence and one action)
- **Evidence:** The report panels use `<div className="ws-chart-empty">…</div>` when `occupancy` or `funnel` is empty at `Workspace.tsx:479`. These branches have no standard `EmptyState`, illustration/mark, or action. The report query has loading and error branches, but those states were not present in the supplied captures and were not runtime-tested.
- **Exact fix:** Replace `ws-chart-empty` with the standard `EmptyState` component, with a concise explanation and a relevant action such as opening Enquiries, Calendar, or Settings. Preserve the report-specific context and verify loading, empty, error, populated, long-content, and permission-limited states.
- **Status:** **Open in current source; runtime appearance unverified.**

## Visual review and verified scores

Scores below are deliberately limited to what the supplied static captures prove. They are not final acceptance scores and are not a pass/fail claim for untested states.

| Category | Verified score | Evidence-supported rationale |
|---|---:|---|
| Layout and spacing | **0/10** | The reports content region is absent; the visible shell is a raw vertical stack rather than the required app layout. |
| Alignment | **0/10** | No report header, cards, chart rows, or data columns exist to align; shell labels/icons are not arranged as the specified sidebar/topbar system. |
| Hierarchy | **0/10** | No Reports title, KPI hierarchy, or section hierarchy is visible. |
| Typography | **0/10** | No report typography is visible; the shell lacks the intended styled hierarchy. |
| Colour | **2/10** | Light/dark background switching and readable shell text are visible, but no report surfaces, state colors, chart colors, or patterns are present to assess. |
| Components and states | **null** | The supplied captures do not show report components or loading/empty/error/populated states. |
| Responsiveness | **0/10** | The report is absent at both 390px and 1440px; responsive report behavior cannot be credited. |
| Accessibility | **null** | Keyboard, focus, screen-reader semantics, contrast tooling, zoom and reflow were not tested. |
| Motion | **null** | Motion and reduced-motion behavior were not tested. |
| Copy | **0/10** | No report copy, labels, metrics, or guidance are visible in the captures. |

**Lowest verified score:** 0/10. The null categories are intentionally unverified rather than treated as passes.

## Recapture request

After RPT-002 through RPT-005 are addressed or explicitly dispositioned, recapture S-11 at 390 × 844 and 1440 × 900 in light and dark with seeded data, matching the Section 15.2 matrix entries represented by the supplied files. Verify that the screenshots include the report header and all required report sections, then update the route audit with heading/text/errors/violations from the new run. Add the required 360, 768, 1024, 1280 and 1920 widths before final acceptance; these were not supplied here.

## Not tested / not a pass

Keyboard-only traversal and focus rings; screen-reader announcements; loading, empty, error, populated, permission-limited and long-content runtime states; reduced-motion behavior; 200% zoom and 320px reflow; text-spacing override; low-end Android/slow-4G behavior; data correctness against a live database; finance reconciliation; and any post-fix visual capture. These remain unverified.
