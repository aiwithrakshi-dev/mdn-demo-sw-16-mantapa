<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# UI review — Enquiries

**Screen ID:** S-03  
**Route:** `/app/enquiries`  
**Review type:** Current-work review, not final acceptance  
**Review date:** 2026-12-04  
**Project:** `/home/ubuntu/mantapa`  
**Evidence:** `enquiries-{390,1440}-{light,dark}.png`, `docs/ROUTE_AUDIT.json`, current `client/src/pages/Workspace.tsx`, `client/src/styles/workspace.css`, `client/src/index.css`, `client/src/styles/tokens.css`, and Sections 6, 14 and 15 of `docs/REQUIREMENTS.md`.  
**Method constraints:** Read-only review. No browser, application edits, database operations, or interaction retest. The four screenshots were read at original resolution; dimensions were checked with the read-special-images workflow. No crop/tiling was needed because the images are ordinary-size and the visible text/layout is readable.

## Executive summary

The supplied captures do not show the enquiries screen. At both 390 px and 1440 px, in both themes, they show an unstyled staff shell and a blank main work area: no `Enquiries` page heading, board, list, toolbar, cards, table, loading indicator, empty state, error state, or dialog is visible. This is a confirmed capture/evidence failure, not a reliable visual grade of the intended screen. The route audit agrees: the four S-03 entries contain only shell text and no route heading/content.

The current source is newer than the captures and now includes an `EnquiriesView` with board/list modes, stage filtering, search, new quote, new enquiry, cards, table and dialog (`Workspace.tsx:319-343`). Therefore the missing-board finding must be recaptured after the route is actually styled and settled; it must not be treated as proof that the newer JSX is absent. However, the current source also has a material open blocker: the stylesheet imported by the workspace (`Workspace.tsx:50`) does not define the shell or enquiries selectors. `client/src/styles/workspace.css` is only 31 lines and contains waitlist/event/vendor rules; it has no rules for `.ws-app`, `.ws-main`, `.ws-content`, `.ws-page-header`, `.ws-toolbar`, `.ws-pipeline`, `.ws-stage-column`, `.ws-enquiry-card`, `.ws-table`, `.ws-button`, or related layout controls. The current source therefore needs a source-side styling fix followed by fresh captures.

## Verified scores

Scores are intentionally **null**. The evidence does not expose the actual enquiries content, so numeric scores for layout/spacing, alignment, hierarchy, typography, colour, components/states, responsiveness, accessibility, motion, or copy would be invented. The only verified result is that the supplied captures cannot support screen acceptance or a meaningful 10-point category grade.

| Category from Section 15.5 | Score | Evidence status |
|---|---:|---|
| Layout and spacing | null | Main route content is absent in all four captures. |
| Alignment | null | Only raw shell text/icons are visible; no page grid or card/table alignment can be judged. |
| Hierarchy | null | No page title, board/list, filters, or enquiry records are visible. |
| Typography | null | The intended route typography cannot be assessed from the shell-only captures. |
| Colour | null | Theme backgrounds are visible, but route surfaces, statuses, controls, and contrast cannot be assessed. |
| Components and states | null | No board/list/card/table/dialog state is visible; source existence is not a visual pass. |
| Responsiveness | null | Two supplied widths show the same missing route; 390 px also shows the desktop sidebar occupying the viewport, but the intended fixed layout cannot be evaluated until styled. |
| Accessibility | null | No keyboard, screen-reader, focus, zoom, or touch retest was run. |
| Motion | null | No interaction or reduced-motion test was run. |
| Copy | null | No route copy is visible; source copy was inspected but not visually validated. |

## Confirmed findings

### S-03-01 — Supplied captures are shell-only; the enquiries screen is not evidenced

- **Severity:** High
- **Viewport/theme:** 390×1035 light; 390×1035 dark; 1440×1014 light; 1440×1014 dark
- **Rule:** REQUIREMENTS Sections 4 and 15.1–15.3: `/app/enquiries` is a pipeline board and list; seeded captures must show the inventory item at the required viewport/theme; loading, empty, error and populated states must be distinguishable. Section 6.5 requires the EnquiryBoard and standard states.
- **Evidence:** All four supplied PNGs contain the staff shell text (`Mantapa`, navigation, staff member, credit), the search placeholder and mobile navigation labels, but no `Enquiries` page title, `Sales pipeline` eyebrow, description, stage columns, enquiry cards, list table, toolbar, loading rows, empty state, error state or dialog. `ROUTE_AUDIT.json` S-03 entries at lines 102–145 likewise contain only shell text and report no heading.
- **Exact fix:** Capture the route only after the bootstrap/API request has settled and the route has rendered a seeded populated state. Include separate fresh captures for board and list modes, and separately verify loading, empty, error and new-enquiry dialog states. If the request fails, show a visible route-level error with retry rather than a blank main region. Re-run the required matrix and update `ROUTE_AUDIT.json` with route heading/content evidence.
- **Status:** **Capture finding; recapture requested.** Current source has a newer `EnquiriesView` (`Workspace.tsx:319-343`), so this finding must not be reported as “the current JSX is missing”; it remains a failed/insufficient supplied capture until recaptured.

