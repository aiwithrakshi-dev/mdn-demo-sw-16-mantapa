<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# UI review — Today

**Screen ID:** S-01  
**Route:** `/app` (Today)  
**Review type:** Current-work review; not final acceptance  
**Reviewer evidence:** four supplied route captures plus static inspection of current source, `REQUIREMENTS.md` Sections 6, 14 and 15, `SCREEN_INVENTORY.md`, and `ROUTE_AUDIT.json`. No browser, application edit, database operation, keyboard pass, screen-reader pass, motion pass, or runtime retest was performed.

## Scope and evidence boundary

The four supplied images were read at their original resolution; none met the read-special-images geometry screening signals and the text/layout was readable in the whole-image view, so no crops or tiles were needed.

| Evidence | Dimensions | Theme | Capture/file timing | What is verifiable |
|---|---:|---|---|---|
| `today-390-light.png` | 390×1035 | Light | 2026-12-04 14:39:47Z file mtime | Unstyled shell flow, blank main area, light background, mobile navigation rendered in normal flow |
| `today-390-dark.png` | 390×1035 | Dark | supplied capture | Same structural defect in dark theme; dark background |
| `today-1440-light.png` | 1440×1014 | Light | supplied capture | Same unstyled shell constrained to the left, blank desktop workspace |
| `today-1440-dark.png` | 1440×1014 | Dark | supplied capture | Same structural defect in dark theme |
| `ROUTE_AUDIT.json` Today entries | 390/1440, both themes | Light/dark | measured 2026-12-04 14:43:26Z | `heading: []`, `overflow: false`, shell text only, no reported browser errors |

Pixel inspection confirms the page backgrounds match the design tokens: light `#FAF7F2` and dark `#12100E`. This is a narrow colour observation, not evidence that the full colour system, contrast, slot states, or cards pass.

## Source-vs-capture distinction

The screenshot files precede the current page source. `Workspace.tsx` has a 14:42:06Z mtime, after the 14:39:47Z Today capture, and its current lines 275–281 contain a populated `TodayView` with a page header, four KPI cards, Needs attention, Upcoming events, a compact month calendar, and Recent activity. The current route mapping at lines 606–608 sends `/app` to that view. Therefore, the screenshot finding that the Today body is absent is **confirmed for the supplied captures but requires recapture before being called a current runtime defect**.

The current source still has a likely active implementation gap: `client/src/styles/workspace.css` is only 31 lines of connected-control styles and has no definitions for the shell/layout classes used by `Workspace.tsx` (`ws-app`, `ws-sidebar`, `ws-main`, `ws-content`, `ws-topbar`, `ws-page-header`, `ws-kpi-grid`, `ws-card`, `ws-bottom-nav`, and related classes). A repository search found no definitions for these classes in `client/src/index.css` or the other style files. This matches the unstyled captures and must be fixed before recapture.

## Findings

### F-01 — Today workspace body is absent in the supplied captures

- **screenID:** S-01
- **severity:** Critical
- **viewport/theme:** 390×1035 light and dark; 1440×1014 light and dark
- **rule:** Requirements §6.5 (Today is a working screen composed from standard components); §15.3 states, hierarchy, stability and populated/empty/error/loading coverage; §15.7 Critical means a task is blocked or layout is broken.
- **evidence:** All four images show only a left-aligned vertical stream of shell labels/icons and a large empty page area. The 390px captures show no Today heading, description, KPI row, attention list, events, month calendar, activity list, or empty/error/loading message. The 1440px captures show the same shell stream confined to the left edge with the remaining workspace blank. `ROUTE_AUDIT.json` records `heading: []` and shell-only text for all four Today entries.
- **exact fix:** Verify the `/api/v1/bootstrap` loading/data path and render the current `TodayView` after the query settles. Give `.ws-page-loading` and its skeleton rows real token-based dimensions so loading is not visually blank, then render/verify the page header, KPI cards, attention rows, upcoming events, compact calendar, recent activity and their empty/error states. Recapture all four required S-01 variants after the runtime and stylesheet fixes.
- **status:** **Screenshot-era finding; recapture required.** Current `Workspace.tsx` contains the intended Today view after these captures, so do not close this finding from source inspection alone.

