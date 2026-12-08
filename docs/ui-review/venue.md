<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- Review credit: mydesignnexus · https://www.mydesignnexus.in/ -->
# S-17 — Venue public page UI review

**Route:** `/v/:slug`  
**Screen ID:** S-17  
**Review type:** Current-work review; read-only source and supplied-capture inspection. No browser, application edits, database operations, or live retest performed.  
**Evidence:** `docs/screenshots/routes/venue-{390,1440}-{light,dark}.png`; current `client/src/pages/Portals.tsx`, `client/src/components/Calendar.tsx`, `client/src/styles/tokens.css`, `client/src/styles/calendar-a11y.css`, `server/mantapa/index.ts`, and `docs/REQUIREMENTS.md` Sections 6, 14, 15.  
**Capture dimensions:** 390×1530 (light/dark) and 1440×1098 (light/dark). Images were readable at original resolution; `read-special-images` inspection found no geometry screening match, so no crop/tile preprocessing was used.  
**Theme coverage:** light and dark at both supplied widths.  
**Overall status:** **Not ready for recapture.** Fix the open layout, calendar, form, and missing-feature issues first, then recapture S-17 at the complete Section 15 matrix.

## Verified scorecard

Scores below are deliberately limited to what is supported by the supplied visual evidence and static source inspection; they are not acceptance scores and are not target scores.

| Category | Verified score (/10) | Evidence boundary |
|---|---:|---|
| Layout / spacing | 1 | Both supplied widths visibly lack page/grid spacing and desktop content occupies only the left edge; current public structural selectors have no layout rules. |
| Alignment | 1 | 390px labels/controls and calendar text run together; 1440px content is left-anchored with a very large unused canvas. |
| Hierarchy | 2 | Venue identity, calendar, halls, and enquiry sections exist in source/capture, but headings and sections are visually flattened. |
| Typography | 2 | Body text is readable, but public headings/controls do not receive the required type scale or hierarchy in the supplied render. |
| Colour / theme | 4 | Light/dark backgrounds, ink, primary logo and readable text are visible; state fills/patterns and component surfaces are not visibly implemented. |
| Components / states | 2 | Basic labels, icon glyphs, calendar status words, and form controls exist; buttons/cards/state treatments are absent or visually unstyled. |
| Responsiveness | 1 | The only supplied widths both show severe layout failure; the other required widths and reflow modes were not captured. |
| Copy | 5 | The venue description, non-promise disclaimer, privacy reassurance, and enquiry labels are understandable; “Ask venue”/status repetition and lack of month context reduce clarity. |
| Accessibility | null | Keyboard, focus visibility, screen reader announcements, contrast computation, and target-size checks were not tested. |
| Motion | null | No motion/reduced-motion execution was tested from static captures or source-only inspection. |

**Lowest verified score:** **1/10** (layout, alignment, and captured responsiveness).

## Findings

### S-17-F01 — Required availability chat is absent

- **Severity:** Critical
- **Viewport/theme:** 390 and 1440; light and dark
- **Rule:** `REQUIREMENTS.md` §4 route definition requires “an enquiry form and the availability chat”; §5 flow 2 requires availability answers from the live calendar; §15.1 requires the venue-page states and controls to be inventoried.
- **Evidence:** All four captures end with the enquiry content and footer; no chat entry, chat panel, assistant answer, simulated label, or hand-off control is visible. Current `client/src/pages/Portals.tsx:124` renders the hero, compact calendar, hall list, and enquiry form only; no availability-chat component or chat trigger is included.
- **Exact fix:** Add an explicitly labelled availability-chat entry on the public venue page, with a venue-scoped date question flow and answers sourced from the public calendar. Include loading, empty/unsupported-date, error/retry, hand-off, and simulated-channel states; show the facts used in an answer and never promise a date. Make the trigger and composer keyboard/focus accessible, with live-region announcements and reduced-motion behavior.
- **Status:** **Open; current source confirms the feature is missing. Do not recapture until implemented.**

### S-17-F02 — Public page has no usable layout/grid or section spacing

