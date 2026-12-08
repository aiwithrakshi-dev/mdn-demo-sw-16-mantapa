<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->
# S-02 — Calendar screen review

**Audit date:** 2026-12-04  
**Reviewer:** Manus read-only UI review  
**Project:** `/home/ubuntu/mantapa`  
**Screen ID:** `S-02`  
**Route:** `/app/calendar` (current source also handles `/app/calendar/:date`)  
**Scope:** Exactly one screen: the staff calendar. Month, week and year code paths were inspected statically; the supplied route captures were inspected visually.  
**Method:** Read `docs/REQUIREMENTS.md` Sections 6, 14 and 15; inspected `docs/ROUTE_AUDIT.json`; inspected all four supplied PNGs at original resolution using the special-image workflow; inspected current `Calendar.tsx`, `Workspace.tsx`, `calendar-a11y.css`, `workspace.css`, and tokens. No browser, application edit, database operation, runtime retest, keyboard test, screen-reader test, or motion test was performed. This is current-work review, not final acceptance.

## Compact structured summary

```yaml
screenID: S-02
screen: calendar
route: /app/calendar
captureMatrixReviewed: [390-light, 390-dark, 1440-light, 1440-dark]
captureDimensions: [390x1035, 1440x1014]
sourceChangedAfterCapture: true
currentRenderRetested: false
findings: 9
criticalHighMedium: 9
lowestVerifiedScore: 0
finalAcceptance: false
currentSourceStatus: "Current source has a calendar route and month/week/year render paths, but the imported base workspace/calendar selectors are not defined in the current client styles; source-only gaps remain."
recaptureRequest: "Recapture /app/calendar at the required viewport matrix in both themes after restoring token-backed styles and fixing the source findings; include populated, empty, loading, error, permission-limited, long-content and day-panel states."
```

## Evidence boundary and screenshot disposition

The four PNGs were readable in their original views. Their original dimensions are `390 × 1035` for `calendar-390-light.png` and `calendar-390-dark.png`, and `1440 × 1014` for `calendar-1440-light.png` and `calendar-1440-dark.png`. None matched the special-image geometry screening signals, and the relevant content was not unreadable, so no crop or tile preprocessing was needed.

All four supplied captures show the staff shell/navigation text and theme background, but no calendar page heading, month/week/year control, hall filter, month switcher, legend, grid, slot state, muhurtham marker, day-panel affordance, loading state, empty state, or error state. On the phone captures the bottom navigation is visible; on the desktop captures the shell text occupies only the left portion and the rest of the canvas is blank. `ROUTE_AUDIT.json` records the same result for the four calendar entries: `heading: []`, generic shell text only, `overflow: false`, `credit: true`, and no measured violations.

These are confirmed **capture-era findings**, not proof that the current route still renders blank. The supplied images were written around 14:40 UTC, while current `Workspace.tsx` was written around 14:42 UTC and current `Calendar.tsx`/`calendar-a11y.css` around 14:45 UTC. Current source now dispatches `/app/calendar` to `CalendarView` (`client/src/pages/Workspace.tsx:606-610`) and contains month, week and year render paths (`Workspace.tsx:293-315`). The current render was not retested, so the old PNGs must remain historical evidence and the affected route must be recaptured after fixes.

## Evidence-backed scores

Only categories directly supported by the supplied captures receive numeric scores. These are evidence scores for the captured artifact, not acceptance scores and not claims about untested interaction states.

| Category from Requirements 15.5 | Verified score / 10 | Evidence basis |
|---|---:|---|
| Layout and spacing | **0/10** | No calendar content is present in any supplied capture; there is no calendar layout to inspect. |
| Alignment | `null` | No calendar elements are visible, so grid/header/control alignment cannot be judged. |
| Hierarchy | **0/10** | No calendar title, view controls, hall context, legend, calendar grid or primary action is visible. |
| Typography | `null` | Shell text is visible, but calendar-specific typography cannot be assessed. |
| Colour | `null` | Light/dark background themes are visible, but calendar surfaces, status fills and patterns are absent. |
| Components and states | **0/10** | No CalendarMonth/Week/Year surface, SlotChip, muhurtham marker, loading, empty or error state is visible. |
| Responsiveness | `null` | Two widths show the same missing-content outcome, but current reflow, overflow, touch targets and required widths were not tested. |
| Accessibility | `null` | No keyboard, focus, screen-reader, axe, zoom, text-spacing or contrast pass was performed. |
| Motion | `null` | No runtime motion or reduced-motion behavior was tested. |
| Copy | `null` | No calendar-specific copy is visible in the captures. |