### F-02 — Current source has no staff shell/layout CSS for the classes it renders

- **screenID:** S-01
- **severity:** High
- **viewport/theme:** Current source; impact evidenced in 390/1440 light and dark captures
- **rule:** Requirements §6.4 spacing/layout/shape; §6.9 token enforcement; §15.3 overflow, spacing, alignment, sizing, typography and flex/grid health; §15.7 High means an obvious layout defect.
- **evidence:** `Workspace.tsx` renders `ws-app`, `ws-sidebar`, `ws-main`, `ws-content`, `ws-topbar`, `ws-page-header`, `ws-kpi-grid`, `ws-two-column`, `ws-card`, `ws-bottom-nav` and many other `ws-*` classes. `client/src/styles/workspace.css` contains only connected-control styles and a small responsive rule; repository search found no base definitions for the shell/layout classes in the imported CSS. The captures show the exact consequence: default document flow, no grid/sidebar/main split, no cards, no spacing system, and no content hierarchy. The current tokens and font imports exist, but they cannot produce the missing component layout without these selectors.
- **exact fix:** Add the missing workspace base stylesheet using only the Section 6 tokens: desktop sidebar/main grid with `min-width: 0`, top bar, content max-width/padding, page header, cards, KPI grid, two-column layout, lists, buttons and state styles. Add documented responsive breakpoints, focus-visible styling, and safe-area-aware mobile spacing. Do not use arbitrary colour, spacing or font-size literals.
- **status:** **Open current-source issue; not fixed.** Recapture is blocked until the shell stylesheet exists and the route is rendered again.

### F-03 — Desktop and phone navigation are both exposed as unstyled normal-flow content

- **screenID:** S-01
- **severity:** High
- **viewport/theme:** 390 and 1440, light and dark captures
- **rule:** Requirements §4 shell behavior (collapsible desktop sidebar and phone bottom bar); §6.4 phone layout/touch targets; §15.3 overlap, spacing, sizing and responsive behavior.
- **evidence:** In the 390px images the entire sidebar navigation is visible as a long vertical list from the top, followed by the top-bar search/new-enquiry content and then the phone nav labels (`Today`, `Calendar`, `Enquiries`, `Inbox`, `More`) also in ordinary flow near the bottom. In the 1440px images the same unstyled sidebar stream remains at the far left and the phone bottom-nav labels also appear in the page flow instead of being hidden on desktop. This is not a tested interaction state; it is directly visible in the supplied static captures and follows from the missing current CSS in F-02.
- **exact fix:** Desktop: position the sidebar as the persistent column and hide `.ws-bottom-nav`. Phone: hide or off-canvas the sidebar until the menu action opens it, show a fixed bottom bar with at least 44px touch targets and bottom safe-area padding, and keep the top bar/page content clear of it. Ensure “More” opens a real sheet or drawer rather than only dispatching a navigation event with no styled surface.
- **status:** **Confirmed capture defect; current source requires fix and recapture.**

### F-04 — Today hierarchy, typography and component treatment are not visible in the captures

- **screenID:** S-01
- **severity:** Medium
- **viewport/theme:** 390 and 1440, light and dark captures
- **rule:** Requirements §6.3 type scale and font families; §6.4 spacing; §6.5 component states; §15.3 typography/alignment and §15.4 component audit.
- **evidence:** The visible labels are presented as a small, unstyled vertical text stream; there is no Fraunces Today page title/description, no Manrope body hierarchy, no KPI figure treatment, no card padding/borders, no section headings, and no visual distinction between primary action and navigation. The source imports the required fonts and defines tokens, but the missing `ws-*` styles mean the Today components cannot visibly apply the intended scale. Because the page body is absent in the captures, exact populated-card typography and line lengths cannot be scored.
- **exact fix:** Apply the token scale to the Today shell and content: `h1` 30/36 Fraunces 600, `h2` 20/28 Manrope 700, body 15/24, body-sm 13/20, label 12/16, tabular figure-xl for KPI totals, and the required 16px card padding/24px page padding/32px section rhythm. Add balanced headings, baseline-aligned icon/text rows, consistent 8px icon-label gaps, and visible card/state treatments.
- **status:** **Confirmed in captures; stylesheet fix and four-variant recapture required.**