- **Severity:** High
- **Viewport/theme:** 390 and 1440; light and dark
- **Rule:** `REQUIREMENTS.md` §6.4 requires 12-column/max-width layout, page padding 24px (16px on phones), 24px header-to-content spacing, 32px section spacing, and 16px card padding. §15.3.1–6 checks overflow, clipping, overlap, spacing, alignment, sizing, and flex/grid health.
- **Evidence:** In both 1440 captures, the complete page content is compressed into the far-left portion of a 1440px canvas, leaving most of the viewport blank. In both 390 captures, text and controls touch the viewport edge, with no visible card padding or separation. Static source has `.public-page`, `.public-header`, `.public-hero`, `.public-content`, `.public-halls`, `.public-enquiry`, and `.public-footer` markup at `Portals.tsx:124`, but no definitions for those selectors anywhere under `client/src`; `workspace.css` only contains unrelated staff-record rules.
- **Exact fix:** Add token-based public-page rules: centered max-width wrapper, 16px phone/24px desktop page padding, header flex alignment, two-column hero at desktop and one column below the documented breakpoint, responsive halls grid, enquiry two-column layout that collapses to one column, card padding/radius/borders, and consistent 24/32px section gaps. Use `min-width:0`, wrapping, and bounded content widths so long venue/hall names cannot widen the viewport.
- **Status:** **Open and current-source confirmed. The supplied captures need recapture after the CSS fix.**

### S-17-F03 — Compact calendar loses month context and the calendar grid collapses into unreadable text

- **Severity:** High
- **Viewport/theme:** 390 and 1440; light and dark
- **Rule:** `REQUIREMENTS.md` §4 requires a public month view showing only Free, Few slots left, or Booked. §6.4 says the calendar must read at a glance. §6.5/§6.8 require reusable calendar/slot components and state words with an icon and fill pattern. §15.3.5, §15.3.13 check responsive grid health and calendar state legibility.
- **Evidence:** The captures show `MonTueWedThuFriSatSun` with no spacing, date numbers without visible cell borders, and repeated `Ask venue`, `Free`, and `Few slots left` labels concatenated across rows. No month/year heading or previous/next controls are visible. Current `Calendar.tsx:95–115` omits `.calendar-month-head` whenever `compact` is true; `Portals.tsx:124` always passes `compact`, so the public page has no month context/navigation. The only calendar CSS found is the small `calendar-a11y.css` supplement; structural selectors such as `.calendar-grid`, `.calendar-cell`, `.calendar-weekdays`, and `.calendar-summary-dot` have no current layout definitions.
- **Exact fix:** Give the public month view a visible month/year heading and accessible previous/next controls, or add an equivalent public-specific header around the compact calendar. Define the seven-column grid with equal tracks, cell padding and borders, readable minimum heights, status alignment, and mobile overflow-safe behavior. Use the required three public labels exactly, with a visible token state marker and accessible full-date/status label; ensure the month data window and navigation stay synchronized.
- **Status:** **Open and current-source confirmed. Recapture all affected widths/themes after calendar CSS and month navigation are fixed.**

### S-17-F04 — Availability state treatment is not scannable or pattern-supported

- **Severity:** High
- **Viewport/theme:** 390 and 1440; light and dark
- **Rule:** `REQUIREMENTS.md` §6.2 requires state to be conveyed by a word, icon, and fill pattern rather than colour alone; §6.5 requires `SlotChip`/calendar state components; §15.3.8 and §15.3.13 check colour/state legibility.
- **Evidence:** In all captures, status labels are plain unseparated text. The expected compact state marker is emitted by `Calendar.tsx:108–112` as `.calendar-summary-dot` plus a `<small>` label, but no `.calendar-summary-dot` style exists in current source, so the screenshot shows no reliable visible marker. The screenshot also shows no distinct Free/Few/Booked outlines or patterned fills.
- **Exact fix:** Implement token-backed `.calendar-summary-dot`/state treatments and visible cell/summary styling for Free, Few slots left, and Booked. Preserve the status word, add a non-colour visual treatment (outline/hatch/solid as appropriate to the public summary), and test both theme contrast and colour-vision-independent recognition.
- **Status:** **Open; screenshot and current source agree. Recapture after state styling is present.**

