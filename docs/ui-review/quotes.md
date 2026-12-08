<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->
# S-05 — Quotes screen review

**Audit date:** 2026-12-04  
**Reviewer:** Manus read-only UI review  
**Project:** `/home/ubuntu/mantapa`  
**Scope:** Exactly one screen, quotes (`/app/quotes` capture set; current builder routes also inspected statically).  
**Method:** Read `docs/REQUIREMENTS.md` Sections 6, 14 and 15; inspected `docs/ROUTE_AUDIT.json`; read all four supplied screenshots with the special-image workflow; inspected current client route/source and styles. No browser, application edit, database operation, server/runtime test, keyboard test, screen-reader test, or motion test was performed. This is current-work review, not final acceptance.

## Compact structured summary

```yaml
screenID: S-05
screen: quotes
capturedRoute: /app/quotes
currentBuilderRoutes: /app/quotes/new and /app/quotes/:id
captureViewports: [390, 1440]
themes: [light, dark]
findings: 6
criticalHighMedium: 6
lowestVerifiedScore: 0
currentSourceStatus: "The supplied captures are stale for the builder, but /app/quotes itself still falls through to a generic view."
recaptureRequest: "Recapture /app/quotes/new and a populated /app/quotes/:id in both themes at the required matrix; also decide and implement the /app/quotes index before capturing it."
```

## Evidence boundary and screenshot disposition

The four files were readable without tiling or cropping. Their original dimensions are `390 × 1035` (`quotes-390-light.png`, `quotes-390-dark.png`) and `1440 × 1014` (`quotes-1440-light.png`, `quotes-1440-dark.png`). The visible non-background bounds end at approximately `x=225` on the 390px captures and `x=401` on the 1440px captures; the remainder is only the theme background. All four show the staff shell/navigation text and bottom phone navigation where applicable, but no quotes page header, quote list, builder, quote lines, preview, totals, states, or page content.

This is a confirmed **capture finding**, not automatically a current builder finding. Current source now contains `QuoteView` for `/app/quotes/new` and `/app/quotes/:id` (`client/src/pages/Workspace.tsx:574-587`). Therefore, do not mark the builder as fixed from these old captures and do not use the old blank captures as evidence of the current builder appearance. Request affected recapture. The current source still has a separate `/app/quotes` route gap documented below.

## Evidence-backed scores

Only categories directly supported by the static captures receive numeric scores. These are not acceptance scores and are not claims about untested interaction states.

| Category | Verified score | Evidence basis |
|---|---:|---|
| Layout and spacing | **0/10** | The captured quotes screen has no page content to lay out; the main area is empty at both widths. |
| Alignment | `null` | No quote-specific elements are present, so their alignment cannot be judged. |
| Hierarchy | **0/10** | No quotes heading, task context, content region, or primary quote action is visible. |
| Typography | `null` | Shell text is visible, but quote-specific type cannot be assessed. |
| Colour | `null` | Light/dark backgrounds are visible, but quote surfaces, status colours, and quote-specific token use are absent. |
| Components and states | **0/10** | No QuoteBuilder, QuotePreview, lines, totals, loading, empty, or error component is visible. |
| Responsiveness | `null` | Two static widths confirm the same missing-content outcome, but do not test reflow, long content, or interaction. |
| Accessibility | `null` | No keyboard, focus, screen-reader, zoom, contrast audit, or DOM semantics were tested. |
| Motion | `null` | No motion or reduced-motion behavior was tested. |
| Copy | `null` | No quote-specific copy is visible in the captures. |

`lowestVerifiedScore: 0` is the minimum of the evidence-supported categories above; it is not an invented 9/10-style grade.

## Confirmed findings

### F-01 — Captures show only the shell; the quotes task is not reviewable

- **screenID:** `S-05`
- **severity:** `Critical`
- **viewport/theme:** `390 light`, `390 dark`, `1440 light`, `1440 dark`
- **rule:** Requirements §15.2 capture matrix; §15.3 overflow/layout/content checks; §12 screen requirement that every screen has a meaningful populated/empty/error state; §6.5 QuoteBuilder and QuotePreview.
- **evidence:** Every supplied screenshot contains the staff navigation and theme background but no quotes page content. At 1440px the non-background region is confined to the shell area (approximately `x=0..401`); at 390px it is confined to the shell/navigation area (approximately `x=0..225`). No quote heading, records, builder fields, totals, preview, empty state, or error state can be inspected.
- **exact fix:** Recapture the actual current quote surfaces after the source/runtime is ready: `/app/quotes/new` and at least one populated `/app/quotes/:id`, at 390px and 1440px in light and dark, then complete the full required matrix from §15.2. If `/app/quotes` is intended as an index, implement that index first and capture it separately. Do not use these stale shell-only images as current builder evidence.
- **status:** `Recapture required; stale capture finding. Current builder source exists, but has not been visually retested.`

