<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->

# UI review — S-15 Design system

**Review type:** Current-work review; not final acceptance  
**Route:** `/app/design-system`  
**Screen ID:** `S-15`  
**Evidence reviewed:** four supplied captures plus current source (no browser retest, no application edits, no database operations)  
**Capture set:** `390/light`, `390/dark`, `1440/light`, `1440/dark`  
**Capture files:** [390 light](/home/ubuntu/mantapa/docs/screenshots/routes/design-system-390-light.png), [390 dark](/home/ubuntu/mantapa/docs/screenshots/routes/design-system-390-dark.png), [1440 light](/home/ubuntu/mantapa/docs/screenshots/routes/design-system-1440-light.png), [1440 dark](/home/ubuntu/mantapa/docs/screenshots/routes/design-system-1440-dark.png)  
**Requirements:** Sections 6, 14 and 15 of [REQUIREMENTS.md](/home/ubuntu/mantapa/docs/REQUIREMENTS.md)  
**Machine evidence:** S-15 entries in [ROUTE_AUDIT.json](/home/ubuntu/mantapa/docs/ROUTE_AUDIT.json) report `overflow: false`, but provide no heading and only shell text; this is not evidence that the screen content or states pass.

## Executive finding

All four supplied captures show the staff shell as an unstyled, top-left, vertically flowing list and a blank remainder of the viewport. The expected page header and living style-guide content—slot states, status language and token swatches—are not visible at either width or in either theme. The current source check indicates this is still actionable rather than only a historical capture defect: `Workspace.tsx` mounts the route and calls the expected classes, but the currently imported `client/src/styles/workspace.css` contains only unrelated waitlist/vendor/accounting rules and no shell, page, card, grid or design-system selectors.

The captures were kept whole. Their native dimensions are ordinary (`390×1035` and `1440×1014`) and the visible text is readable; no crop or tile was needed under the read-special-images decision rule. The blank canvas is a visual finding, not an inference from reduced-image scaling.

## Verified scorecard

Scores are only given where the supplied screenshots and source provide direct evidence. They are not acceptance scores and are not rounded up to the requested 9/10 target.

| Category | Verified score (/10) | Evidence basis |
|---|---:|---|
| Layout and spacing | 0 | The route content is absent; the shell falls into default document flow at the top-left in all four captures. |
| Alignment | 0 | No page header, content grid or cards are present to align; nav icon/text pairs are visibly separated into default-flow rows. |
| Hierarchy | 0 | There is no visible design-system title, section hierarchy or token/component content. |
| Typography | 1 | Some shell text is legible, but the visible page uses unstyled/default-flow treatment rather than the Section 6 type scale and hierarchy. |
| Colour | 2 | Light and dark canvas backgrounds visually correspond to `--bg` (`#FAF7F2` / `#12100E`), but component surfaces, state colours, patterns and contrast ratios are not rendered. |
| Components and states | 0 | None of the required style-guide cards or component/state specimens are visible; source also omits most required specimens. |
| Responsiveness | 1 | Both 390px and 1440px captures show the same broken top-left flow and absent content; no valid phone/desktop layout can be credited. |
| Accessibility | `null` | Keyboard, focus-visible, screen-reader naming, contrast tooling and touch-target checks were not tested. |
| Motion | `null` | No motion specimen or replay was visible; reduced-motion and route-change behavior were not tested. |
| Copy | 1 | Navigation labels and the shell credit are visible, but the design-system page copy and required specimen labels are absent from the capture. |

**Lowest verified score:** `0/10`  
**Verified average:** not reported; an average would obscure the zero-score blocking categories.

## Confirmed findings

### S-15-01 — High — Design-system content is absent in every supplied capture

- **Viewport/theme:** `390/light`, `390/dark`, `1440/light`, `1440/dark`
- **Rule:** Section 6.9(3) living style guide; Section 15.3 layout/alignment/typography/state checks.
- **Evidence:** Each capture shows `Mantapa`, workspace/navigation labels, the shell credit and phone navigation text at the far left, while the remainder is only the theme background. The expected `Design system` heading, description, `Slot states`, `Status language`, and `Tokens` content are not visible. The S-15 machine-audit text likewise contains shell text but no heading or page content.
- **Current-source check:** `client/src/pages/Workspace.tsx:597-599` does define `DesignSystemView`, and `:624` routes `/app/design-system` to it. However `Workspace.tsx:50` imports `../styles/workspace.css`, whose current lines 1–31 contain no `.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-content`, `.ws-page-header`, `.ws-card`, `.ws-two-column`, `.ws-design-slots`, `.ws-design-statuses`, or `.ws-token-list` rules. This confirms a current styling/mount presentation defect; it is not reported as an already-fixed screenshot-only issue.
- **Exact fix:** Restore the staff-shell and design-system layout rules in a token-backed stylesheet: sidebar/top bar/main content, page header, cards, two-column grid, spacing, surfaces, borders, text hierarchy, and the mobile bottom navigation. Ensure the route renders inside the styled shell at 390px and 1440px in both themes, then capture again.
- **Status:** **Open; recapture required after fix.**

### S-15-02 — High — Living style guide implementation is materially incomplete