`lowestVerifiedScore: 0` is the minimum of the evidence-supported categories above; it is not an invented 9/10-style score.

## Confirmed findings

### S-02-001 — Critical — calendar content is absent from every supplied capture

- **screenID:** `S-02`
- **severity:** Critical (the captured route cannot be used or reviewed)
- **viewport/theme:** `390 light`, `390 dark`, `1440 light`, `1440 dark`
- **rule:** Requirements §15.2 capture matrix; §15.3 layout, hierarchy and state checks; §6.5 CalendarMonth/CalendarWeek/CalendarYear/SlotChip; §4 and §12 staff calendar requirements.
- **evidence:** Every supplied PNG contains only the staff shell/navigation and theme background. There is no calendar heading, view switcher, hall filter, month navigation, legend, grid, slot chip, muhurtham marker, day action, loading, empty or error state. The matching `ROUTE_AUDIT.json` records an empty heading and shell-only text for all four calendar variants.
- **exact fix:** Restore the current route/runtime presentation, render the current source, and recapture `/app/calendar` at the required Section 15.2 matrix: `360×740`, `390×844`, `768×1024`, `1024×768`, `1280×800`, `1440×900`, and `1920×1080`, in light and dark. Keep the supplied four files as before evidence; do not overwrite them without an explicit before/after relationship. Include month, week and year views and the day panel in the affected evidence set.
- **status:** **Affected recapture requested; historical capture finding.** Current JSX route code exists, but current rendering has not been retested.

### S-02-002 — Critical — current calendar/workspace selectors have no base visual rules

- **screenID:** `S-02`
- **severity:** Critical (current source can break the layout and visual system)
- **viewport/theme:** Current source, all viewports/themes; static source finding, not browser-retested
- **rule:** Requirements §6.4 spacing/layout/shape; §6.5 standard calendar components and states; §6.9 token enforcement; §15.3 items 1–7 (overflow, clipping, spacing, alignment, sizing and typography).
- **evidence:** `StaffShell` and `CalendarView` emit classes including `.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-content`, `.ws-topbar`, `.ws-calendar-toolbar`, `.ws-calendar-workspace`, `.ws-week-grid`, `.ws-year-grid` and `.ws-slot-chip` (`client/src/pages/Workspace.tsx:264-272`, `:293-315`). `Calendar.tsx` emits `.mantapa-calendar`, `.calendar-month-head`, `.calendar-weekdays`, `.calendar-grid`, `.calendar-cell`, `.calendar-chip`, `.calendar-footer` and `.calendar-selected-note` (`client/src/components/Calendar.tsx:95-118`). The imported `client/src/styles/workspace.css` is only 31 lines of waitlist/event/vendor additions and contains no definitions for these base shell/calendar selectors; `calendar-a11y.css` contains only chip sizing, focus outline and a mobile minimum height. A repository search found no alternate client stylesheet definitions for the missing calendar/workspace selectors.
- **exact fix:** Restore or implement the complete token-backed workspace/calendar stylesheet. Define the shell grid and sidebar/bottom-nav breakpoints; page header, toolbar, card and calendar full-width layout; month grid and stacked chips; week hall-by-day rows; year occupancy heat; surface/line/ink/status tokens; light/dark states; 44×44 phone targets; desktop control sizes; overflow/truncation; and explicit state patterns (Free outline, Hold hatching plus countdown, Booked solid, Blocked cross-hatch). Keep spacing, radii, shadows, typography and focus styling on Section 6 tokens only. Then recapture before judging the visual result.
- **status:** **Open in current source; static finding, not browser-retested.** The old PNGs should not be treated as proof of the current implementation after the source change, but the missing selector definitions are current source evidence.

