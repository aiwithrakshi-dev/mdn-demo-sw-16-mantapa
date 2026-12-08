<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# UI review — S-08 Documents

**Review type:** current-work review, not final acceptance  
**Route:** `/app/documents`  
**Screen ID:** S-08  
**Review date:** 2026-12-04  
**Reviewer scope:** supplied 390/1440 light/dark captures plus current source inspection. No browser retest, application edits, or database operations were performed.

## Evidence and limitations

The four supplied files were read at their original resolution with the `read-special-images` workflow. They are ordinary-sized raster screenshots (390 × 1035 and 1440 × 1014); the requested visual relationships are readable in the whole-image view, so no crop or tile was necessary.

| Capture | Dimensions | Direct visual evidence |
|---|---:|---|
| `documents-390-light.png` | 390 × 1035 | Raw, left-stacked navigation and top-bar text; no Documents heading, toolbar, records, or empty/error state. |
| `documents-390-dark.png` | 390 × 1035 | Same raw flow in dark theme; no Documents content. |
| `documents-1440-light.png` | 1440 × 1014 | Same raw flow at desktop width; most of the image is blank; no Documents content. |
| `documents-1440-dark.png` | 1440 × 1014 | Same raw flow at desktop width; most of the image is blank; no Documents content. |

The route audit entries for `documents` (`docs/ROUTE_AUDIT.json:342-388`) report no measured overflow/errors and confirm the app-shell credit, but their extracted text also contains only shell text. The capture raster heights do not match the Section 15 target heights (390 × 844 and 1440 × 900), so height-specific conclusions remain limited.

Current source is newer than the captures in the relevant route implementation: `client/src/pages/Workspace.tsx:409-416` renders the documents `PageHeader`, search toolbar, table, empty state, and role-gated **Issue document** action; `Workspace.tsx:615` routes `/app/documents` to it. Therefore, the screenshot absence of page content is recorded as an incomplete/stale capture finding, not as proof that the current documents component has no content. The current source still has a separate styling defect: `Workspace.tsx:264-272` emits the staff-shell classes and `Workspace.tsx:218-219`, `409-416` emit page/table classes, but `client/src/styles/workspace.css:1-31` defines only later waitlist/vendor/accounting rules and none of the shell, header, card, table, button, or loading classes. `client/src/main.tsx:6` imports global CSS, while `Workspace.tsx:50` imports this incomplete workspace stylesheet. This source finding is current and explains the raw-flow appearance.

## Verified scores only

Scores are deliberately limited to categories directly evidenced by the captures/source. They are not acceptance scores and are not extrapolated to untested states.

| Category | Verified score / 10 | Evidence basis |
|---|---:|---|
| Layout and spacing | **1** | At both supplied widths, the shell is a default vertical flow at the left edge; the documents content area is absent. |
| Alignment | **1** | Navigation, account, credit, search, and mobile-bar text do not share the required shell/grid alignment; all collapse to the left edge. |
| Hierarchy | **1** | No Documents page title, description, toolbar, table, or empty state is visible. |
| Typography | **1** | The capture shows browser-default-looking text/line treatment rather than the required Fraunces/Manrope/IBM Plex Mono hierarchy. |
| Colour | `null` | Background light/dark tokens are visible, but there is no rendered document surface/table/status treatment to assess. |
| Components and states | `null` | The supplied images do not expose the table, row actions, issue dialog, empty state, error state, or loading skeleton in a reviewable way. |
| Responsiveness | **1** | The same unstyled default flow appears at 390 and 1440; the required responsive document layout cannot be verified. |
| Accessibility | `null` | Static screenshots cannot verify keyboard order, focus rings, semantics, screen-reader labels, contrast of controls, or target sizing. |
| Motion | `null` | No transition or state change was captured; reduced-motion behavior was not tested. |
| Copy | `null` | Only shell copy is visible; document-specific headings, helper text, table labels, and empty/error copy cannot be reviewed. |

**Lowest verified score:** 1/10 (layout, alignment, hierarchy, typography, responsiveness). This is not a final grade because the captures are incomplete and the current source requires a styling repair/recapture loop.

## Confirmed findings

Every finding below uses screen ID S-08 and includes the exact evidence, rule, fix, and status. “Screenshot finding” means it is confirmed in the supplied image but must not be treated as a current populated-screen defect until a settled recapture exists.

### S-08-F01 — Staff shell and documents surface render as unstyled default flow

- **Screen:** S-08 (`/app/documents`)
- **Severity:** High
- **Viewport/theme:** 390 light, 390 dark, 1440 light, 1440 dark (all supplied captures)
- **Rule:** Requirements §6.4 (page padding, grid, control sizing, card/table shape); §6.5 (shared `PageHeader`, `DataTable`, `EmptyState`, and interactive states); §15.3 items 4–7 (spacing, alignment, sizing, typography); §15.7 (High severity for an obvious layout defect).
- **Evidence:** In every capture, the navigation labels, account block, credit, search, “New enquiry”, and mobile bar appear as unstyled left-aligned text/icons in a single vertical document flow. The 1440 captures leave nearly the entire right side blank. The current source emits `.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-content`, `.ws-page-header`, `.ws-toolbar`, `.ws-table-card`, `.ws-table`, `.ws-button`, `.ws-empty`, and `.ws-bottom-nav` (`Workspace.tsx:194-272`, `409-416`), but `client/src/styles/workspace.css:1-31` has no definitions for these classes; the source import path is active (`Workspace.tsx:50`).
- **Exact fix:** Restore or author the complete staff-workspace stylesheet using the Section 6 tokens: establish the desktop sidebar/main grid, mobile off-canvas navigation and bottom bar, page-header/content spacing, card/table surfaces, token typography, button/control heights, table overflow behavior, and focus/disabled states. Keep all values token-backed; ensure the stylesheet is imported before the first visual frame. Then recapture S-08 at the requested 390 × 844 and 1440 × 900 light/dark targets, plus the remaining Section 15 matrix.
- **Status:** **Confirmed current-source defect; fix required.** The screenshots are supporting visual evidence, but a post-fix recapture is required before judging the repaired visual result.

