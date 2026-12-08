/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

# Family portal UI review

## Review metadata

- **Screen ID:** S-16
- **Route:** `/p/demo-family`
- **Review type:** Current-work review, not final acceptance
- **Captured evidence reviewed:** `family-390-light.png`, `family-390-dark.png`, `family-1440-light.png`, `family-1440-dark.png`
- **Capture matrix represented:** 390 × 1016 full page and 1440 × 900 viewport; light and dark themes
- **Capture date in supplied audit:** 2026-12-04; captures precede subsequent source changes, so source was checked before classifying findings as current
- **Machine audit reference:** `docs/ROUTE_AUDIT.json`, family entries at lines 725–780; it reports `overflow: false`, `errors: []`, and `violations: []` for the four supplied captures. This does not establish visual conformance, keyboard access, motion, or untested states.
- **Readability method:** Original images were inspected with file tools at native resolution. Their dimensions are 390 × 1016 and 1440 × 900; the relevant text and relationships were readable, so no crop or tile was needed.

## Executive summary

The supplied family captures show a largely unstyled document flow rather than the required mobile-first family portal. At both widths and in both themes, the page has no visible portal header/footer structure, cards, spacing rhythm, grid, section separation, typography hierarchy, form/control treatment, or Toran motif. Labels and values run together (`Quote v1Accepted`, `Total including taxes₹1,475Valid until…`, `250 guestsHall to be confirmed`), making the quote, payment record, documents, progress, partners, and help content difficult to scan. The 1440 capture leaves almost the entire right side unused, while the 390 capture is a long edge-to-edge text column.

This is confirmed as a current source issue, not only a stale screenshot issue: `client/src/pages/Portals.tsx:45–58` and `:68–100` emit `portal-*` classes, but the file imports only `../styles/workspace.css` at line 24. The current `client/src/styles/workspace.css` contains no `portal-*` rules (only 31 lines of unrelated waitlist/event-record styles), and `client/src/index.css` also contains no portal rules. The global stylesheet supplies base colors and focus outlines, but not the portal layout/components required by Section 6. The supplied captures therefore remain representative of the current source behavior. No application code, database, or interactive flow was changed or retested during this review.

## Verified scorecard

Scores below are deliberately limited to what the four static captures and source inspection prove. They are not acceptance scores, and they are not claims about untested states.

| Category | Verified score (/10) | Evidence boundary |
|---|---:|---|
| Layout and spacing | 1 | All four captures visibly lack card padding, section gaps, page gutters, and the intended portal grid. |
| Alignment | 1 | Content is flush to the viewport edge and values/labels are not separated into aligned rows or columns. |
| Hierarchy | 2 | Some semantic headings exist in source and bold text is visible, but the hierarchy collapses without card/header styling. |
| Typography | 1 | The captures do not follow the prescribed type scale, line-height, label treatment, or readable value separation. |
| Colour | 4 | Light/dark background and primary logo colors are visible and generally theme-distinct, but portal surfaces, borders, status tones, and state patterns are absent. |
| Components and visible populated state | 1 | Source has component structure, but the rendered capture does not visually present cards, status pills, buttons, inputs, documents, or timeline components as designed components. |
| Responsiveness across supplied widths | 1 | Both supplied widths render the same unstructured flow; 1440 has a large unused right region and 390 has no mobile card treatment. |
| Copy | 4 | The copy is mostly clear and honest about quote/payment/document boundaries, but concatenated labels and values materially reduce scanability. |
| Accessibility | null | Keyboard, focus visibility in use, screen reader announcements, contrast measurement, zoom/reflow, and touch-target behavior were not tested. |
| Motion | null | No interaction or motion state was run; reduced-motion behavior was not tested. |

**Lowest verified score:** 1/10. **Verified category count:** 8. **Unverified category count:** 2.

## Confirmed findings

### F-01 — Portal presentation is effectively unstyled