### S-02-003 — High — slot-level state, hall, date and countdown are not exposed to assistive technology

- **screenID:** `S-02`
- **severity:** High (calendar state cannot be reliably announced)
- **viewport/theme:** Current source, all viewports/themes; static source finding, not screen-reader-retested
- **rule:** Requirements §6.2 state must not rely on colour alone; §6.5 SlotChip; §15.3 item 13; §15.6 screen-reader pass requiring each slot’s state, hall, date and countdown.
- **evidence:** `Calendar.tsx:88-94` renders each slot as a plain `<span>` with visible text and a `title`, and adds only a clock icon for a hold. The containing day `<button>` at `:110` has one aggregate `aria-label` such as “full date, N occupied” or “free”; it does not enumerate each hall/slot state, the slot name, or an expiry countdown. The hold’s `title` contains only hall, slot and state, not the date or countdown. The week view uses non-interactive `<div>` cells (`Workspace.tsx:304`) and similarly renders a state chip without an accessible per-cell name.
- **exact fix:** Give each slot a semantic, keyboard-reachable or explicitly labelled state surface. Expose a complete accessible name containing date, hall, slot, state and, for holds, a non-negative countdown; keep the final value in the DOM. Use a visible text fallback, not only an icon or colour/pattern. Mark the current day with `aria-current="date"`, expose muhurtham as text/accessible description, and give week/year cells equivalent state semantics. Run the required screen-reader and keyboard passes after implementation.
- **status:** **Open in current source; static accessibility gap, not interactively retested.**

### S-02-004 — High — the current month calendar promises a hold countdown but renders none

- **screenID:** `S-02`
- **severity:** High (core hold decision data is missing)
- **viewport/theme:** Current source, all viewports/themes; static source finding, not runtime-retested
- **rule:** Requirements §3.1 hold definition; §6.2 held slots always include a countdown; §6.6 countdown signature moment; §9.2 hold expiry; §15.3 item 13.
- **evidence:** `Calendar.tsx:93` renders `Hold · hall · slot` and a `Clock3` icon when `state === "hold"`, but never reads `expiresAt`/`expires_at`, never computes remaining time, and never renders a countdown string. The legend at `:115` says “Hold with countdown,” which does not match the chip content. `CalendarView` supplies occupancy records but no clock/current-time value to the component (`Workspace.tsx:293-299`).
- **exact fix:** Pass or derive the hold expiry from the server-backed occupancy/hold record, update the displayed countdown on a bounded timer, clamp expired values to `Expired`/remove the active hold according to server truth, and include the same text in the accessible name. Add the last-hour pulse only through the motion tokens and disable it under reduced motion. Verify that countdown values never go negative and that stale/expired holds do not visually block a slot.
- **status:** **Open in current source; static gap, not runtime-retested.**

### S-02-005 — High — missing hall/slot data is presented as “Free” instead of an explicit unavailable state

- **screenID:** `S-02`
- **severity:** High (can create a false availability impression)
- **viewport/theme:** Current source, all viewports/themes; static source finding
- **rule:** Requirements §6.5 loading/empty/error states; §9.1 availability must come from the aggregated server calendar; §15.3 item 12 and item 13.
- **evidence:** When `halls.length` or `slots.length` is zero, `Calendar.tsx:112` falls through to `<span className="calendar-free-label">Free · no returned occupancy</span>` for each date. The only additional indication is a visually hidden message at `:117`: “Hall data is not available yet.” In the absence of hall/slot configuration, “Free” is not a verified availability state. The global workspace wrapper handles initial bootstrap loading/error (`Workspace.tsx:639`), but the calendar has no explicit no-configuration/empty/error surface of its own.
- **exact fix:** Render a clear calendar empty/unavailable state when hall or slot configuration is missing, such as “Calendar unavailable until hall and slot configuration is returned,” with a retry or Settings action where the role permits. Do not label dates Free unless the server returned the relevant halls/slots and occupancy data. Distinguish loading, no configured halls/slots, no occupancy returned, API error and a legitimately all-free date.
- **status:** **Open in current source; static state/copy gap, not runtime-retested.**