### F-02 — Current `/app/quotes` route falls through to a generic placeholder

- **screenID:** `S-05`
- **severity:** `High`
- **viewport/theme:** `all current viewports/themes; static source finding`
- **rule:** Requirements §4 staff route inventory (`/app/quotes/:id` builder); §12.2 “QuoteBuilder and QuotePreview with versions”; §15.3 states and §15.7 fix loop; no placeholder screens under the master prompt.
- **evidence:** `WorkspaceContent` dispatches `QuoteView` only when `pathname.match(/^\\/app\\/quotes\\/([^/]+)/)` succeeds (`client/src/pages/Workspace.tsx:620-621`). Exact `/app/quotes` does not match. It then reaches `GenericView` (`:601-603`), which renders a generic `PageHeader` plus an `EmptyState` saying the route is “ready for server data.” There is no `/app/quotes` entry in `routeMeta` (`:174-186`) or `navGroups` (`:145-172`).
- **exact fix:** Define the intended quotes information architecture. Either (a) make `/app/quotes` a real quote register with populated, loading, empty, error, filters, and one clear “New quote” action linking to `/app/quotes/new`, with rows linking to `/app/quotes/:id`; or (b) remove `/app/quotes` from the screen inventory and route all entry points explicitly to the builder/list that is intended. Add route metadata and a discoverable entry point if the index is part of S-05.
- **status:** `Open; current-source gap confirmed. Not a screenshot-only issue.`

### F-03 — Current QuoteView is not the required QuoteBuilder + QuotePreview/versioned quote screen

- **screenID:** `S-05`
- **severity:** `High`
- **viewport/theme:** `all current viewports/themes; static source finding`
- **rule:** Requirements §6.5 (QuoteBuilder, QuotePreview, SignatureField, PaymentSchedule); §6.4 toran at the top of quotes; §12.2 “QuoteBuilder and QuotePreview with versions”; §3.1 quote definition (version, taxes, discount, payment schedule, cancellation policy); §15.3 states.
- **evidence:** Current `QuoteView` (`client/src/pages/Workspace.tsx:574-586`) renders a “Quote lines” card, a “Build from venue data” form, a “Quote total” card, and Send/Approve actions. The source does not render a quote preview, version list/history, payment schedule, cancellation policy snapshot, acceptance/signature surface, or a family-facing preview. The current `QuoteView` also starts directly with `PageHeader`; no `Toran`/toran element is rendered at the top of this screen.
- **exact fix:** Build the required quote screen as a composed QuoteBuilder + QuotePreview: include version/status history, rate/package-derived lines, taxes and discount explanation, payment schedule, cancellation policy, family-facing preview, acceptance/signature handoff, send/approve states, and the required quote toran. Keep all final values in the DOM and add loading/empty/error/permission-limited states. Verify that the credit is below the signature block in the preview/PDF surface.
- **status:** `Open; current-source coverage gap confirmed. No runtime behavior claimed.`

### F-04 — Quote-specific Section 14 footer credit is absent from the current staff quote view

- **screenID:** `S-05`
- **severity:** `Medium`
- **viewport/theme:** `all current viewports/themes; static source finding`
- **rule:** Requirements §14.3: quotes carry “Mantapa · Design & developed by mydesignnexus” below the signature block; §14.4 contrast/focus/visibility rules; §15.3 item 14.
- **evidence:** `Credit` exists in `client/src/components/Brand.tsx`, and the staff shell places it in the sidebar (`Workspace.tsx:243`). However, the current `QuoteView` return (`Workspace.tsx:586`) contains no quote-specific `Credit`, footer, signature block, or preview footer. The current `/app/quotes` generic fallback likewise has no quote footer. A sidebar credit is not evidence of the required quote/document placement below the signature block.
- **exact fix:** Add the compact quote credit only to the quote preview/document surface, positioned below the signature block and not inside the document body; use the shared credit constant/component, keep the WhatsApp contact off quotes, and verify readable contrast and keyboard focus in both themes.
- **status:** `Open; current-source gap confirmed.`

