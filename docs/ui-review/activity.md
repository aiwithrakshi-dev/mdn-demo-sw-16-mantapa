<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->

# S-13 · Activity screen review

**Review type:** Current-work review, not final acceptance  
**Route:** `/app/activity`  
**Screen ID:** `S-13`  
**Reviewed:** 2026-12-04  
**Requirements:** Sections 6, 14 and 15 of [`REQUIREMENTS.md`](/home/ubuntu/mantapa/docs/REQUIREMENTS.md)  
**Evidence reviewed:** [`activity-390-light.png`](/home/ubuntu/mantapa/docs/screenshots/routes/activity-390-light.png), [`activity-390-dark.png`](/home/ubuntu/mantapa/docs/screenshots/routes/activity-390-dark.png), [`activity-1440-light.png`](/home/ubuntu/mantapa/docs/screenshots/routes/activity-1440-light.png), [`activity-1440-dark.png`](/home/ubuntu/mantapa/docs/screenshots/routes/activity-1440-dark.png); S-13 entries in [`ROUTE_AUDIT.json`](/home/ubuntu/mantapa/docs/ROUTE_AUDIT.json); current `client/src/pages/Workspace.tsx`, `client/src/styles/workspace.css`, `client/src/index.css`, `client/src/components/Brand.tsx`, `server/mantapa/index.ts`, and [`SCREEN_INVENTORY.md`](/home/ubuntu/mantapa/docs/SCREEN_INVENTORY.md).  
**Restrictions followed:** no browser or application execution, no application edits, no database operations.

## Evidence boundary and screenshot disposition

All four original images were inspected directly at full resolution. Their native dimensions are 390×1035 and 1440×1014 pixels. The requested text and broad layout were readable in the original views, so no crop, tile, OCR or other preprocessing was needed under the read-special-images decision rule.

The supplied captures visibly show a raw, unstyled staff shell at the top-left and no activity-page body. They precede the current source state, so capture findings and current-source findings are separated below. The current source was inspected statically but was not retested in a browser. Do not treat the route-audit `overflow: false` result as a visual pass: its extracted text is generic shell text, with no activity heading or activity rows.

## Compact status

```yaml
screenID: S-13
route: /app/activity
captureMatrixReviewed: [390-light, 390-dark, 1440-light, 1440-dark]
sourceChangedAfterCapture: true
currentRenderRetested: false
criticalHighMedium: 5
lowestVerifiedScore: 0
finalAcceptance: false
recaptureRequired: true
```

## Executive finding

The activity task is not reviewable in any supplied capture. At both widths and both themes, the image shows `Mantapa`, navigation labels, the sidebar credit, top-bar/search text, `New enquiry`, and the phone navigation labels as a default document-flow list. The expected `Activity log` page heading, description, `Recent changes` card, activity count, activity rows, actor/date details, or empty-state message are not visible. On desktop, most of the canvas is the background; on the phone, the shell flow consumes the capture before the activity content appears.

The current JSX does contain an API-backed activity route: `ActivityView` renders a `PageHeader`, a `Recent changes` card and `ActivityList` (`client/src/pages/Workspace.tsx:589-590`), and `/app/activity` is routed at line 622. The shared shell also has loading and error branches (`Workspace.tsx:632-639`) and `ActivityList` has a no-activity empty branch (`Workspace.tsx:288-290`). However, the current imported `client/src/styles/workspace.css` is only 31 lines of later waitlist/event/vendor/accounting additions and defines none of the base `ws-*` shell, page, card or activity selectors. A repository search found no alternate definitions for these selectors under `client/src`. Therefore the unstyled presentation is not reported as capture-only: it remains an open current-source styling defect, though it was not browser-retested.

## Verified scorecard

Scores are evidence-supported capture scores, not final acceptance scores. `null` means the category was not tested or cannot be established from a static capture; it is not a pass.