### S-02-006 — High — week view uses the first seven days of the month rather than the selected/current week

- **screenID:** `S-02`
- **severity:** High (shows the wrong date range)
- **viewport/theme:** Current week view, all viewports/themes; static source finding
- **rule:** Requirements §4 `/app/calendar` week view; §6.4 “week: halls by days”; §15.3 correctness and hierarchy.
- **evidence:** `WeekCalendar` receives `month: Date`, then constructs `days` as `new Date(month.getFullYear(), month.getMonth(), index + 1)` for `index = 0..6` (`client/src/pages/Workspace.tsx:302`). The month switcher changes only the month (`:298-299`); there is no selected day/week state, week start calculation, or week navigation. Consequently, selecting a month displays days 1–7 rather than the week containing the current/selected date, and the date headers do not offer a way to move through all weeks.
- **exact fix:** Store a selected anchor date and derive the locale-correct week start/end with Monday-first semantics required by the calendar grid. Add previous/next week controls or an explicit week picker, render the seven correct dates, preserve the hall/slot row labels, and make each day/cell open its day panel. Recapture week view with a populated month and a month boundary case.
- **status:** **Open in current source; static correctness gap, not runtime-retested.**

### S-02-007 — High — view switcher does not expose tab semantics or complete keyboard state

- **screenID:** `S-02`
- **severity:** High (keyboard and assistive technology cannot reliably understand the three views)
- **viewport/theme:** Current source, all viewports/themes; static source finding, not keyboard-retested
- **rule:** Requirements §6.5 interactive focus-visible states; §15.3 item 8; §15.6 keyboard-only pass; WCAG 2.1.1 Keyboard and 4.1.2 Name, Role, Value as applicable.
- **evidence:** `CalendarView` wraps three plain buttons in `<div role="tablist">` (`Workspace.tsx:298`) but the buttons have no `role="tab"`, `aria-selected`, `aria-controls`, or tab panel relationship. There is no arrow-key tablist behavior, and the selected state is communicated only by the visual `active` class. This is source evidence; no browser or accessibility-tree inspection was performed.
- **exact fix:** Implement a real tabs pattern or use a semantically appropriate segmented control. For tabs, add `role="tab"`, stable IDs, `aria-selected`, `aria-controls`, a tabpanel with `aria-labelledby`, and correct roving tabindex/arrow-key behavior; ensure the active view is also announced in visible text. Keep visible focus rings and 44×44 phone targets.
- **status:** **Open in current source; static accessibility gap, not interactively retested.**

### S-02-008 — Medium — month-turn and hold motion requirements are not wired into the current calendar source

- **screenID:** `S-02`
- **severity:** Medium (design-system/motion gap; runtime motion remains untested)
- **viewport/theme:** Current source, all viewports/themes; static source finding
- **rule:** Requirements §6.6 month-turn and countdown signature moments; motion token/easing rules; reduced-motion rule in §6.6; §15.5 motion score and §15.6 reduced-motion pass.
- **evidence:** The month switch buttons directly call `setMonth(new Date(...))` (`Workspace.tsx:298-299`), and the current `Calendar.tsx` has no GSAP/useGSAP/motion primitive or reduced-motion branch. The source has no visible month slide/grid-line transition, hold-ring drain, or last-hour pulse implementation in this screen. This does not claim a runtime regression; motion was not executed.
- **exact fix:** Add the project motion primitives around month changes and hold countdowns, using the defined `xs`/`sm`/`md`/`lg` tokens, animating only transform/opacity/SVG strokes, keeping final values in the DOM, and making `gsap.matchMedia()`/reduced-motion produce an immediate state. Kill route-scoped animation contexts on unmount and verify normal/reduced motion on month, week and hold states.
- **status:** **Open in current source; source-only motion gap. Runtime motion and reduced-motion behavior remain unverified.**

### S-02-009 — Medium — imported workspace stylesheet is missing the mandatory Section 14 source header