### F-05 — Quote screen has no explicit management-settings loading/error state

- **screenID:** `S-05`
- **severity:** `Medium`
- **viewport/theme:** `all current viewports/themes; static source finding`
- **rule:** Requirements §12: every screen has loading, empty and error states; §15.3 item 12; §15.4 forms/errors.
- **evidence:** `QuoteView` requests `/management/settings` with `useQuery` (`Workspace.tsx:575`) and conditionally renders configured rate/package selectors only when `managementQuery.data` is truthy (`:586`). The component has no branch for `managementQuery.isLoading`, no `ErrorState`/retry for `managementQuery.error`, and no visible explanation when the management query fails; the explicit-line fields silently remain the fallback path.
- **exact fix:** Render a dimensionally matched loading skeleton while management settings load, an inline `ErrorState` with retry when the query fails, and a clear permission/configuration notice when rates/packages are unavailable. Preserve the explicit-line path only when that fallback is intentionally supported and label its provenance.
- **status:** `Open; current-source state gap confirmed.`

### F-06 — Quote capture/source path has no discoverable quote entry in the staff navigation

- **screenID:** `S-05`
- **severity:** `Medium`
- **viewport/theme:** `390 and 1440; light and dark; static source finding`
- **rule:** Requirements §4 staff navigation/shell; §12.2 quote workflow; §15.3 hierarchy/discoverability and §15.4 navigation.
- **evidence:** `navGroups` contains Today, Calendar, Enquiries, Holds, Bookings, Payments, Documents, Vendors, Inbox, Reports and Settings (`Workspace.tsx:145-172`), but no Quotes item. The only current source entry points found are “New quote” from the enquiries page (`Workspace.tsx:328`) and “Build a quote” from enquiry detail (`:543`), while exact `/app/quotes` is a generic fallback. This makes the route represented by the supplied audit capture undiscoverable from the shell.
- **exact fix:** If quotes are a first-class S-05 screen, add a Quotes entry to the appropriate navigation group or provide an equally prominent, documented route entry from the quote register; ensure active state, phone “More” discoverability, and permission-aware visibility. If quotes are intentionally only an enquiry sub-flow, remove `/app/quotes` from the inventory and recapture the actual builder route under its correct screen ID.
- **status:** `Open; current-source information-architecture gap confirmed.`

## Unverified / not claimed as passes

- Keyboard-only traversal, focus-visible rings, tab order, activation with Enter/Space, and disabled-control explanations.
- Screen-reader announcements, form labels as exposed in the accessibility tree, live-region behavior, and signature/preview announcements.
- Runtime loading, error, empty, populated, long-content, permission-limited, and 60-line quote states.
- 320px reflow, 360px, 768px, 1024px, 1280px, 1920px, 200% zoom, text-spacing override, and low-end Android behavior.
- Contrast/axe results for quote surfaces, exact computed font metrics, token conformance, focus contrast, touch-target sizes, overflow, and clipping in the current builder.
- Motion, GSAP timing, reduced-motion behavior, quote-total transitions, and route-change cleanup.
- Quote creation, rate-card/package arithmetic, approval threshold, send, family acceptance/signature, PDF generation, versioning, persistence, API errors, and database/tenant behavior.
- Whether the current runtime actually renders `QuoteView` successfully; no browser or application was run.

## Recapture request

The affected evidence must be recaptured after the route decision and current source are ready. At minimum capture `/app/quotes/new` and a populated `/app/quotes/:id` at `390 × 844` and `1440 × 900`, light and dark, full-page. If `/app/quotes` remains in the inventory, implement its real index and capture it too. The required §15.2 matrix also includes `360 × 740`, `768 × 1024`, `1024 × 768`, `1280 × 800`, and `1920 × 1080`, plus worst cases such as 60 quote lines, long names, Kannada/Hindi text, large rupee totals, zero items, loading, error, and permission-limited states.

## Review conclusion

The supplied captures prove a shell-only/blank quotes capture at all four supplied viewport-theme combinations, which is a critical evidence failure and blocks visual acceptance of S-05. They do **not** prove that the newer builder is still blank. Current source inspection confirms that the builder route exists but that exact `/app/quotes` remains a generic placeholder, quote-specific preview/version/signature coverage is incomplete, the quote footer credit and toran are absent from the current view, and management-settings loading/error handling is not explicit. No category not supported by these static artifacts was scored or treated as passing.