### S-03-02 — Current workspace stylesheet has no layout or visual rules for the enquiries route

- **Severity:** High
- **Viewport/theme:** All viewports/themes; current-source finding, corroborated by the raw shell-only appearance in all supplied captures
- **Rule:** REQUIREMENTS Section 6.4–6.5 and Section 15.3 rules 1–11: the app must use the tokenized grid, spacing, controls, typography, states, focus treatment and responsive breakpoints; no content may be unstyled or touch container edges.
- **Evidence:** `Workspace.tsx:50` imports `../styles/workspace.css`. The current `client/src/styles/workspace.css` has only 31 lines and selectors for waitlist/event/vendor/document helpers (`workspace.css:3-31`). It contains no definitions for the shell and enquiries selectors emitted by the current JSX: `.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-content`, `.ws-page-header`, `.ws-toolbar`, `.ws-pipeline`, `.ws-stage-column`, `.ws-stage-heading`, `.ws-enquiry-card`, `.ws-table-card`, `.ws-button`, `.ws-search`, `.ws-select-wrap`, `.ws-segmented`, `.ws-empty`, `.ws-error`, `.ws-loading-list`, or `.ws-bottom-nav`. `index.css` and `tokens.css` define global tokens/fonts but do not define these missing route selectors.
- **Exact fix:** Restore or add a complete `workspace.css` stylesheet for the emitted shell, page header, toolbar, board/list, card/table, dialog, loading/empty/error, mobile bottom bar, focus-visible, and light/dark states. Build every value from `tokens.css`; use the Section 6 spacing/radius/control-height tokens, 12-column/max-1440 layout, 16 px phone padding, 44×44 phone targets, and responsive board-to-list behavior. Add `prefers-reduced-motion` handling for any route transitions. Then recapture S-03 in both themes.
- **Status:** **Open current-source blocker.** This is a source finding, not merely a stale screenshot observation.

### S-03-03 — 390 px capture leaves the desktop sidebar in the viewport and no usable main content

- **Severity:** High
- **Viewport/theme:** 390×1035 light and dark
- **Rule:** REQUIREMENTS Section 4 shell behavior and Section 15.2/15.3: the staff app has a collapsible sidebar and a phone bottom bar; responsive content must remain usable without clipping or a fixed-width desktop region.
- **Evidence:** In both 390 px captures, the full navigation groups, account/credit block and sidebar content occupy the left edge/top-to-bottom of the image, while the expected route content is not visible. The bottom labels `Today`, `Calendar`, `Enquiries`, `Inbox`, `More` appear only after the shell content. This is not a usable phone rendering of the enquiries workflow.
- **Exact fix:** At the phone breakpoint, keep the sidebar off-canvas/closed by default, expose it through the labelled menu/More affordance, reserve content width for the route, and keep the bottom navigation above the safe area without covering controls. Validate at 360×740 and 390×844 as well as the supplied 390 capture after styles and data are settled.
- **Status:** **Confirmed in supplied screenshots; current status requires recapture after the source-side stylesheet fix.** The current JSX does include `ws-bottom-nav` (`Workspace.tsx:272`) and a menu button, but no current CSS rules were found to prove the intended behavior is implemented.

### S-03-04 — Board silently truncates each stage to 12 enquiries

- **Severity:** Medium
- **Viewport/theme:** All viewports/themes; current-source finding
- **Rule:** REQUIREMENTS Section 15.2 explicitly tests a worst case of 2,000 enquiries on the board. Section 6.5/Section 15.3 requires meaningful populated/long-content handling and the data-table requirement calls for virtualised tables.
- **Evidence:** `Workspace.tsx:328` renders each stage with `.slice(0, 12)` and provides no “show more”, total-vs-visible count, pagination, virtualization, scroll affordance, or accessible disclosure. The column count is computed from all `rows`, but the user has no indication when more than 12 cards exist or a way to reach them in board mode.
- **Exact fix:** Either virtualize each stage column with a documented bounded viewport and keyboard-scrollable region, or provide a visible “Show all / 13 more” control and preserve stage totals; for 2,000 records, use server-side filtering/pagination or a virtualized list. Announce the visible/total count to assistive technology and add a long-content capture.
- **Status:** **Open current-source issue.** Not visible in the supplied shell-only captures and therefore not a screenshot claim.