- **Screen:** S-16
- **Severity:** Critical
- **Viewport/theme:** 390 light, 390 dark, 1440 light, 1440 dark
- **Rule:** Requirements §6.4 (portal layout, spacing, cards, surfaces); §6.5 (standard components); §6.9 (tokens/components as the single source); §15.3 items 4–7 and 10 (spacing, alignment, sizing, typography, flex/grid health); §15.4 (cards and navigation/components).
- **Evidence:** All four captures show the portal rendered as a single browser-default-like flow: no visible card boundaries, page padding, header layout, section spacing, two-column desktop grid, or footer treatment. At 1440 px, content occupies only a narrow left strip and the remaining majority of the viewport is blank. At 390 px, every section is edge-to-edge and consecutive labels/values run together. Source corroboration: `Portals.tsx:45–58` and `:68–100` use `portal-page`, `portal-header`, `portal-main`, `portal-grid`, `portal-card`, `portal-heading`, `portal-event-strip`, `portal-stack`, and other `portal-*` classes; `Portals.tsx:24` imports only `styles/workspace.css`; no `portal-*` selector exists in the current CSS files.
- **Exact fix:** Add a dedicated portal stylesheet (or complete `workspace.css`) and import it from the portal entry. Implement token-backed `.portal-page`, `.portal-header`, `.portal-main`, `.portal-heading`, `.portal-event-strip`, `.portal-grid`, `.portal-stack`, `.portal-card`, `.portal-card-head`, `.portal-footer`, and all portal child selectors. Use a centered max-width container, 24 px desktop/16 px phone page padding, 16 px card padding, 24 px grid gap, 8 px card radius, `--surface` cards, `--line` borders, and `--shadow-1` only where appropriate. Define desktop columns and a single-column phone breakpoint. Preserve the required light/dark tokens.
- **Status:** Open. Current-source defect confirmed; do not close from the existing machine audit. Request fresh captures after the CSS is implemented.

### F-02 — Information hierarchy and value separation collapse

- **Screen:** S-16
- **Severity:** High
- **Viewport/theme:** 390 light/dark and 1440 light/dark
- **Rule:** Requirements §6.3 (Fraunces/Manrope type scale and readable formats); §6.4 (16 px card padding and 8 px icon-label spacing); §15.3 items 5–7 (alignment, sizing, typography); §15.4 (card and component audit).
- **Evidence:** The captures visibly concatenate distinct fields: `Quote v1Accepted`, `Total including taxes₹1,475Valid until 03 January 2027`, `Hall and venue package₹1,250`, `250 guestsHall to be confirmed`, `Payment recordNo money moves through Mantapa`, and `DocumentsYour copies`. The event progress steps appear as `Conversation startedYour venue…`, `2Booking in progressQuote…`, and `3Plan the dayMenu…`. This is visible at both viewport widths and themes, not an OCR-only inference. Source has separate semantic elements for these values at `Portals.tsx:58`, `:70`, `:79`, `:93`, and `:95`, so the issue is the missing visual layout rules rather than unavailable content.
- **Exact fix:** Give each card head a flex row with `gap: 8px`, align status/meta to the end, give totals a stacked label/value/meta treatment, style labels as `--text-label` and body/meta as `--text-body`/`--text-sm`, set body line-height to the prescribed 24/20 px, and give each timeline/vendor/payment/document row a token gap and border separation. Use `font-family: var(--font-display)` only for portal h1 and `var(--font-body)` for interface text; never rely on inline text adjacency for meaning.
- **Status:** Open. Current source still emits the affected structure without the required styles; recapture required.

### F-03 — Desktop and phone responsiveness do not match the prescribed portal model

- **Screen:** S-16
- **Severity:** High
- **Viewport/theme:** 390 light/dark and 1440 light/dark
- **Rule:** Requirements §6.4 (portal/mobile layout); §15.2 (responsive capture matrix); §15.3 items 1, 4, 10 (overflow/clipping, spacing, flex/grid health); §15.6 (320 px reflow and low-end phone pass).
- **Evidence:** The 1440 captures render the entire content as a narrow left-aligned column with no right-side detail rail, despite source declaring a `.portal-grid` with a main stack and `<aside>` at `Portals.tsx:58`. The 390 captures render no mobile card or gutter system; all text starts at x=0 and the same unstructured sequence continues vertically. The machine audit’s `overflow: false` only says the unstyled document does not exceed the viewport; it does not prove the intended responsive layout.
- **Exact fix:** Set `.portal-main` to a centered max-width (within the Section 6 12-column discipline), use `.portal-grid { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(300px, .75fr); gap: 24px; }`, and collapse to `grid-template-columns: 1fr` with 16 px page padding at phone widths. Add `min-width: 0` to grid children, ensure long names/references wrap, keep controls within the card width, and verify at 360, 390, 768, 1024, 1280, 1440, and 1920 in both themes.
- **Status:** Open. Only 390 and 1440 captures were supplied and the current visual model is incorrect at both; all other required widths remain unverified.

