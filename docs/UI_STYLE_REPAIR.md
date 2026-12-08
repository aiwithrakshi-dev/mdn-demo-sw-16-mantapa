/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

# Mantapa UI style repair

## What changed

The systemic presentation gap was isolated to the active stylesheet boundary: newer staff JSX emitted a broad `ws-*` surface while the current `workspace.css` retained only connected-control additions. This repair adds three token-driven layers without changing TSX, data behavior, or domain-control code:

- `client/src/styles/workspace-base.css` restores the staff shell, sidebar, account menu, top bar/search, page headers, cards, KPI tiles, tables, pipeline, inbox, reports, settings, activity/about/design-system patterns, forms, dialogs, loading/error/empty/success states, focus treatment, and the responsive drawer plus fixed phone bottom navigation.
- `client/src/styles/portals.css` adds family and vendor portal framing, quote/payment/document/timeline/vendor surfaces, loading/error states, public venue hero/halls/enquiry layouts, and form/button treatment. It intentionally does not add a floating contact button; the existing page actions remain the contact path.
- `client/src/styles/calendar.css` adds shared month, compact/mobile, week, and year calendar presentation, status chips, legends, selected-day notes, and touch-sized controls for the `Calendar.tsx` classes (`mantapa-calendar`, `calendar-*`).

All three files use the existing scales and theme values from `tokens.css` (`--bg`, `--surface`, `--surface-2`, `--line`, semantic colors, font families, text sizes, spacing, radii, and shadows). They do not redefine the global token scale. Light and `.dark` theme values therefore continue to come from the existing token source. No gradients, glass effects, neon colors, database operations, browser operations, or service changes were used.

## Required parent imports

The staff base layer must be imported before the existing domain stylesheet so the connected-control rules remain available and can refine the foundation:

```css
import "../styles/workspace-base.css";
import "../styles/workspace.css";
```

The portal/public and shared calendar layers should be imported after the token/global layer and alongside the existing workspace import path used by the parent integration. A safe order is:

```css
import "../styles/workspace-base.css";
import "../styles/workspace.css";
import "../styles/calendar.css";
import "../styles/portals.css";
```

`calendar-a11y.css` can remain after `calendar.css`; its narrow focus and compact text rules are compatible with the new calendar foundation.

## Coverage checked against current source

The selector inventory was checked against the current `Workspace.tsx`, `Portals.tsx`, and `components/Calendar.tsx` markup. Coverage includes the classes emitted by the staff shell (`ws-app`, `ws-sidebar`, `ws-main`, `ws-topbar`, `ws-content`, `ws-bottom-nav`, `ws-scrim`, `ws-account-menu`), shared primitives (`ws-card`, `ws-button`, `ws-status`, `ws-form*`, `ws-overlay`, `ws-dialog`, `ws-empty`, `ws-error`, skeletons), and route families for calendar, pipeline/list tables, inbox, reports, settings, activity, about, and design-system specimens. Existing connected-control selectors in `workspace.css` (waitlist, event records, vendor ledger, accounting/cancellation forms, document download, and row actions) were intentionally left in place rather than duplicated here.

Portal coverage follows the current `Portals.tsx` classes: `portal-page`, header/footer/main/grid/stack/card/heading, Toran, quote/payment/document/timeline/vendor/help/request/loading/error patterns, plus the public page/header/hero/halls/enquiry/success surfaces. Calendar coverage follows the current shared component and its current `calendar-a11y.css` companion; no speculative alternate class names were introduced.

## Responsive intent

The repaired shell uses a persistent sidebar on larger screens, an off-canvas drawer with scrim on phone widths, and a fixed five-item bottom navigation with safe-area padding. Primary interactive controls are at least 40px in the desktop shell and 44px for phone navigation/calendar controls. Content reflows at approximately 1024px, 760px, 480px, and 420px, while the calendar keeps its equal seven-track grid and the staff week view remains horizontally scrollable instead of collapsing labels into unreadable text. Portal/public layouts move from two columns to one and preserve full-width form actions on narrow screens.

## Verification boundary

This change is a stylesheet repair, not a runtime acceptance claim. I inspected current class emission and existing token/domain styles, but did not run a browser recapture, seed data, API/database operation, keyboard-only traversal, screen-reader pass, axe rerun, contrast measurement, seven-viewport matrix, 320px reflow, 200% zoom, text-spacing override, or mutation/concurrency verification. The audit's source-level gaps remain open where they require TSX or behavior changes: the public availability chat is still absent; calendar hold countdown text, week-range correctness, and some semantics require component work; quote builder coverage, payment reversal/bounced states, report aggregation/role boundaries, settings completeness, inbox selection synchronization, and table-row keyboard semantics are not claimed solved by CSS. The current source also still uses a `#more` mobile navigation action that opens the sidebar rather than a dedicated separate More sheet; this repair styles the existing drawer behavior without inventing a new interaction.