### S-03-05 — List rows are mouse-clickable but not keyboard-operable as rows

- **Severity:** Medium
- **Viewport/theme:** All viewports/themes; current-source finding
- **Rule:** REQUIREMENTS Section 15.3 rule 8 and Section 15.6 keyboard-only pass; WCAG keyboard operability requires an actionable focusable control, not a non-focusable click handler on a table row.
- **Evidence:** `Workspace.tsx:336` renders each `<tr>` with `onClick={() => go(...)}` but no `tabIndex`, keyboard handler, `role`, or inner link/button. A keyboard user cannot focus the row to open the enquiry. The table caption exists, but it does not make the row action keyboard accessible.
- **Exact fix:** Put a real `<a href="/app/enquiries/:id">` in the family/contact cell (preferred), or add a focusable button with an accessible name and preserve table semantics. If the whole row remains interactive, add a deliberate focus model and Enter/Space behavior without creating nested interactive controls; verify visible 2 px primary focus ring.
- **Status:** **Open current-source issue; keyboard behavior was not retested.**

### S-03-06 — `workspace.css` lacks the required credit header

- **Severity:** Medium
- **Viewport/theme:** All viewports/themes; current-source compliance finding
- **Rule:** REQUIREMENTS Section 14.2: every hand-written `.css` source file must begin with the preserved `/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */` header (and the watermark line).
- **Evidence:** `client/src/styles/workspace.css:1` is blank and the file has no Section 14 header, unlike `Workspace.tsx:1`, `index.css:1`, and `tokens.css:1`.
- **Exact fix:** Add the standard `/*! ... */` credit/watermark header as the first lines of `workspace.css`, run `npm run check:credits`, and ensure any generated CSS bundle keeps the banner.
- **Status:** **Open current-source compliance issue.**

## Positive evidence, limited to what can be verified

- The supplied light and dark background treatments visually correspond to the Section 6 `--bg` direction, but this is not a route-level colour score because the route content is absent.
- The current source has a clear page meta contract for the route (`Workspace.tsx:177`): “Sales pipeline”, “Enquiries”, and “Keep follow-ups close to the date, not buried in a chat.”
- The newer JSX includes separate board and list modes, a stage filter, family/phone search, new quote and new enquiry actions, stage-empty messaging, a populated table, and a create-enquiry dialog (`Workspace.tsx:319-343`). These are source-presence observations only; they are not visual or interaction passes.
- The sidebar source includes a visible `Credit` component and the route has a phone bottom navigation source (`Workspace.tsx:243`, `272`), but the required viewport/theme readability, contrast, focusability and More-sheet behavior were not tested.

## Unverified / not accepted as passes

- Loading, populated, empty, error, long-content, permission-limited, and dialog states in a rendered browser.
- Board/list switching, stage filtering, search, opening an enquiry, new enquiry submission, new quote navigation, and error recovery.
- 360×740, 390×844, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080, 320 px reflow, 200% zoom, text-spacing override, slow 4G, offline, 2,000-enquiry stress, long names, Kannada/Hindi copy, counts over 99, and all roles.
- Keyboard-only navigation, focus order, focus-visible rings, screen-reader announcements, touch-target measurements, and row semantics in a running app.
- Motion timing, reduced-motion behavior, route-transition cleanup, and 60 fps.
- Contrast/axe results for the actual board/list controls and status pills in both themes.
- Backend/API/database correctness, seed completeness, tenant isolation, enquiry persistence, and any feature execution audit; these were explicitly out of scope for this review.

## Recapture request

After the current stylesheet and route-loading issues are resolved, recapture S-03 with seeded data at minimum 390×844 and 1440×900 in light/dark, separately for board and list modes. Include a stable populated capture showing the title, toolbar, all stage headings/counts, representative cards or the table, and the credit. Add explicit captures for loading, empty, error, long-content and create-enquiry dialog states, then update the route audit and replace the null category scores only where the new evidence supports them.

## Compact structured fields

```yaml
screenID: S-03
route: /app/enquiries
criticalHighMedium: 6
lowestVerifiedScore: null
scoresVerified: {}
status: current-work review; not final acceptance
captureStatus: failed/insufficient; four shell-only captures
sourceStatus: open styling blocker plus long-content and keyboard issues
recapture: required after stylesheet/data-settling fixes
```
