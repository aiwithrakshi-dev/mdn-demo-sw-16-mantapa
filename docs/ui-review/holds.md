<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->

# UI review — S-04 Holds

**Review type:** Current-work review; not final acceptance  
**Route:** `/app/holds`  
**Screen ID:** `S-04`  
**Evidence reviewed:** the four supplied screenshots plus current source and audit documents; no browser retest, application edits, or database operations were performed.  
**Capture files:** [390 light](/home/ubuntu/mantapa/docs/screenshots/routes/holds-390-light.png), [390 dark](/home/ubuntu/mantapa/docs/screenshots/routes/holds-390-dark.png), [1440 light](/home/ubuntu/mantapa/docs/screenshots/routes/holds-1440-light.png), [1440 dark](/home/ubuntu/mantapa/docs/screenshots/routes/holds-1440-dark.png)  
**Requirements:** Sections 6, 14 and 15 of [REQUIREMENTS.md](/home/ubuntu/mantapa/docs/REQUIREMENTS.md)  
**Machine evidence:** the four S-04 entries in [ROUTE_AUDIT.json](/home/ubuntu/mantapa/docs/ROUTE_AUDIT.json) report `overflow: false`, no errors/violations, no heading, and only generic shell text. That is not evidence that the Holds body rendered or that its controls/states passed.

## Executive summary

All four supplied captures show only the staff shell in raw top-left document flow. The Holds page title, hold table, live countdowns, filter tabs, waitlist offers, and hold actions are absent at both widths and both themes. The native screenshots are readable as whole images (`390×1035` and `1440×1014`); no crop or tile was needed under the read-special-images decision rule. This is a confirmed **capture-era** failure, but it must not be treated as a current runtime failure without a recapture.

The current source is newer than the captures: `Workspace.tsx` now routes `/app/holds` to `HoldsView`, which includes Active/Expired/All holds filters, a server-recheck notice, countdown rendering, create/release/extend actions, an empty state, and a waitlist panel with loading/error/offer responses. Those source changes require affected recapture. However, the current stylesheet remains actionable: `client/src/styles/workspace.css` contains only the small waitlist/event/vendor/accounting addendum and no base declarations for the staff shell, page header, cards, table, filters, buttons, forms, countdown, status, or mobile navigation classes used by the current Holds source. Therefore the recapture should not be considered ready until the missing token-backed workspace styling is restored.

## Verified scorecard

Scores are only given where the supplied captures or current source provide direct evidence. They are not final acceptance scores and are not rounded up to the Section 15 target of 9/10.

| Category | Verified score (/10) | Evidence basis |
|---|---:|---|
| Layout and spacing | 0 | All four captures omit the Holds body and show shell elements in default vertical flow at the left edge; no page padding, content grid, table card, or section spacing is visible. |
| Alignment | 0 | No Holds header/table/card alignment can be assessed in the captures; shell icon/label pairs are visibly separated into raw document-flow rows. |
| Hierarchy | 0 | The Holds page title and its primary task hierarchy are absent; only shell navigation and global search/new-enquiry text are visible. |
| Typography | 1 | Visible shell text is legible, but the capture shows default-flow treatment rather than the Section 6 Fraunces/Manrope page hierarchy. Current source imports the required fonts, but it does not provide the missing workspace component styling. |
| Colour | 2 | Light and dark backgrounds match the required `--bg` values visually (`#FAF7F2` / `#12100E`), but no Holds surfaces, status treatments, countdown emphasis, patterns, focus colours, or contrast checks are evidenced. |
| Components and states | 0 | No Holds table, countdown, status, filter tabs, waitlist, empty state, dialog, or action controls are visible in any supplied capture. Current JSX contains newer components, but they have not been visually retested. |
| Responsiveness | 1 | 390px and 1440px captures show the same broken shell/content separation; no valid phone or desktop Holds layout is visible. `overflow: false` only confirms the measured document did not exceed the viewport. |
| Accessibility | `null` | Keyboard-only traversal, focus-visible appearance, screen-reader announcements, accessible table behavior, contrast tooling, target sizes, zoom/reflow, and text-spacing overrides were not tested. |
| Motion | `null` | No countdown animation, expiry transition, reduced-motion behavior, or interaction feedback was tested. |
| Copy | 1 | Visible shell copy includes glued strings such as `Inbox0` and `MStaff memberViewer/Owner`; the Holds-specific title, explanatory copy, countdown labels, empty state, and action copy are absent from the captures. Current source has newer Holds copy, so the capture text is not treated as current copy evidence. |