| Category from Requirements 15.5 | Verified score (/10) | Evidence basis |
|---|---:|---|
| Layout and spacing | 0 | The activity body is not visible; shell elements fall into raw document flow at x=0 with no sidebar/content grid, page padding, card spacing or header-to-content rhythm. |
| Alignment | 0 | Icons, labels and controls are stacked as default-flow rows rather than aligned in a staff shell, top bar and activity card. The 1440 captures leave the working canvas empty. |
| Hierarchy | 0 | No `Activity log` page heading, description, `Recent changes` section, count, activity row hierarchy or empty-state hierarchy is visible. |
| Typography | 1 | Text is legible, but the capture shows browser/default-flow treatment rather than Fraunces page-title, Manrope interface scale, label scale and card hierarchy required by Section 6.3. |
| Colour | 2 | Light and dark backgrounds visibly switch and broadly correspond to the required `--bg` values, but no activity surfaces, borders, status treatment, token hierarchy or focus colours are rendered. |
| Components and states | 0 | No activity card/list, actor avatar, timestamp row, loading state, empty illustration/message or error presentation is visible in any supplied capture. |
| Responsiveness | 1 | The same broken shell flow appears at 390 and 1440; the phone version also exposes the full sidebar sequence followed by phone-navigation labels. No valid mobile/desktop activity layout is evidenced. |
| Accessibility | `null` | Keyboard, focus-visible, screen-reader, contrast tooling, target-size, zoom, reflow and text-spacing passes were not tested. |
| Motion | `null` | No activity transition, loading motion, reduced-motion behavior or motion timing was tested. |
| Copy | 1 | Shell copy is visible, but activity-specific copy is absent. The captured `Inbox0` and concatenated `MStaff memberViewer/Owner` also show that the unstyled presentation collapses separation between labels, counts and role text. |

**Lowest verified score:** `0/10` (layout, alignment, hierarchy, and components/states). A verified average is intentionally not reported because it would obscure the blocking zero-score categories.

## Confirmed findings

### S-13-001 — Critical — Activity task surface is absent from all supplied captures

- **Screen:** S-13
- **Severity:** Critical — blocks the primary screen task.
- **Viewport/theme:** 390 light, 390 dark, 1440 light, 1440 dark. The full-page files are 390×1035 and 1440×1014 respectively.
- **Rule:** Requirements 6.5 (standard `PageHeader`, `Card`, activity-feed component and states); 15.3 (layout, spacing, alignment, typography and states); 15.7 (Critical means a task is blocked or layout is broken).
- **Evidence:** Every supplied image contains only the raw shell/navigation sequence at the left edge. No `Activity log` h1, timestamped activity records, `Recent changes` heading, count, actor/date details, empty state, loading state or error state is visible. The 1440 images are blank across the remaining canvas. S-13 machine-audit text contains generic shell text but no activity heading or body text.
- **Exact fix:** Restore the staff-shell layout first, then render the current `ActivityView` as a visible page: a styled `Activity log` h1 and description, `Recent changes` card with count, readable actor/action/date rows, and a deliberate empty state when `data.activity` is empty. Keep API data from `/bootstrap`; do not add client-side business fixtures. Capture populated and empty states after the fix.
- **Status:** **Open; affected recapture requested.** The current JSX route exists, so these captures are stale relative to route implementation, but no recapture may be treated as passing until the activity body is visibly rendered.

### S-13-002 — Critical — Current staff shell and activity view have no base visual-system CSS