### S-17-F05 — Enquiry form is visually unstructured and difficult to complete

- **Severity:** High
- **Viewport/theme:** 390 and 1440; light and dark
- **Rule:** `REQUIREMENTS.md` §6.4 requires 40/48px controls and 44×44px phone touch targets; §6.5 requires form controls with focus/loading states; §15.3.3, §15.3.6, §15.4 require no overlap, aligned labels/inputs, correct sizing, and labels above fields.
- **Evidence:** On 390px, `Your name` and `Phone number`, then `Preferred date`, `Expected guests`, and `Event type`, appear as unstyled inline text with controls crowded into the same horizontal runs. On 1440px, all fields and consent content run across one unstructured line; the consent checkbox/text is visually fused with adjacent content. The current form is emitted at `Portals.tsx:124` with `className="portal-accept"`, but no current CSS defines the public form layout or `.portal-accept`; its button uses `ws-button primary`, also without current public-button rules.
- **Exact fix:** Make each label a block with label text above a full-width 40/48px input/select; use a responsive two-column desktop grid and one-column phone layout with token gaps. Give the consent row a dedicated full-width line, 44px checkbox hit area, explicit readable text, and visible focus state. Add loading width preservation, disabled explanation, field-level validation and a clear error summary/alert; keep the primary “Send enquiry to venue” action prominent and within the form column.
- **Status:** **Open and current-source confirmed. Recapture light/dark phone and desktop after form styling and states are implemented.**

### S-17-F06 — Hall “cards” have no card treatment and required hall imagery is absent

- **Severity:** High
- **Viewport/theme:** 390 and 1440; light and dark
- **Rule:** `REQUIREMENTS.md` §4 route definition includes halls and photos; §6.4 requires cards with padding/radius/depth; §6.8 requires meaningful imagery with dimensions/aspect ratio/alt text; §15.3.9 checks image/media behavior.
- **Evidence:** The captures show four halls as a vertical sequence of bare calendar icons and text, with no card borders, padding, images, or capacity hierarchy. Current `Portals.tsx:124` renders each hall with only `<CalendarDays>` and text from `name`, `description`, and capacity fields; there is no photo/image field, `img`, `srcset`, `alt`, or aspect-ratio container.
- **Exact fix:** Add a data-backed hall/venue photo treatment using built-in file storage, with a constrained aspect-ratio frame, `object-fit: cover`, responsive `sizes/srcset`, meaningful alt text, and a safe illustrative fallback. Style each hall as a token card with clear name, description, seated/floating capacity and any supported slot detail; maintain a one-column phone stack and multi-column desktop grid.
- **Status:** **Open; current source confirms no image rendering. Recapture after imagery/card treatment is implemented.**

### S-17-F07 — Public typography and affordance hierarchy are effectively browser-default in the supplied render

- **Severity:** Medium
- **Viewport/theme:** 390 and 1440; light and dark
- **Rule:** `REQUIREMENTS.md` §6.3 requires Fraunces page titles and Manrope interface text using the defined h1/h2/h3/body/label scale; §6.5 requires interactive components and states; §15.3.7 checks type family, size, line height and heading hierarchy.
- **Evidence:** The screenshots show venue title, section headings, body copy, links, and controls with little size/weight/spacing differentiation. “Staff sign in” and “Ask about a date” appear as plain text/arrow lines rather than designed controls. Although the global token file defines the required families/tokens at `tokens.css:2–3`, there are no current public selectors applying the required title, section, button, or card hierarchy.
- **Exact fix:** Apply `--font-display`/`--font-body` and the defined type tokens to the public title, section headings, body, labels and metadata. Style links and buttons with sentence-case labels, 8px icon gaps, 40/48px control heights, token borders/radii, hover/active/disabled/focus-visible states, and a clear primary action hierarchy.
- **Status:** **Open; current source confirms missing public typography/affordance rules. Recapture after the layout/type pass.**

### S-17-F08 — Source lacks announced error/success feedback for the enquiry mutation