### F-04 — Interactive controls have no component affordance in the rendered screen

- **Screen:** S-16
- **Severity:** High
- **Viewport/theme:** 390 light/dark and 1440 light/dark
- **Rule:** Requirements §6.5 (hover, active, focus-visible, disabled, loading states); §15.3 items 3, 6, 8, 12; §15.4 (buttons, forms, navigation and states); §15.6 (keyboard/manual passes).
- **Evidence:** In all captures, `Review and respond` and `Record a simulated payment` appear as plain text lines rather than recognizable disclosure/button controls. The source confirms they are interactive: `Portals.tsx:70` renders `.portal-disclosure`, `:79` renders a `<details>` summary and portal form, and `:93` renders download buttons. The static capture provides no visible button hierarchy, input styling, status-pill treatment, loading width, or card affordance. This finding is visual; keyboard operation and actual focus behavior were not tested.
- **Exact fix:** Style `.portal-disclosure` and `summary` as full-width 40/44 px controls with a visible border/background and an 8 px icon gap; style `.portal-button` for 32/40/48 px heights, primary/secondary variants, disabled/loading states, and `:focus-visible` with the required 2 px `--primary` ring plus 2 px offset. Style labels above 40 px inputs with helper/error text below, and make the open/closed disclosure state obvious without relying on color alone.
- **Status:** Open. Visual affordance defect confirmed; keyboard, focus, and actual mutation states remain unverified. Recapture the populated and expanded states after fix.

### F-05 — Required Toran motif is absent from the family portal

- **Screen:** S-16
- **Severity:** Medium
- **Viewport/theme:** 390 light/dark and 1440 light/dark
- **Rule:** Requirements §6.4: “Toran motif” at the top of the family portal; §15.3 item 8 (token colour/conformance).
- **Evidence:** The source intentionally renders `<div className="portal-toran" aria-hidden="true" />` at `Portals.tsx:58`, but none of the four captures shows the required thin scalloped mango-leaf line beneath the portal header. No `.portal-toran` rule exists in current CSS. The generic `.toran` rule in `index.css` is not applied to this class.
- **Exact fix:** Reuse the existing Toran visual primitive or define `.portal-toran` with the same token-coloured scalloped SVG/pattern, positioned below the portal header and before the family heading. Keep it decorative (`aria-hidden`), lightweight, and present in both themes without introducing gradients or non-token colors.
- **Status:** Open. Source and screenshot both confirm the motif is missing; recapture both themes after implementation.

## Verified positives

- The route is present and the family heading `Demo Family 001` is found in all four audit entries.
- The supplied captures show the family portal content and the credit line `Mantapa · Design & developed by mydesignnexus`, consistent with Requirements §14.3’s portal-specific attribution. The route audit marks `credit: true` for all four family entries.
- The family copy correctly communicates that the portal records a payment note and that money does not move through Mantapa; the screenshot includes `No money moves through Mantapa` and the source preserves that boundary at `Portals.tsx:79`.
- Dark captures visibly switch to a dark background with light text, and the source has a dark token set in `styles/tokens.css:3`. Exact contrast ratios were not measured.
- The source includes loading and error components (`Portals.tsx:99–100`) and populated/empty branches for quote, payments, documents, and vendors. Their visual quality and all state transitions are unverified because they were not run.

## Unverified / not claimed as passes

- Keyboard-only navigation, focus order, focus-ring visibility in actual use, screen-reader announcements, typed signature/acceptance flow, document download, payment mutation, error recovery, and disabled/loading behavior.
- Loading, empty, error, long-content, permission-limited, offline, slow-network, and post-mutation states.
- Motion, reduced-motion behavior, route transitions, and any 60 fps claim.
- WCAG contrast calculations, 200% zoom, 320 px reflow, text-spacing override, and low-end Android behavior.
- Required widths not supplied here: 360 × 740, 768 × 1024, 1024 × 768, 1280 × 800, and 1920 × 1080.
- Exact computed font weights/sizes, touch-target measurements, CLS, and performance metrics.
- Any API/database correctness or feature execution; this was a UI review and no DB operations were performed.

## Recapture request

After F-01 through F-05 are fixed, recapture `/p/demo-family` at the four supplied combinations (390 light/dark and 1440 light/dark), then complete the remaining Section 15 matrix and interactive states before treating S-16 as accepted. The current four images should remain labelled as pre-fix evidence; they must not be overwritten as a claimed verification run.