**Lowest verified score:** `0/10` (layout, alignment, hierarchy, and components/states)  
**Verified Critical/High/Medium findings:** `4` (`1` Critical, `2` High, `1` Medium)  
**Current-work disposition:** **Not accepted. Recapture is required after the current styling/source issues are addressed.**

## Confirmed findings

### S-04-01 — Critical — Holds task surface is absent from all supplied captures

- **Severity:** Critical — blocks the primary screen task and breaks the captured layout.
- **Viewport/theme:** `390×1035/light`, `390×1035/dark`, `1440×1014/light`, `1440×1014/dark`.
- **Rule:** Requirements 4 (`/app/holds` must show all holds with countdowns and waitlists); Section 6.5 Holds-related components/states; Section 15.3(12) loading/empty/error/long-content states; Section 15.7 Critical = blocks a task or breaks layout.
- **Evidence:** In every supplied image, the visible content ends after the shell/navigation flow and the remainder is only the theme background. There is no `Holds` page header, hold row, family/hall/date data, expiry countdown, status, filter count, waitlist offer, empty state, or action. The S-04 audit entries also have `heading: []` and generic shell-only text.
- **Exact fix:** Do not use these images as current acceptance evidence. Recapture S-04 after the current `HoldsView` is mounted with seeded data, showing the page header, active holds, countdowns, filter tabs, actions, and waitlist section in all four matrix cells. Also capture explicit empty/loading/error/permission-limited and dialog/conflict states as required by the inventory.
- **Status:** **Capture-era finding; recapture required.** Current source is newer and now contains a Holds implementation (`Workspace.tsx` routes `/app/holds` to `HoldsView`), so this finding is not asserted as a current runtime defect until recapture.

### S-04-02 — High — Current source has no base styling for the Holds staff shell or page controls

- **Severity:** High — obvious design-system and usability failure if the current source is rendered.
- **Viewport/theme:** Source-confirmed for the intended `390` and `1440` light/dark matrix; the supplied captures visually corroborate the unstyled result.
- **Rule:** Section 6.4 page padding/grid/shape/depth; Section 6.9 token enforcement; Section 15.3(4–11) spacing, alignment, sizing, typography, colour/focus and flex/grid health; Section 15.4 navigation, cards and tables.
- **Evidence:** `Workspace.tsx` uses `.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-content`, `.ws-topbar`, `.ws-page-header`, `.ws-toolbar`, `.ws-filter-tabs`, `.ws-table-card`, `.ws-table`, `.ws-countdown`, `.ws-status`, `.ws-empty`, `.ws-button`, `.ws-form`, `.ws-overlay`, `.ws-dialog` and `.ws-bottom-nav`. Current `client/src/styles/workspace.css` is only 31 lines and defines the waitlist/event/vendor/accounting addendum; it has no base declarations for those shell, Holds, table, button, dialog, or navigation classes. A repository search found no alternate current stylesheet defining those missing base selectors.
- **Exact fix:** Restore or implement the complete workspace stylesheet using the Section 6 tokens: desktop sidebar/topbar/main grid; 24px desktop and 16px phone page padding; max-1440 content width; 24px header-to-content gap; 16px card padding; 8px card radius; 32/40/48px control heights as appropriate; table row, status, countdown, filter, dialog, empty/error/loading, and focus styles; and light/dark surfaces. Replace non-token workspace literals while doing so and run the design conformance check.
- **Status:** **Open in current source; styling fix and four-cell recapture required.** This is not reported as already fixed by the newer Holds JSX.

### S-04-03 — High — Mobile and desktop navigation/content modes are not implemented in current CSS

- **Severity:** High — responsive layout failure and likely interaction confusion.
- **Viewport/theme:** `390/light`, `390/dark`, `1440/light`, `1440/dark`; source-confirmed, with capture corroboration.
- **Rule:** Requirements 4 staff shell (collapsible sidebar plus phone bottom bar); Section 6.4 responsive layout and touch targets; Section 15.2 capture matrix; Section 15.3(1,3,5,6,10); Section 15.6 320px reflow and manual-device pass.
- **Evidence:** At 390px the supplied captures show the full sidebar content followed by the phone navigation labels (`Today`, `Calendar`, `Enquiries`, `Inbox`, `More`) in the same visible vertical flow. At 1440px the same raw sequence remains at the left with no visible desktop sidebar/main-content separation. Current `StaffShell` always renders both `Sidebar` and `.ws-bottom-nav` (`Workspace.tsx:264–272`), while current CSS has no base rules establishing the desktop/mobile display model or fixed bottom navigation behavior.
- **Exact fix:** Define the desktop shell grid and hide `.ws-bottom-nav` above the documented mobile breakpoint. At phone widths, hide the persistent sidebar until `.is-open`, show the drawer/scrim on demand, keep the bottom bar fixed above the safe area with minimum 44×44 targets, and prevent it or the drawer from covering the focused table/action control. Verify at 360×740, 390×844, 768×1024, 1024×768, 1280×800, 1440×900 and 1920×1080, plus 320px reflow and 200% zoom.
- **Status:** **Open in current source; styling fix and responsive recapture required.** Drawer focus order, escape behavior, and actual touch targets remain unverified because no browser interaction was run.