### S-08-F02 — Supplied captures are incomplete loading/settling captures and block document review

- **Screen:** S-08 (`/app/documents`)
- **Severity:** High
- **Viewport/theme:** 390 light, 390 dark, 1440 light, 1440 dark (all supplied captures)
- **Rule:** Requirements §6.5 (loading, empty, error, and populated states); §9.7 (GST document list and issue/download flows); §15.2 (capture matrix); §15.3 item 12 (state coverage); §15.7 (annotated evidence and recapture after fixes).
- **Evidence:** None of the four images contains the route title “Documents”, the description about GST records, the document search field, table headers, document rows, the owner/accountant “Issue document” action, or the `EmptyState`. The current route source does contain those branches (`Workspace.tsx:174-182`, `409-416`) and the top-level query explicitly renders a loading branch before `WorkspaceContent` (`Workspace.tsx:632-639`). This makes the supplied images insufficient to establish the current populated or empty documents experience; the blank body is consistent with an unsettled/failed-to-style render rather than the current route code being absent.
- **Exact fix:** Re-run the capture only after the bootstrap query has settled and the route has painted its actual state. Capture at least populated and empty data, plus loading and error states, for owner and accountant; include the issue-document dialog and PDF action as separate inventory items. If the settled page is still blank, record the network/error evidence and fix that path before recapturing.
- **Status:** **Confirmed screenshot limitation; not a confirmed current content defect. Recapture required after S-08-F01 and data/bootstrap settlement.** Do not use these four images as visual baselines for the documents table.

### S-08-F03 — Documents-specific visual quality is not reviewable from the supplied evidence

- **Screen:** S-08 (`/app/documents`)
- **Severity:** Medium
- **Viewport/theme:** 390 light, 390 dark, 1440 light, 1440 dark (all supplied captures)
- **Rule:** Requirements §6.2 (document/status colour and money presentation), §6.3 (document typography and mono identifiers), §6.5 (document preview/download components and states), §15.3 items 8 and 13 (colour/focus and documents/money), §15.5 (score every screen category from evidence).
- **Evidence:** No document number, type, status, event, issued date, rupee total, PDF action, table header, status pill, or document dialog is visible in any capture. Consequently, no claim can be made about Indian rupee grouping, right-aligned totals, IBM Plex Mono identifiers, status words/icons/patterns, document footer credit placement, or readable dark-theme surfaces.
- **Exact fix:** After the shell and settled capture are repaired, capture the populated documents table with representative receipt voucher, tax invoice, refund voucher, credit note, and bill-of-supply rows; verify `₹`/Indian grouping, mono series numbers, right-aligned totals, status text plus non-colour cues, row/download affordances, and dark-theme contrast. Capture empty/error/long-content and role-limited states separately.
- **Status:** **Review blocked / unverified; no current visual defect asserted beyond the source styling defect in S-08-F01.**

## Verified positives

- The exact app-shell credit line is visible in all four captures, although it is unstyled: “Design & developed by mydesignnexus — https://www.mydesignnexus.in/”. This agrees with the `Credit` component and Section 14.3’s app-shell requirement (`client/src/components/Brand.tsx:6`; `Workspace.tsx:243`).
- Light and dark background values visibly switch between the warm light and dark token backgrounds. This does not verify component-level colour contrast or document surfaces.
- The source has an explicit role gate for issuing a document (`owner` or `accountant`) and provides an empty-state branch and PDF button (`Workspace.tsx:402`, `416`, `432`, `438`). These are source-level implementation observations, not visual or interaction passes.

## Explicitly unverified / request affected recapture

The following are not passes because the captures do not show them or were not tested: populated document rows; loading skeleton quality; empty and error states; issue-document dialog and validation/error states; PDF download success/failure; owner versus accountant versus viewer/front-desk visibility; keyboard-only order and focus-visible rings; screen-reader announcements/table semantics; 200% zoom and 320px reflow; text-spacing override; 360, 768, 1024, 1280, and 1920 widths; 390 × 844 and 1440 × 900 target-height captures; long document numbers/event names/Indic text; large rupee amounts; dark-theme contrast of cards and statuses; reduced-motion behavior; hover/active/disabled/loading states; offline/slow-4G behavior; and actual document PDF/A4 layout, totals reconciliation, amount-in-words, and footer-credit placement.

**Recapture request:** repair the missing workspace styles, wait for bootstrap settlement, and recapture S-08 in both themes at the target dimensions. Add populated, empty, loading, error, permission-limited, issue-dialog, and PDF/download inventory items before assigning any further numeric category scores or considering acceptance.
