<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->

# UI review — About (`/app/about`)

**Screen ID:** S-14  
**Review type:** Current-work review; not final acceptance  
**Reviewed:** 2026-12-04  
**Reviewer evidence:** supplied route captures, `docs/ROUTE_AUDIT.json`, current source in `client/src/pages/Workspace.tsx`, `client/src/components/Brand.tsx`, `client/src/styles/workspace.css`, `client/src/styles/tokens.css`, and `shared/credits.ts`  
**Requirements read:** Sections 6, 14 and 15 of `docs/REQUIREMENTS.md`  
**Capture note:** The four supplied captures predate subsequent source fixes. Screenshot findings are therefore labelled capture-era and are not automatically current-source findings. Affected captures must be recaptured after the current implementation is styled.

## Scope and evidence limits

The four original PNGs were read at their native dimensions. No crop or tiling was needed: the images are ordinary-sized and the relevant evidence is readable in the whole view. `about-390-light.png` is a completely blank white 390 × 844 canvas. `about-390-dark.png` is 390 × 1035 and shows only an unstyled staff shell. Both 1440 × 1014 captures show only that shell, with no visible About body. The dark shell captures use the expected dark background (`#12100E`); the 1440 light shell uses the expected light background (`#FAF7F2`), while the 390 light blank capture is pure white (`#FFFFFF`) and has no app pixels.

The route audit corroborates the capture problem: the About 390-light entry has `credit: false` and empty text; the other three entries contain shell text only and no About heading/body. The current source now contains an `AboutView` at `client/src/pages/Workspace.tsx:593-595`, so the missing body in those older captures is treated as stale capture evidence, not as proof that the current route still lacks the view.

## Verified score snapshot

These are deliberately low, evidence-supported scores for the visible capture set/current source inspection, not invented target scores. A score is not claimed for a manual-only category that was not tested.

| Category | Verified score | Evidence basis |
|---|---:|---|
| Layout and spacing | 1/10 | All supplied captures either show a blank canvas or raw, vertically stacked shell text; current About/workspace selectors have no base CSS definitions. |
| Alignment | 1/10 | The visible shell is not laid out as a sidebar/top bar/content system in the captures; current source classes are unstyled. |
| Hierarchy | 1/10 | About page title, cards and support content are absent from the captures; raw shell text has no visual hierarchy. |
| Typography | 1/10 | Captures visibly fall back to browser-like text treatment; current About selectors have no typography rules. |
| Colour | 2/10 | Light/dark background tokens are visible in three captures, but component surfaces, borders and type hierarchy are not rendered. |
| Components and states | 1/10 | The About cards and contact link are not visible in the captures; no About-specific visual states can be confirmed. |
| Responsiveness | 1/10 | 390 and 1440 captures both fail to show the About content; responsive behavior of the actual About layout is unverified. |
| Copy | 1/10 | About copy is absent from every supplied capture, although current source contains copy that still needs a fresh capture. |
| Accessibility | null | Keyboard, focus visibility, screen reader semantics, contrast measurement and zoom/reflow were not tested. |
| Motion | null | No motion or reduced-motion behavior was exercised or captured. |

**Lowest verified score:** 1/10. This is not a final acceptance score.

## Confirmed findings

### F-01 — Light phone capture is blank

- **screenID:** S-14
- **Severity:** Critical (capture validity; blocks review at this required viewport)
- **Viewport/theme:** 390 × 844, light
- **Rule:** Requirements §15.2 capture matrix; §15.3.1 overflow/visibility checks; §15.7 evidence and recapture loop
- **Evidence:** `docs/screenshots/routes/about-390-light.png` is a 390 × 844 PNG with one unique color, pure white (`#FFFFFF`), and no shell, heading, About body, credit or contact. `docs/ROUTE_AUDIT.json` reports the same entry with empty text and `credit: false`.
- **Exact fix:** Recapture `/app/about` at 390 × 844 light after the current source/style changes have loaded. Verify the screenshot contains the shell, `About Mantapa` heading, About cards, required credit/contact/version, and no blank canvas; update the route-audit record from the fresh run.
- **Status:** **Capture-era defect; superseded by newer source implementation, but recapture required.** Do not use this PNG as a current visual baseline.

### F-02 — Remaining captures show only the raw shell, not the About screen

- **screenID:** S-14
- **Severity:** High (capture is not reviewable and gives a false impression that the route body is missing)
- **Viewport/theme:** 390 × 1035 dark; 1440 × 1014 light; 1440 × 1014 dark
- **Rule:** Requirements §15.2 full-page capture matrix; §15.7 finding evidence/fix/recapture loop; §14.3 app About content requirement
- **Evidence:** `about-390-dark.png`, `about-1440-light.png` and `about-1440-dark.png` contain only the staff-shell text/navigation and no `About Mantapa` page heading, `A better register for the venue desk.`, `Design & support`, WhatsApp contact link, or About credit. The route-audit text for each similarly ends with the shell/navigation content. Current source now has `AboutView` at `Workspace.tsx:593-595`, so this absence is distinguished from the current implementation.
- **Exact fix:** Re-run the four-route capture matrix against the current build, waiting for the app shell and route content to settle before capture. Replace all four About baselines and rerun the route audit. Confirm both themes and both viewports show the same semantic content with an appropriate mobile stack and desktop two-column layout.
- **Status:** **Capture-era defect/stale baseline; recapture requested.** Not counted as proof that current `AboutView` is absent.