### F-05 — Phone “More” does not implement the required credit-bearing More sheet in current source

- **screenID:** S-01
- **severity:** Medium
- **viewport/theme:** Current source; phone behavior unverified at runtime
- **rule:** Requirements §14.3 app shell requires the credit at the sidebar foot and in the phone “More” sheet; §14.4 requires readable, keyboard-focusable credit; §15.3 credits/contact and §15.6 keyboard/manual passes.
- **evidence:** `StaffShell` defines the mobile item `More` as `path: "#more"`; its click handler only dispatches `mantapa:open-nav`. The `Sidebar` contains `Credit`, but there is no separate phone More sheet/drawer component or More content in `StaffShell`. The supplied 390px screenshot happens to show the sidebar credit because the sidebar is incorrectly in normal flow; that does not prove the required phone More state.
- **exact fix:** Implement a styled, dismissible mobile More sheet/drawer with the required credit line, About/help entry and account actions; preserve accessible labeling, focus management and Escape/backdrop dismissal. Keep the exact wording sourced from `shared/credits.ts`. Capture the More state in both themes after implementation.
- **status:** **Open current-source gap; interaction and accessibility still require testing.**

## Verified scorecard

Scores below are only for categories directly evidenced by the four static captures; `null` means the category was not verified and is not a pass.

| Category | Verified score / 10 | Evidence boundary |
|---|---:|---|
| Layout and spacing | 1 | Shell is unstyled normal flow; Today body absent |
| Alignment | 1 | Content is pinned to the left edge; no shared grid/card edges |
| Hierarchy | 1 | No Today heading, KPI hierarchy or sections visible |
| Typography | 1 | Visible shell is not presented in the intended component/type hierarchy |
| Colour | 6 | Light/dark backgrounds match `--bg`; full token palette and contrast not tested |
| Components and states | 1 | Required Today cards/states are absent from captures |
| Responsiveness | 1 | 390 and 1440 both show the same broken flow; required intermediate/worst cases untested |
| Accessibility | null | No keyboard, focus, screen-reader, zoom, reflow or contrast audit performed |
| Motion | null | No runtime motion or reduced-motion test performed |
| Copy | 2 | Navigation/credit copy is readable, but Today copy and state messaging are absent |

**Lowest verified score:** 1/10. These are development findings, not a final acceptance score.

## Explicitly unverified / do not treat as passes

- Current runtime after the newer `Workspace.tsx` Today implementation; four affected screenshots need recapture.
- Loading, populated, empty, error, slow-network, offline and long-content Today states.
- Role variants (owner, manager, front desk, accountant) and permission-limited controls.
- Keyboard-only navigation, focus order/rings, focus trapping, Escape/backdrop behavior, screen-reader announcements, 200% zoom, 320px reflow and text-spacing override.
- Motion, reduced-motion behavior, GSAP cleanup and performance.
- Required 360×740, 768×1024, 1024×768, 1280×800 and 1920×1080 captures; 390/1440 are the only supplied widths.
- Touch-target measurements, browser/OS rendering, 4× CPU, slow 4G and real API/data timing.
- Full contrast audit for all text, icons, cards, status treatments and focus rings.
- Calendar semantics and announcement of hall/date/slot/state/countdown, because the Today calendar is not visible in the supplied captures.

## Recapture request

After F-02/F-03 are fixed and the current `TodayView` is confirmed to render after data loading, recapture exactly these four files: `today-390-light.png`, `today-390-dark.png`, `today-1440-light.png`, and `today-1440-dark.png`. Re-run the route audit and compare the visible page heading, KPI row, both content columns, compact calendar, activity section, sidebar/bottom-nav behavior and credit placement. Do not mark S-01 accepted from the existing captures or from static source inspection alone.
