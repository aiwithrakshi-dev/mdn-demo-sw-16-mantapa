<!--
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 -->
# Bookings UI review — S-06

**Review type:** Current-work review, not final acceptance  
**Reviewed:** 2026-12-04  
**Screen:** `/app/bookings` (bookings list; detail route `/app/bookings/:id` inspected in source only)  
**Evidence:** `bookings-390-light.png`, `bookings-390-dark.png`, `bookings-1440-light.png`, `bookings-1440-dark.png`; current source in `client/src/pages/Workspace.tsx`, `client/src/index.css`, `client/src/styles/tokens.css`, and `client/src/styles/workspace.css`; `docs/ROUTE_AUDIT.json`  
**Restrictions followed:** No browser/app interaction, application edits, or database operations. The four supplied PNGs were read directly with image file tools. Their text was readable at the supplied view, so no crop or tile was created.

## Evidence and chronology

The supplied PNGs were captured at 390 × 1035 and 1440 × 1014 pixels. Their file timestamps are 2026-12-04 14:40:46–14:40:54 UTC. The current `Workspace.tsx` timestamp is 14:42:06 UTC, so the source is newer than the captures. Findings below distinguish what is visible in the old captures from defects confirmed in the newer source; the old captures must not be treated as a complete current visual baseline.

All four supplied captures show the same shell-only state: the background, the sidebar labels, top search/new-enquiry controls and phone bottom navigation are visible, but no `Bookings` page header, search/list content, table, empty state, loading state, or error state is visible. The 1440 captures also show the shell laid out as a narrow, unstyled vertical column at the left rather than as a desktop sidebar plus main content. The 390 captures show the same shell flow rather than a phone-optimised bookings surface. `ROUTE_AUDIT.json` corroborates this limitation for the route: its four bookings entries have `heading: []` and shell-only text, while reporting no browser errors.

The newer source does contain a bookings dispatch at `Workspace.tsx:606-639`: `/app/bookings` maps to `DataTableView type="bookings"`; `DataTableView` defines the columns Event, Date, Hall, Guests and Status at lines 409–416, and `DataRow` defines a customer/date/hall/guest/status row at lines 435–436. However, `Workspace.tsx` imports `styles/workspace.css`, while the active stylesheet contains only 32 lines of accounting/waitlist additions and has no definitions for the shell/table classes (`.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-content`, `.ws-page-header`, `.ws-table`, etc.). The global `index.css` also has no such definitions. This is a current-source issue, not merely an old-capture discrepancy.

## Confirmed findings

### F-01 — Bookings surface is absent from every supplied capture

- **Screen ID:** S-06
- **Severity:** Critical
- **Viewport/theme:** 390 light, 390 dark, 1440 light, 1440 dark
- **Rule:** Requirements §15.3 (the screen must render its inventory item and its states); §15.4 (navigation, cards and tables must be present and usable); §15.7 (Critical findings block a task or break layout).
- **Evidence:** Direct visual read of all four named PNGs: each ends after the shell/bottom navigation; no `Bookings` heading or booking list/table is present. `ROUTE_AUDIT.json` bookings records have `heading: []` and shell-only text.
- **Exact fix:** Repair the capture/runtime path so the authenticated `/app/bookings` route waits for and displays the page content, then recapture exactly 390 and 1440 in both themes. Verify that the recapture contains the `Bookings` heading, description, search, table or intentional empty state, and the visible credit. Do not use the current four images as a visual pass.
- **Status:** Open; **recapture required**. This is a capture finding. The newer source contains a bookings route, so the old screenshots alone do not prove that the newer component is absent.

### F-02 — Current source has no active visual layout for the staff workspace/bookings table

- **Screen ID:** S-06
- **Severity:** Critical
- **Viewport/theme:** All supported viewports/themes; visibly implicated by all four supplied captures
- **Rule:** Requirements §6.4 (24 px page padding, 12-column grid, responsive phone layout); §6.9 (screens must be built from tokenised components); §15.3 rules 1, 2, 4, 5, 6 and 7 (overflow/clipping, overlap, spacing, alignment, sizing and typography); §15.7.
- **Evidence:** Current `Workspace.tsx:264-272` renders `.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-content` and `.ws-bottom-nav`; `Workspace.tsx:218-219` renders `.ws-page-header`; `Workspace.tsx:409-416` renders `.ws-toolbar`, `.ws-table-card` and `.ws-table`. Current `client/src/styles/workspace.css` has no definitions for any of those layout/table classes, and `client/src/index.css` has no definitions either. The supplied captures visibly show the resulting shell as unstyled, stacked content at the left, with the main bookings surface not laid out.
- **Exact fix:** Restore or implement the workspace shell and table styles in a token-backed stylesheet: desktop flex shell with a fixed/collapsible sidebar and `min-width: 0` main column; 24 px desktop/16 px phone content padding; page header and table/card grid edges aligned; tokenised type, borders, surfaces, buttons, status pills and focus rings; desktop table overflow handling; a deliberate phone table/list treatment at 360–390 px; bottom navigation fixed only for the phone breakpoint. Then recapture 390/1440 light/dark and run the route audit.
- **Status:** Open; current-source defect. The source is newer than the screenshots, so this must be fixed and recaptured rather than marked as an already-fixed screenshot regression.