### F-03 — Current workspace/About layout has no base styling

- **screenID:** S-14
- **Severity:** Critical (breaks the screen layout and directly explains the shell-only/raw-text appearance)
- **Viewport/theme:** Current source; expected impact at 390 and 1440 in both light and dark themes
- **Rule:** Requirements §6.4 layout/shape/depth and spacing tokens; §6.9 single-source tokens; §15.3.3–§15.3.7 spacing, alignment, sizing and typography checks; §15.7 Critical/High/Medium fix loop
- **Evidence:** `AboutView` renders `PageHeader`, `.ws-two-column`, `.ws-card`, `.portal-toran`, `.ws-about-title`, `.ws-card-intro`, `.ws-about-list`, `.ws-text-link` and `.ws-credit` (`Workspace.tsx:593-595`). `StaffShell`, `Sidebar`, `TopBar` and `PageHeader` likewise depend on `.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-topbar`, `.ws-content`, `.ws-page-header`, `.ws-mobile-menu` and `.ws-bottom-nav` (`Workspace.tsx:226-272`). A source-wide CSS selector check found none of those base selectors in any `client/src/*.css`; `client/src/styles/workspace.css` contains only waitlist/event/accounting additions and one responsive rule. `Workspace.tsx` imports that stylesheet at line 50, so the current route has no tokenized layout rules for the shell or About cards.
- **Exact fix:** Add the missing workspace base stylesheet (or restore its intended source) and import it once. Define token-only rules for the shell grid, top bar, content max width/padding, PageHeader spacing, card padding/radius/border/shadow, About two-column grid, toran motif, list rows, link/icon alignment, mobile bottom bar, and dark theme. Add a documented breakpoint that stacks the About cards and preserves 44 × 44 phone targets. Re-capture 390 and 1440 light/dark and rerun spacing/alignment/overflow checks.
- **Status:** **Open in current source; application fix required.** No application files were edited in this review.

### F-04 — Current About page does not satisfy the required credits/contact/version content

- **screenID:** S-14
- **Severity:** High (explicit Section 14 requirement is incomplete)
- **Viewport/theme:** Current source; all viewports/themes
- **Rule:** Requirements §14.3 app shell/About requirement; §14.4 exact credit/contact, keyboard-focusable links and contrast rules; §15.3.14 credit/contact check
- **Evidence:** `AboutView` currently renders a hard-coded WhatsApp href of `https://wa.me/918861241984` and the visible label `WhatsApp Contact: +91 8861 241984`, then renders `Design & developed by` with a `mydesignnexus` link only (`Workspace.tsx:594`). It does not render the required full line `Design & developed by mydesignnexus — https://www.mydesignnexus.in/` with the URL as a link, does not render a version, and does not use `CREDIT.contact.link` from `shared/credits.ts` (which includes the required prefilled message). The About links use `rel="noreferrer"` rather than the required `rel="noopener"` wording used by the credit component. The shared `Credit` component already provides the full line and correct `noopener noreferrer` pattern, but AboutView does not reuse it.
- **Exact fix:** Render the shared `Credit` component and the shared `CREDIT.contact.link`, or compose the same constants without duplication. Include the exact full credit line, the required WhatsApp contact, and an explicit `Version 1.0.0` (or the runtime/package version constant). Use `target="_blank" rel="noopener noreferrer"` on both outbound links, preserve the accessible WhatsApp name, and style all text with `body-sm`/`--ink-2` at at least 4.5:1 in both themes. Re-capture and verify the link labels, URL, contact number and version are visible at 390 and 1440.
- **Status:** **Open in current source; application fix required.**

## Positive evidence

- The current route dispatch explicitly maps `/app/about` to `AboutView` (`Workspace.tsx:623`), so the route is present in source.
- The source About copy is product-specific and honest: it states that Mantapa keeps availability, holds, quotes, payment records and event planning together, never moves money, and relies on a server-side occupancy check.
- The source includes two semantically distinct About cards: product explanation and Design & support, with visible WhatsApp and mydesignnexus links intended for the staff About screen.
- The design tokens define the required light/dark palette, type families and spacing scales in `client/src/styles/tokens.css`; the implementation gap is that the workspace/About selectors do not currently consume them.

## Unverified / not passed

The following were not tested and must not be treated as passes: keyboard-only traversal and visible focus order; screen-reader announcements and heading landmarks; measured WCAG contrast; 320 px reflow and 200% zoom; text-spacing override; reduced-motion behavior; loading/error states after bootstrap failure; long credit/contact copy; outbound link activation and new-tab behavior; all required viewports (360, 768, 1024, 1280, 1920); real browser overflow/overlap/touch-target measurements; visual regression after the current source changes; and any interactive shell menu or account-menu state.

## Recapture request and current-work conclusion

Do not close the screenshot findings as current UI acceptance failures, because the supplied captures are stale relative to the current `AboutView` source. Replace all four About captures after restoring the workspace base styles and completing the Section 14 content fix. Then rerun the About route audit at 390 and 1440 in both themes before judging the remaining layout, spacing, hierarchy, typography, colour, responsiveness, accessibility, motion or copy categories. This screen is **not accepted**: two current-source findings remain open, and the capture set is invalid for a current visual baseline.
