<!--
Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
mydesignnexus
-->

# S-09 · Vendors screen review

**Review type:** current-work review, not final acceptance  
**Route:** `/app/vendors`  
**Screen ID:** `S-09`  
**Evidence reviewed:** `docs/screenshots/routes/vendors-390-light.png`, `vendors-390-dark.png`, `vendors-1440-light.png`, `vendors-1440-dark.png`; current `client/src/pages/Workspace.tsx`, `client/src/styles/workspace.css`, `client/src/components/Brand.tsx`, relevant server source, and Requirements Sections 6, 9.8, 14 and 15.  
**Restrictions followed:** no browser/app execution, no application edits, no database operations.  
**Image-readability note:** all four originals were inspected at full resolution. Dimensions are 390×1035 and 1440×1014; none met the special-image geometry signals and the requested layout/text was readable, so no crop or tile preprocessing was needed.

## Compact status

```yaml
screenID: S-09
route: /app/vendors
captureMatrixReviewed: [390-light, 390-dark, 1440-light, 1440-dark]
sourceChangedAfterCapture: true
currentRenderRetested: false
criticalHighMedium: 5
lowestVerifiedScore: null
finalAcceptance: false
```

The captures are not a reliable current baseline: they precede the current `Workspace.tsx` vendors route implementation. They still document a confirmed capture defect and require affected recapture after the current source/style work is rendered.

## Evidence-backed findings

### S-09-001 — Critical — vendors content absent in all supplied captures

- **Viewport/theme:** 390 light, 390 dark, 1440 light, 1440 dark.
- **Rule:** Requirements 15.3 (layout, alignment, typography, states) and 15.4 (clear navigation/content hierarchy); Section 6.5 requires the screen to use the standard table/card components and states.
- **Evidence:** each supplied image contains the staff navigation at the left and, on the phone capture, the bottom navigation, but no `Vendors` page heading, description, search control, vendor table, empty state, loading state, or ledger entry point. The rest of the 1440 canvas is blank. The route-audit text for these four captures likewise has no vendors heading or page rows.
- **Exact fix/status:** **Affected recapture requested; not classified as a current blank-route bug.** The newer source now routes `/app/vendors` to `DataTableView type="vendors"` (`client/src/pages/Workspace.tsx:606-616`) and includes the table/ledger implementation. Render the current source, fix any remaining styling issues below, then recapture all four supplied matrix cells. Do not reuse these blank captures as a baseline.

### S-09-002 — Critical — current vendors shell/table has no base visual system rules

- **Viewport/theme:** current source affects all vendors viewports/themes; the supplied captures show the resulting unstyled/empty-looking shell, but current source was not browser-retested.
- **Rule:** Requirements 6.4 (page padding, spacing, grid, control sizing), 6.5 (standard components and states), 6.9 (token-driven conformance), and 15.3 items 1–7 (overflow, spacing, alignment, sizing and typography).
- **Evidence:** current `StaffShell` emits `.ws-app`, `.ws-main`, `.ws-content`, `.ws-sidebar`, `.ws-topbar` and `.ws-bottom-nav` (`Workspace.tsx:264-272`); `DataTableView` emits `.ws-page-header`, `.ws-toolbar`, `.ws-table-card`, `.ws-table` and the vendor table (`Workspace.tsx:409-416`). The imported `client/src/styles/workspace.css` contains only 31 lines of waitlist/event/vendor-form additions and has no definitions for those base shell/page/table classes. A repository search found no alternate definitions for them under `client/src`. This leaves the current vendors implementation without the required layout, spacing, typography, responsive table treatment, or theme styling.
- **Exact fix/status:** **Open; current-source static finding, not browser-retested.** Restore/implement the complete token-backed workspace stylesheet for the shell, page header, toolbar/search, card, table, responsive phone layout and bottom navigation. Use the Section 6 tokens only; add 44×44 phone targets, 24px desktop target minimum, table row/column alignment, truncation handling, light/dark variables and responsive rules. Recapture 390 light/dark and 1440 light/dark after the fix.

### S-09-003 — High — vendor rows are mouse-only controls

- **Viewport/theme:** current source; all viewports/themes. Interaction was not executed.
- **Rule:** Requirements 15.6 keyboard-only pass and 15.3 item 8 (focus), plus WCAG 2.1.1 Keyboard and 2.4.7/2.4.11 focus visibility as applicable.
- **Evidence:** `DataRow` returns the vendor row as `<tr onClick={() => onSelect?.(row)}>` (`Workspace.tsx:435-439`). The row has no keyboard handler, `tabIndex`, role, or focusable child for opening the ledger dialog. A keyboard user cannot reach the vendor record action from the table row.
- **Exact fix/status:** **Open; current-source static finding, not interaction-retested.** Put a real focusable button/link in the vendor-name or action cell (preferred), or provide a correctly labelled, keyboard-operable control with Enter/Space behavior and a visible `--primary` focus ring. Preserve table semantics and announce the destination/action, e.g. `Open ledger for Annapurna Caterers (demo)`.