- **screenID:** `S-02`
- **severity:** Medium (credit/guard compliance)
- **viewport/theme:** Current source, all calendar viewports/themes
- **rule:** Requirements §14.2: every hand-written `.css` file begins with the preserved `mydesignnexus` credit header; §14.4 and §15.3 item 14.
- **evidence:** `client/src/pages/Workspace.tsx:50` imports `../styles/workspace.css`, and `client/src/components/Calendar.tsx:4` imports the same file. The current `workspace.css` begins with a blank line and `/* Connected staff controls · event records, waitlist, vendor ledger and accounting */` rather than the required first-line `/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */` plus `mydesignnexus` header. This is distinct from the visible shell `<Credit />` at `Workspace.tsx:243`, which is present in current source and visible in the supplied captures.
- **exact fix:** Put the standard Section 14 header at the top of `workspace.css`, run the credit guard, and verify the built CSS banner and visible app-shell credit after the calendar styles are restored. Do not add the WhatsApp contact to the staff calendar unless the route’s Section 14 placement requires it; the app shell requirement is the credit at the sidebar and phone More sheet.
- **status:** **Open in current source; static compliance finding, not browser-retested.**

## Source-vs-capture reconciliation

- **Capture-era facts:** all four PNGs are shell-only/blank in the calendar content area, at 390 and 1440, light and dark. They do not evidence the quality of the current month/week/year source.
- **Current-source changes:** `WorkspaceContent` now dispatches `/app/calendar` to `CalendarView`; `CalendarView` now includes month/week/year controls, hall filtering, month navigation, legend, and a “Pencil a hold” action; `Calendar.tsx` now renders a month grid, state labels, muhurtham marker, selected-day note and day-panel navigation. These are not visually verified because no current render was retested.
- **Current-source risks:** the base calendar/workspace selectors are absent from the imported stylesheet; hold countdown text is absent; slot-level accessibility is incomplete; week range logic is wrong; missing configuration is labelled “Free”; the view switcher lacks tab semantics; and the calendar motion path is direct state change only. These are not stale-capture findings and should be addressed before recapture.
- **Automated-audit boundary:** `ROUTE_AUDIT.json` confirms only the measured 390/1440 route visit, generic shell text, no reported overflow/errors, and credit presence. It does not validate calendar content, visual hierarchy, state correctness, accessibility, motion, or the required unmeasured viewports.

## Unverified / not claimed as passes

- Current post-source-change rendering at any viewport/theme, including whether the missing styles make the route blank, unstyled, clipped or overflowing in the running app.
- Required `360×740`, `390×844`, `768×1024`, `1024×768`, `1280×800`, `1440×900` and `1920×1080` captures; 320px reflow and 200% zoom.
- Populated data, all-free data, all-held muhurtham day, blocked slots, overlapping buffered slots, long hall/slot names, Kannada/Hindi text, counts over 99, and 8-hall/4-slot worst-case week view.
- Loading skeleton, API error/retry, no halls/slots, no occupancy, permission-limited role, offline calendar, slow 4G and low-end Android behavior.
- Month, week and year interactions; hall filter; previous/next controls; day selection; hold action; conflict/error feedback; day panel; hold expiry; waitlist; and live/SSE updates.
- Keyboard-only focus order, tab semantics, focus return, screen-reader announcements, axe/contrast results, touch-target measurements, text-spacing override and screen-reader state descriptions.
- Normal motion, reduced motion, hold countdown updates, last-hour pulse and month transition timing.
- Backend/database occupancy correctness, no-double-booking concurrency, cross-venue isolation and server-side expiry. This is not a feature-execution audit.

## Recapture request

After the current source findings are addressed, recapture `/app/calendar` as full-page evidence at minimum `390×844` and `1440×900` in light and dark, then repeat the complete Section 15.2 viewport matrix. Capture each view separately: month, week and year; include a populated calendar, an all-free/empty configuration, loading, API error, permission-limited role, a muhurtham day with held slots and countdowns, a blocked state, long hall/slot labels, and the `/app/calendar/:date` day panel. Keep the four supplied shell-only images as historical before evidence and annotate the before/after relationship. Do not call the calendar accepted until visual, keyboard, screen-reader, reduced-motion, offline and state coverage passes are actually run.