### S-04-04 — Medium — Hold status in the table lacks the required pattern treatment

- **Severity:** Medium — state communication does not meet the design-system rule even though the word label exists.
- **Viewport/theme:** Intended Holds view at `390/1440` light and dark; source-confirmed, not visually retested.
- **Rule:** Section 6.2: a slot state must be shown by a word, icon and fill pattern, never colour alone; Section 6.5 `StatusPill`/`SlotChip`; Section 15.3(13) calendar/state language.
- **Evidence:** `HoldsView` renders the row status with `StatusPill value={status} kind={status === "active" ? "Hold" : status}`. `StatusPill` renders only a `.ws-status-dot` and text (`Workspace.tsx:188–191`); the Holds row does not render a hatching/patterned hold chip or a dedicated hold icon. The separate calendar/week `.ws-slot-chip` implementation is not used for the Holds table status.
- **Exact fix:** Use a hold-specific status treatment in the row that includes the literal `Hold`, a clock/hold icon, and a visible hatched fill or border pattern in both themes. Keep the countdown as a separate, readable text value and do not rely on the blue hue or dot alone. Ensure the treatment remains legible at 200% zoom and with colour vision differences.
- **Status:** **Open in current source; component/style fix and visual recapture required.** Contrast, pattern visibility, and screen-reader announcement are unverified until rendered and tested.

## Source-backed positives (not passes)

- Current `routeMeta` provides the intended Holds hierarchy: eyebrow `Availability`, title `Holds`, and description `Pencilled dates with a clear expiry and an accountable owner` (`Workspace.tsx:174–179`).
- Current JSX includes Active, Expired and All holds filters with counts; a one-second countdown update; server re-check explanatory copy; role-gated create/extend/release actions; a create dialog; and an empty state (`Workspace.tsx:381–390`).
- Current JSX includes a waitlist panel with loading, error, empty, queued/offered statuses, offer countdown, and accept/decline controls (`Workspace.tsx:366–378`). These are source affordances only, not visual/runtime passes.
- Current hold countdown calculation clamps at zero and emits `Expired` rather than a negative duration (`Workspace.tsx:346–352`). The actual server time, expiry refresh, and expiry-after-downtime behavior were not executed here.
- The source imports the required Fraunces, Manrope, IBM Plex Mono and Indic fonts globally. The captures do not prove that the intended component type scale is applied because the workspace base CSS is missing.

## Unverified — do not treat as passes

- Browser/runtime rendering after the newer Holds source changes; populated active holds with real seeded names, dates, halls, slots and countdowns.
- Loading, populated, empty, error, long-content, permission-limited/accountant-view and create-dialog/conflict states.
- Countdown ticking, last-hour behavior, expiry, release, extension limits, waitlist offer/accept/decline/timeout, and server refresh after expiry.
- Keyboard-only traversal, focus order, focus-visible rings, escape/cancel behavior, table semantics, screen-reader announcements, and accessible countdown wording.
- Hover, active, disabled, loading, confirmation and mutation-error feedback for filter, create, extend and release controls.
- Motion, reduced-motion behavior, countdown ring/drain, route transitions and any 60fps claim.
- Viewports not supplied or measured here: 360×740, 768×1024, 1024×768, 1280×800 and 1920×1080; also 320px reflow, 200% zoom, text-spacing override, low-end Android, slow 4G and offline/PWA behavior.
- Visual overflow/clipping/overlap/target-size measurements beyond the audit's `overflow: false`; no browser layout retest was performed.
- Contrast ratios, colour-vision behavior, pattern contrast, and actual token conformance of rendered controls.
- Database/API persistence, cross-venue/role isolation, hold concurrency, reminders, queue execution and expiry after a server restart.

## Recapture request

After restoring the missing workspace stylesheet and hold-state pattern, recapture `/app/holds` with seeded active holds and waitlist data at `390×844` and `1440×900` in light and dark. Capture full-page output and rerun the route audit, then add focused captures for: empty active list, expired filter, accountant/viewer permission-limited actions, create-hold dialog, conflict error, extend/release confirmation and an offered waitlist response. Do not close S-04 until the body content, responsive shell, focus states, and source-backed interactions are visually verified.