### S-09-004 — Medium — venue ledger does not expose the required month-scoped commission statement

- **Viewport/theme:** current source; primarily the vendor ledger dialog at all viewports/themes. Dialog states were not executed.
- **Rule:** Requirements 9.8: the venue sees a commission statement per vendor and month, marked `No payment collected`; Requirements 15.3 item 13 (money/ledger truth) and 15.4 (cards/tables/dialogs).
- **Evidence:** the main vendor table exposes only `Vendor`, `Category`, `Contact`, `Requests`, `Status` (`Workspace.tsx:410`). `VendorLedgerPanel` provides a generic `Download statement` button and an unfiltered ledger list (`Workspace.tsx:448-456`), but has no month selector, month heading/filter, commission-only view, or visible `No payment collected` label. The explanatory copy says Mantapa records outside payments but does not present the required statement-by-month view.
- **Exact fix/status:** **Open; current-source static finding, not dialog-retested.** Add a month selector/default current month, a clearly labelled commission statement summary per vendor/month, separate `commission due` and `commission received` totals/rows, and the exact visible copy `No payment collected` where applicable. Pass the selected month to the API/PDF and keep the ledger table export aligned with the selected month.

### S-09-005 — Medium — imported workspace stylesheet lacks the required source credit header

- **Viewport/theme:** current source; vendors imports `client/src/styles/workspace.css`.
- **Rule:** Requirements 14.2: the standard mydesignnexus header must be the first lines of every hand-written `.css` source file; the Section 14 guard checks this.
- **Evidence:** `client/src/styles/workspace.css` begins with a blank line followed by `/* Connected staff controls · event records, waitlist, vendor ledger and accounting */`; it does not begin with the required `/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */` header. The vendors screen imports this stylesheet through `Workspace.tsx:50`.
- **Exact fix/status:** **Open; source compliance finding, not browser-retested.** Put the standard credit header first in `workspace.css`, then run the credit guard and recapture the vendors route. This is not evidence that the visible sidebar credit itself is absent: the current shell does render `<Credit />` (`Workspace.tsx:243`), while the supplied captures visibly show the credit line.

## Scores

Scores are intentionally `null`: the only screenshots available are stale relative to the current source, and no browser/app retest or keyboard/motion/state pass was authorized. A numeric score would conflate the old blank capture with the newer implementation.

| Category from Requirements 15.5 | Verified score / 10 | Evidence status |
|---|---:|---|
| Layout and spacing | null | Stale capture shows no route content; current source CSS not rendered here |
| Alignment | null | No current render |
| Hierarchy | null | Stale capture lacks vendors hierarchy; current source not rendered |
| Typography | null | No current render |
| Colour | null | Light/dark source tokens exist, but current vendors render not retested |
| Components and states | null | Source contains table, empty/loading/error and ledger paths; states not executed |
| Responsiveness | null | 390/1440 stale captures only; no current render or 360/768/1024/1280/1920 checks |
| Accessibility | null | Static keyboard issue is reported; no axe, keyboard, screen-reader or focus pass |
| Motion | null | No motion behavior was executed |
| Copy | null | Current source copy was inspected, but visible current output and all states were not retested |

## Untested / do not treat as passes

- Current post-source-change rendering at 390 and 1440 in either theme.
- Required 360, 768, 1024, 1280 and 1920 widths; 320px reflow and 200% zoom.
- Loading, populated, empty, error, long vendor names, long ledger content, large counts and permission-limited roles.
- Vendor selection dialog, statement download, request form, ledger-entry form, validation errors, disabled/loading states and close/focus return.
- Keyboard-only navigation, focus order/rings, screen reader semantics, touch-target measurement and text-spacing override.
- Reduced-motion and normal-motion behavior; no motion pass was performed.
- Contrast/axe results for the current vendors route; no browser or app execution was performed.
- DB/API execution and cross-tenant/role behavior; this report is not a feature-execution audit.

## Recapture request

After the open source findings are addressed, recapture `/app/vendors` as full-page screenshots at minimum `390×844` and `1440×900` in light and dark, then repeat the required wider/narrower Section 15 matrix and the vendor ledger dialog states. Keep the four supplied blank captures as historical evidence only; do not overwrite them without an explicit before/after relationship.