- **Screen:** S-13
- **Severity:** Critical — current-source styling defect prevents the route from presenting as an app screen.
- **Viewport/theme:** Current source affects all activity viewports and both themes; the same result is visually evidenced by all four supplied captures. Current rendering was not browser-retested.
- **Rule:** Requirements 6.4 (page padding, grid, spacing, control heights and shape); 6.9 (token-backed conformance); 15.3 items 1–7 and 10 (overflow, clipping, spacing, alignment, sizing, typography and flex/grid health); 15.4 (navigation and cards).
- **Evidence:** `StaffShell` emits `.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-content`, `.ws-topbar` and `.ws-bottom-nav` (`Workspace.tsx:264-272`); `ActivityView` emits `.ws-page-header`, `.ws-card`, `.ws-section-heading`, `.ws-count`, `.ws-activity-list`, `.ws-activity-row` and `.ws-activity-line` (`Workspace.tsx:288-290, 589-590`). Current `client/src/styles/workspace.css` contains only later waitlist/event/vendor/accounting rules and no definitions for those base selectors. Repository search found no alternate client stylesheet defining them. The captures show the resulting top-left document flow rather than a styled shell.
- **Exact fix:** Restore or implement the complete token-backed workspace stylesheet, including desktop sidebar/topbar/main grid, page header, cards, section headings/counts, activity list/rows/timeline line/avatar, search and button treatment, light/dark surfaces, and responsive rules. Use the Section 6 tokens; use 24 px desktop and 16 px phone page padding, 16 px card padding, 8 px card radius, the required type scale, and 40/44/48 px controls where applicable. Run the design-conformance and credit checks, then recapture all four S-13 matrix cells.
- **Status:** **Open in current source; source fix plus recapture required.** Static source evidence is sufficient to keep this finding open; no browser retest was performed.

### S-13-003 — High — Mobile and desktop shell modes are not separated, so activity content is pushed below the phone fold

- **Screen:** S-13
- **Severity:** High — obvious responsive layout failure and blocks access to the activity content in the supplied phone evidence.
- **Viewport/theme:** 390 light and 390 dark; the desktop comparison at 1440 light and dark also shows no shell/content separation.
- **Rule:** Requirements 4 shell behavior (collapsible sidebar plus phone bottom bar); 6.4 responsive layout and phone touch targets; 15.2 capture matrix; 15.3 items 1, 3, 5, 6 and 10; 15.6 320 px reflow/manual device pass.
- **Evidence:** At 390 px, the full sidebar sequence is visible first, followed by the search/new-enquiry controls and the phone navigation labels (`Today`, `Calendar`, `Enquiries`, `Inbox`, `More`) in the same vertical document flow. The activity body is not visible within the 1035-pixel full-page capture. At 1440 px, the same raw sequence remains at the left and the rest of the canvas is empty. Current source always renders both `Sidebar` and `.ws-bottom-nav` (`Workspace.tsx:264-272`), but no current stylesheet rules establish the desktop/mobile display model.
- **Exact fix:** Define the desktop shell grid and hide the phone bottom nav above the mobile breakpoint. At phone widths, take the persistent sidebar out of normal flow until `.is-open`, add an accessible drawer/scrim, keep the phone bottom bar fixed above the safe area with at least 44×44 px targets, and give the activity content bottom padding so the bar cannot cover the final row or focused element. Validate at the required 360×740, 390×844, 768×1024, 1024×768, 1280×800, 1440×900 and 1920×1080 sizes, plus 320 px reflow and 200% zoom.
- **Status:** **Open in current source; recapture required.** Drawer interaction, focus order and safe-area behavior remain unverified because no browser/app execution was allowed.

### S-13-004 — Medium — Activity hierarchy and state affordances are absent from the captured presentation

- **Screen:** S-13
- **Severity:** Medium — design-system and comprehension failure after the shell blocker is fixed.
- **Viewport/theme:** 390 light/dark and 1440 light/dark.
- **Rule:** Requirements 6.3 (type hierarchy and sentence-case labels), 6.5 (activity-feed component and loading/empty/error states), 15.3 items 7 and 12, and 15.4 (clear navigation and empty states).
- **Evidence:** No activity-specific heading, section title, count, actor identifier, action text, timestamp, timeline connector, populated row, empty-state illustration/message, loading skeleton or error recovery affordance is visible in any capture. The current JSX has an empty branch (`ActivityList`, `Workspace.tsx:288-290`) and shared loading/error branches (`Workspace.tsx:639`), but the screenshot set does not exercise or prove any of them.
- **Exact fix:** Style the current activity list so each row has a clear actor/avatar, human-readable action, timestamp, and visible timeline/row separation. Add an explicit populated, empty, loading and error treatment with one concise sentence and a recovery action where appropriate. Keep timestamps and action copy readable at `body-sm`, preserve sentence case, and ensure state is not conveyed by colour alone.
- **Status:** **Open; capture-era absence plus current-source state coverage gap.** Recapture populated, empty, loading and error S-13 states after the shell stylesheet is restored; do not mark untested states as passes.