- **Viewport/theme:** Applies to all four captured viewport/theme combinations; confirmed from current source.
- **Rule:** Section 6.9(3), Section 6.5 and Section 15.4 component/state audit.
- **Evidence:** Current `DesignSystemView` renders only two cards: four plain slot labels (`Free`, `Hold · countdown`, `Booked`, `Blocked`), three status pills (`Verified`, `Awaiting approval`, `Overdue`), and five token swatches. Section 6.9 requires tokens with contrast ratios, every component in every state, slot states with and without a muhurtham marker, each enquiry stage, each document type, motion replay, the 3D scene, film layouts and the Credit component. None of those additional required specimens are represented in the current route source.
- **Exact fix:** Expand S-15 into a complete living style-guide inventory: token values and measured contrast ratios in both themes; standard controls and states (hover, active, focus-visible, disabled, loading); all four slot states with/without muhurtham marker and a real hold countdown ring; all enquiry stages; every GST document type; loading/empty/error/permission-limited/long-content samples; motion replay with reduced-motion behavior; the permitted 3D and film-layout specimens; and explicit links/labels for each specimen.
- **Status:** **Open; current-source deficiency. Recapture all four supplied matrix cells after implementation.**

### S-15-03 — Medium — Required Credit and WhatsApp specimens are missing from S-15

- **Viewport/theme:** `390/light`, `390/dark`, `1440/light`, `1440/dark` (source-confirmed; not visually testable in the blank captures).
- **Rule:** Section 6.9(3), Section 14.4, and Section 15.3(14).
- **Evidence:** `Workspace.tsx:48` imports only `Credit`; `DesignSystemView` at lines 597–599 does not render `Credit` or `WhatsAppButton`. The `Credit` currently visible in the captures is from the sidebar (`Sidebar` at line 243), not a style-guide specimen. Section 14.4 explicitly requires both components to appear in the living style guide in both themes.
- **Exact fix:** Add a dedicated Credit specimen using the canonical `shared/credits.ts` wording and link behavior, plus a WhatsApp button specimen with its accessible name, keyboard focus, 4.5:1 text contrast and both normal/floating-safe examples where applicable. Show them in light and dark theme sections without hiding or covering the text.
- **Status:** **Open; current-source deficiency. Recapture required after fix.**

### S-15-04 — Medium — Responsive and token-conformance behavior cannot be credited from the current implementation

- **Viewport/theme:** `390/light`, `390/dark`, `1440/light`, `1440/dark`
- **Rule:** Section 6.4 spacing/layout/shape, Section 6.2 colour-token rules, Section 15.3(4–11), and Section 15.2 responsive matrix.
- **Evidence:** The 390px and 1440px captures both show default-flow shell content at x=0 and no 12-column desktop grid, 16px phone page padding, 24px page padding, card padding, 44px phone targets, or styled phone bottom bar. The current stylesheet has no selectors for the classes used by the shell and design-system view. The stylesheet also contains non-token literals in `.ws-cancel-form` (`#edc7bd`, `#fff8f5`) at lines 21–21, so the imported workspace stylesheet is not currently a clean Section 6 token-only implementation.
- **Exact fix:** Implement the documented responsive rules with spacing tokens only: 12-column/max-1440 desktop content, 16px phone page padding, 24px page padding on larger screens, 32px section gaps, 16px card padding, 44×44 phone touch targets, and an accessible mobile navigation layout. Replace workspace colour literals with named tokens (add tokens first if a state needs a new semantic colour), then run the design conformance check and recapture at the supplied 390/1440 light/dark matrix.
- **Status:** **Open; current-source/style conformance issue. Recapture required after fix.**

## Unverified — do not treat as passes

- Keyboard traversal, focus-visible ring visibility, focus order, escape behavior and screen-reader semantics.
- Hover, active, disabled, loading, tooltip, dialog, sheet, toast and account-menu states.
- Loading, empty, error, permission-limited, offline, slow-network, long-content and 2,000-row/worst-case states.
- Reduced-motion behavior, GSAP timing, motion cleanup on route change, motion replay and 60fps performance.
- Exact contrast ratios for all text/graphics and axe/WCAG results; only the background colour-token appearance is visually supported.
- 360×740, 768×1024, 1024×768, 1280×800 and 1920×1080 required captures; 320px/200% reflow; Indic long strings; large counts and amounts.
- Touch-target measurements, overflow/clip/overlap measurements, CLS and long-task timing.
- Any interactive behavior or database-backed data rendering; this review did not retest the application.

## Recapture request / exit criteria

After S-15-01 through S-15-04 are fixed, recapture the full page at the supplied 390px and 1440px light/dark matrix. The new captures must visibly contain the page header, styled shell, all required style-guide sections and the Credit/WhatsApp specimens; then run the Section 15 layout/contrast/state checks and add the remaining mandatory viewport/state captures before considering S-15 ready for another review. This report is not final acceptance.

## Compact structured fields

```yaml
id: S-15
route: /app/design-system
reviewType: current-work-review
criticalHighMedium: 4
lowestVerifiedScore: 0
summary: >-
  All four supplied captures show an unstyled staff shell and a blank design-system canvas.
  Current source confirms missing workspace/design-system CSS and an incomplete living style guide;
  restore the layout, implement the required specimen inventory, then recapture the matrix.
verifiedScores:
  layoutSpacing: 0
  alignment: 0
  hierarchy: 0
  typography: 1
  colour: 2
  componentsStates: 0
  responsiveness: 1
  accessibility: null
  motion: null
  copy: 1
unverified:
  - keyboard/focus/screen-reader behavior
  - hover/active/disabled/loading/dialog/sheet/toast states
  - loading/empty/error/permission/offline/long-content states
  - motion/reduced-motion/performance
  - exact contrast and axe/WCAG measurements
  - untested viewports, reflow, long Indic strings and worst-case data
  - touch-target/overflow/CLS/long-task measurements
reportPath: /home/ubuntu/mantapa/docs/ui-review/design-system.md
```