### F-03 — Booking table rows are not keyboard-operable interactive controls

- **Screen ID:** S-06
- **Severity:** High
- **Viewport/theme:** All viewports/themes (current source)
- **Rule:** Requirements §15.3 rule 8 (focus/colour); §15.6 (keyboard-only pass); §15.7; WCAG 2.1.1 Keyboard and 2.4.7/2.4.11 focus visibility as applicable.
- **Evidence:** Current `Workspace.tsx:435-436` renders a bookings `<tr onClick={() => go(`/app/bookings/${idOf(row)}`)}>` with no link/button descendant, no `tabIndex`, no `role`, and no keyboard handler. A pointer click can open a booking, but the source does not provide a keyboard action or a focusable row control.
- **Exact fix:** Make the primary row action a real keyboard-focusable `<a href="/app/bookings/:id">` inside the first cell, or add a clearly named button/link per row. Preserve native table semantics, expose the customer/event name and destination in the accessible name, and show the mandated 2 px `--primary` focus ring with 2 px offset. Do not rely on a clickable `<tr>` alone.
- **Status:** Open; current-source accessibility defect. Keyboard behavior was not retested because this review was source/screenshot inspection only.

### F-04 — Phone navigation has no current-route state in source, and phone table behavior is not implemented in the active CSS

- **Screen ID:** S-06
- **Severity:** High
- **Viewport/theme:** 390 light and dark (source issue; screenshot layout corroborates the unstyled phone shell)
- **Rule:** Requirements §4 shell definition (phone bottom bar); §6.4 touch targets and responsive layout; §15.3 rules 1, 5, 6 and 10; §15.4 navigation requires clear active states.
- **Evidence:** Current `StaffShell` at `Workspace.tsx:271-272` maps the phone items to plain `<a>` elements and never adds an active/current class or `aria-current` based on `pathname`; the `More` item is also not a route. The active stylesheet has no bookings table/mobile rules, so there is no source-backed phone treatment for the five-column bookings table. The 390 captures show the phone shell but no bookings content from which to verify a responsive list/table state.
- **Exact fix:** Add pathname-based active styling and `aria-current="page"` to the phone navigation (including a clear More-sheet state), keep every phone target at least 44 × 44 px, and implement an intentional 360–390 px bookings presentation: either a semantic stacked booking list with all required fields or a horizontally scrollable table with an explicit accessible label and no page-level overflow. Recapture 390 light/dark after the fix.
- **Status:** Open; current-source/recapture issue. Actual overflow and touch geometry remain to be verified in a fresh capture.

## Evidence-supported scores (provisional, not acceptance)

The page-content absence and unstyled shell are directly visible, so the following low scores are evidence-supported. A score is not supplied for categories that require interaction or states not present in the captures.

| Category | Score / 10 | Basis |
|---|---:|---|
| Layout and spacing | 1 | Shell is stacked at the left; bookings content is absent. |
| Alignment | 1 | Desktop and phone shell elements do not form the required app/content alignment. |
| Hierarchy | 1 | No bookings heading, table, empty state or primary screen action is visible. |
| Typography | 1 | Visible shell text is unstyled/default-looking; bookings type cannot be evaluated. |
| Colour | 2 | Light/dark background themes are visibly distinct, but booking surfaces/status colours cannot be evaluated. |
| Components and states | 1 | No bookings table/card, populated state or empty state is visible. |
| Responsiveness | 1 | 390 and 1440 both show the same broken shell flow; intended responsive bookings behavior is absent from the captures. |
| Accessibility | null | Keyboard, screen-reader, contrast and focus paths were not retested; source does confirm the row-action issue in F-03. |
| Motion | null | No motion state was captured or tested. |
| Copy | null | The bookings copy is not visible in the supplied captures; source strings were inspected but not visually verified. |

**Lowest verified score:** 1/10 (layout, alignment, hierarchy, typography, components/states and responsiveness).

## Not verified / do not treat as passes

- Fresh populated bookings data, dates, hall names, guest counts, status-pill wording, money formatting and long names.
- Intentional empty, loading, error, offline and permission-limited bookings states.
- Booking detail route tabs, planning, payments, documents, vendors, settlement and cancellation flows.
- Keyboard-only navigation, focus visibility, screen-reader table/row announcements, 200% zoom, 320 px reflow and text-spacing override.
- Motion, reduced-motion behavior, loading transitions and 60 fps behavior.
- Contrast ratios for booking content, table row sizing, touch-target measurements and actual overflow after CSS is restored.
- Current screenshots after the newer source changes. Affected 390 and 1440 light/dark captures are required before this screen can be accepted.

## Review conclusion

This is not a final acceptance pass. The supplied evidence does not show a bookings screen at all. The current source now has a route and table implementation, but it also confirms missing workspace/table styling and a keyboard-inaccessible row action. Fix the current-source issues, repair the capture/runtime path, and request a fresh four-image recapture before scoring the visual details or treating any untested state as passing.