### S-13-005 — Medium — The imported workspace stylesheet does not carry the required source credit header

- **Screen:** S-13
- **Severity:** Medium — Section 14 source-compliance failure.
- **Viewport/theme:** Current source; affects all activity viewports/themes because `Workspace.tsx:50` imports `../styles/workspace.css`.
- **Rule:** Requirements 14.2: every hand-written `.css` source file must begin with the standard mydesignnexus header; the credit guard is required to fail on missing headers.
- **Evidence:** `client/src/styles/workspace.css` begins with a blank line and `/* Connected staff controls · event records, waitlist, vendor ledger and accounting */`, not the required `/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */` header. This is distinct from the visible credit: the current `Sidebar` source does render `<Credit />` (`Workspace.tsx:243`), and the supplied captures do show the credit text, but it is raw-flow content rather than a styled sidebar footer because the shell rules are absent.
- **Exact fix:** Put the standard credit header first in `client/src/styles/workspace.css`, preserve the existing component-specific rules below it, run `npm run check:credits`, and verify the visible S-13 sidebar footer again in both themes. Keep the exact canonical wording from `shared/credits.ts`.
- **Status:** **Open; current-source compliance finding, not browser-retested.**

## Source-vs-capture reconciliation

- **Capture-confirmed:** the four supplied images show no visible activity body and a raw, left-edge document-flow shell. This is a historical capture observation and must remain attributed to those files.
- **Current-source confirmed:** `ActivityView` and `/app/activity` routing exist; the activity data is requested through `/bootstrap`; loading/error branches and an empty activity branch exist; the base shell/activity CSS selectors are missing from the current imported stylesheet; the stylesheet header is non-compliant.
- **Not claimed:** no browser retest, keyboard pass, motion pass, screen-reader pass, database inspection, or API execution was performed. The current-source findings are static code findings, not a claim that a newly rendered build was retested.

## Unverified — do not treat as passes

- Loading, populated, empty, error, long-content and permission-limited activity states.
- Keyboard-only navigation, focus order, focus-visible rings, account menu, mobile More/drawer behavior, and screen-reader announcements.
- Motion, reduced-motion behavior, route transitions and activity-row update feedback.
- Contrast tooling and exact WCAG 2.2 AA results for activity surfaces and states.
- 360, 768, 1024, 1280 and 1920 widths; the supplied files cover only 390 and 1440 widths.
- 320 px reflow, 200% zoom, text-spacing override, offline, slow 4G, low-end Android and calendar-offline behavior.
- Actual API/database-backed populated activity content; no database operation was performed.
- Final acceptance or a 9/10 target score.

## Required recapture / exit criteria

1. Add the missing token-backed workspace shell/activity styles and fix the CSS credit header.
2. Render the current source at 390 and 1440 in light and dark; confirm the `Activity log` heading, `Recent changes` card/count, activity rows or explicit empty state, sidebar footer credit and correctly separated phone navigation are visible.
3. Recapture the four affected S-13 matrix cells as full-page images and update the route-audit evidence. Add the required loading, populated, empty and error state captures before treating states as reviewed.
4. Run the broader Section 15 matrix and manual keyboard/focus/reflow checks. Do not close the current-source findings from the old captures alone.

## Compact structured fields

```yaml
screenID: S-13
route: /app/activity
severitySummary: {critical: 2, high: 1, medium: 2, low: 0}
criticalHighMedium: 5
lowestVerifiedScore: 0
sourceChangedAfterCapture: true
currentRenderRetested: false
recaptureRequired: true
finalAcceptance: false
```