- **Severity:** Medium
- **Viewport/theme:** 390 and 1440; light and dark; source-confirmed, interaction not retested
- **Rule:** `REQUIREMENTS.md` §6.5 requires loading/error states; §15.3.12 requires loading, empty, error and long-content states; WCAG 4.1.3 requires status/error messages to be programmatically determinable.
- **Evidence:** `Portals.tsx:124` renders `enquiry.error` as a plain `<p className="ws-form-error">` and swaps to `public-success` after `sent`, but neither has `role="alert"`/`role="status"`, `aria-live`, a focus-management path, or a documented retry action. The supplied captures only show the initial form, so these states are not visually verified.
- **Exact fix:** Add an alert region for validation/server errors with field association and retry guidance; add a polite status region for successful submission, move focus to the success heading (or announce it without a disruptive jump), preserve the non-hold/non-confirmation copy, and style loading/disabled/error/success states with token spacing and contrast.
- **Status:** **Open by static source inspection; dynamic state still requires execution and recapture.**

### S-17-F09 — The current public data path is slug-aware, but the public view still has limited content coverage

- **Severity:** Medium
- **Viewport/theme:** 390 and 1440; light and dark; source-confirmed, not endpoint-executed
- **Rule:** `REQUIREMENTS.md` §4 requires a venue-specific public page and month availability; §15.3.12 requires complete long/empty/error state coverage.
- **Evidence:** Current source calls `/public/venues/${slug}` and `/public/venues/${slug}/enquiries` at `Portals.tsx:118–124`; current server routes are slug-scoped at `server/mantapa/index.ts:207–223`, so the older feature-matrix note about the route always using `/public/demo` is stale and is **not** reported as a current defect. However, the current API returns halls with only `id,name,seated_capacity,floating_capacity` and a 32-day generated calendar at `index.ts:210–215`; there is no public photo payload, month navigation payload, or explicit empty-state payload.
- **Exact fix:** Extend the public contract with the month(s) needed by navigable month view, hall/photo metadata, configured muhurtham/public markers where allowed, and explicit empty/error states. Keep every response tenant-scoped and status-only. Add API/client contract tests before recapture.
- **Status:** **Open source coverage gap; no live API behavior was retested.**

## Source-versus-capture reconciliation

- The visible unstyled layout in the supplied captures is not dismissed as stale: current source still contains the public-page/calendar markup without corresponding public structural CSS, so affected captures should be requested again after the fix.
- The current source is newer than the older feature-matrix snapshot in one important respect: `/public/venues/:slug` and the public enquiry POST route now exist and are slug-aware (`server/mantapa/index.ts:207–223`). The older “public enquiry explicitly disabled” and hard-coded `/public/demo` notes are not counted as current findings.
- This review does not certify the current route by execution. Source inspection is not a browser retest, and all interaction-dependent states remain unverified.

## Explicitly unverified / request before acceptance

- Required Section 15 widths not supplied here: 360×740, 768×1024, 1024×768, 1280×800, and 1920×1080; also 320px reflow and 200% zoom.
- Keyboard-only traversal, focus order/rings, screen-reader announcements, touch-target measurement, axe/contrast computation, text-spacing override, and screen-reader calendar announcements.
- Loading, empty, error, long-content, permission-limited, successful-enquiry, chat, and API-failure states; no live API/browser execution was performed.
- Availability chat behavior, assistant facts, consent/handoff behavior, and no-promise/date-answer behavior.
- Motion, reduced-motion, transition duration, route-change cleanup, and 60fps behavior.
- Offline calendar, slow 4G, 4× CPU, CLS/Core Web Vitals, and low-end Android behavior.
- Long venue/hall names, Indic text, large guest counts, many halls/slots, and future-month navigation.
- Actual venue/hall photo payloads, image loading, alt text, responsive source selection, and built-in file-storage delivery.

## Recapture request

After F01–F07 are fixed and F08 states are implemented, recapture S-17 at the full Section 15 matrix in both themes, including a populated route, no-halls/no-availability route, API error, enquiry validation/error/success, chat loading/error/answer, long hall names, and a future month. Keep the four supplied captures as before-state evidence; do not overwrite them.
