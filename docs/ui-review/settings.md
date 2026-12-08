<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# UI review — Settings (S-12)

## Review record

| Field | Value |
|---|---|
| Screen ID | S-12 |
| Route | `/app/settings` |
| Review type | Current-work review; not final acceptance |
| Reviewer evidence | Four supplied captures read directly at original resolution; current source inspected statically |
| Captures | `settings-390-light.png`, `settings-390-dark.png`, `settings-1440-light.png`, `settings-1440-dark.png` |
| Capture dimensions | 390 × 1035 and 1440 × 1014; no geometry screening signal; no crop/tiling required |
| Source inspected | `client/src/pages/Workspace.tsx`, `client/src/styles/workspace.css`, `client/src/styles/tokens.css`, `DESIGN.md`, `docs/ROUTE_AUDIT.json` |
| Constraints observed | No browser retest, application edits, or database operations performed |

The supplied captures are materially incomplete: all four show only a mostly unstyled staff shell/navigation and an empty content area. They do not show the Settings page header, section navigation, cards, forms, values, loading state, error state, or footer boundary. The route-audit record likewise contains only shell text for Settings and explicitly says that only the 390 and 1440 matrix entries were measured; other viewports and interactive states were not measured.

The current source is newer than the captures. It now contains a `SettingsView` route with loading/error handling, a page header, five anchored sections, role-aware controls, GST step-up, rate/package creation, and team invitation. Those source changes must not be conflated with what the captures prove. Findings below identify whether they are capture-only or current-source findings.

## Verified scorecard

Scores are evidence-supported observations of the supplied screen state, not invented acceptance scores. A zero means the required settings surface was not usable/visible in the evidence; it is not a claim that every possible interaction was retested.

| Category | Verified score | Evidence basis |
|---|---:|---|
| Layout and spacing | 0/10 | The settings content region is empty in all four captures; the visible shell is not laid out as the intended staff app. |
| Alignment | 0/10 | No settings header, navigation, cards, or form alignment is visible; shell labels/icons appear in an unstyled vertical flow. |
| Hierarchy | 0/10 | No Settings title, description, section hierarchy, primary action, or active settings context is visible. |
| Components and states | 0/10 | No Settings components or populated/loading/empty/error states are visible in the captures. |
| Responsiveness | 0/10 | Both supplied viewport widths fail to show the settings surface, so responsive composition is not demonstrated. |
| Typography | null | Default-looking text is visible, but the intended settings typography cannot be evaluated from the blank captures; no typography retest was performed. |
| Colour | null | Background/theme presence is visible, but settings surfaces, semantic states, borders, and control contrast are absent. |
| Accessibility | null | Keyboard, focus, screen reader, zoom/reflow, and automated accessibility checks were not run. |
| Motion | null | Motion and reduced-motion behavior were not tested. |
| Copy | null | Settings copy is absent from the captures; current-source copy was inspected only for findings below, not accepted as a visual pass. |

## Findings

### S-12-01 — Settings surface missing from every supplied capture

- **Severity:** Critical
- **Viewport/theme:** 390 light, 390 dark, 1440 light, 1440 dark
- **Rule:** Requirements §15.3 (layout, clipping/overflow, typography, states) and §15.4 navigation/components; the capture matrix in §15.2 requires the inventory item to render at both phone and desktop widths.
- **Evidence:** Direct reads of all four supplied PNGs show the staff navigation and top/bottom shell text, followed by an empty cream/dark content field. The Settings title, description, section rail, cards, fields, Save changes action, and any API state are not present. `docs/ROUTE_AUDIT.json` entries for `settings` contain shell-only text and no heading.
- **Exact fix:** Re-capture `/app/settings` after the current route and stylesheet are working. The recapture must include the full page at 390 and 1440 in both themes, with seeded populated data, and separate captures for loading, empty, error, and permission-limited states where those inventory states are defined. Do not use the supplied blank captures as visual baselines.
- **Status:** **Capture finding — recapture requested.** This is not treated as proof that the newer `SettingsView` source is absent; no browser retest was performed.

### S-12-02 — Current source has no workspace/settings stylesheet rules

- **Severity:** Critical
- **Viewport/theme:** Source-level defect affecting light/dark and all viewports; visible in all supplied captures as an unstyled shell
- **Rule:** Requirements §6.9 single token/component source and §15.3 checks for layout, spacing, alignment, sizing, typography, colour/focus, flex/grid health, and states.
- **Evidence:** `client/src/pages/Workspace.tsx:50` imports `../styles/workspace.css`, but the current `client/src/styles/workspace.css` has only 31 lines of waitlist/event/vendor patch rules and contains no definitions for the rendered classes `.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-content`, `.ws-page-header`, `.ws-card`, `.ws-settings-layout`, `.ws-settings-nav`, `.ws-settings-sections`, `.ws-form`, or `.ws-bottom-nav`. A repository-wide static search found no alternate definitions for these classes. The screenshots visibly match an unstyled shell: labels/icons flow vertically at the page edge and the 1440 capture leaves almost the entire canvas empty.
- **Exact fix:** Restore or implement the full workspace stylesheet, using only `tokens.css` values for colour, spacing, radius, shadows, type, and control heights. Define the desktop 12-column/max-width content layout, sidebar/top bar, cards/forms, settings rail and stacked mobile layout, focus-visible treatment, and phone bottom navigation; add responsive rules for 360–1920 px and both themes. Run the design lint/build and request fresh captures after the fix.
- **Status:** **Open — current-source defect.** This is a static source finding, not an application retest.

### S-12-03 — Settings implementation omits required venue-settings categories

- **Severity:** High
- **Viewport/theme:** Current source; affects all viewports/themes
- **Rule:** Requirements §4 route definition (`/app/settings` must cover halls, slots, muhurtham days, rate cards, packages, policies, GST, series, team) and §9.7 GST/document settings; §15.1 requires every route/tab/state in the inventory.
- **Evidence:** Current `SettingsView` (`client/src/pages/Workspace.tsx:500–513`) renders only five sections: Venue profile, Calendar rules, Rate cards & packages, GST & documents, and Team & access. Venue profile only displays hall/slot counts. There are no current UI sections or controls for hall combinations/details, slot setup/cleanup buffers, muhurtham-day management/import, cancellation policies, or document series. The source also has no settings-nav anchors for those categories.
- **Exact fix:** Add explicit sections or documented subroutes for halls/combinations, slots and buffers, muhurtham days, cancellation policies, and document series, with the relevant management API controls, role permissions, loading/empty/error states, and persistence feedback. Update the screen inventory and recapture the complete long settings page.
- **Status:** **Open — current-source coverage gap.** Not a capture-only issue.

### S-12-04 — Accountant is granted calendar/settings write access in current source

- **Severity:** High
- **Viewport/theme:** Current source; affects all viewports/themes and direct navigation
- **Rule:** Requirements §3.2 roles/permissions: venue, halls, slots, rate cards, policies, and team are owner/manager areas; accountant is allowed GST settings and documents, not calendar-rule editing. §3.2 also requires controls a role cannot use to be hidden or disabled with an explanation.
- **Evidence:** `SettingsView` line 503 defines `canEdit = role === "owner" || role === "manager" || role === "accountant"`; line 513 uses `canEdit` to show Save changes and make Hold duration and Discount limit editable. The sidebar hides `/app/settings` for accountants at lines 232–234, but direct route rendering still passes the accountant role to `SettingsView`; hiding one navigation link is not a sufficient authorization/UI guard.
- **Exact fix:** Split permissions: `canEditCalendar = owner || manager`, `canEditGst = owner || accountant`, and derive `canSave` from the actual changed areas. Make calendar rules read-only or hidden for accountants with an adjacent explanation; keep GST editable with step-up. Enforce the same rule server-side and show a role-limited notice on direct access.
- **Status:** **Open — current-source permission defect.** No role interaction was retested.

### S-12-05 — Settings form draft is initialized before management data arrives

- **Severity:** High
- **Viewport/theme:** Current source; affects populated settings in all viewports/themes
- **Rule:** Requirements §15.3 stability/state checks and §16.3 persistence/read-back; settings must display the server-backed values rather than silently replacing them with defaults.
- **Evidence:** `SettingsView` calls `useQuery` at line 501, then initializes `form` and `savedGst` at lines 504–505 from `management.settings`/`management.gst`. On the first render `managementQuery.data` is undefined; the component returns its loading branch at line 511, but there is no `useEffect` or reset when the query later resolves. The draft can therefore remain at defaults (`48` hours, `5` percent, blank GST values) instead of the returned management settings; saving can write those stale defaults.
- **Exact fix:** After a successful management query, normalize the response into one settings draft and reset `form` and `savedGst` once per venue/settings revision; alternatively derive the initial draft from query data in a child mounted only after loading. Preserve unsaved edits on refetch, surface a dirty/conflict state, and verify read-back after save before recapture.
- **Status:** **Open — current-source data/state defect.** Static finding; not retested in the app.

### S-12-06 — Settings section rail hardcodes the active item

- **Severity:** Medium
- **Viewport/theme:** Current source; affects all viewports/themes
- **Rule:** Requirements §15.3 alignment/hierarchy and §15.4 navigation: clear active states and consistent navigation.
- **Evidence:** In `SettingsView` line 513, the `Venue profile` anchor always has `className="active"`; the other four anchors have no active-state logic. Clicking `#calendar`, `#rates`, `#gst`, or `#team` cannot update the active indicator.
- **Exact fix:** Track the current hash/section with an accessible `aria-current="location"` state, or use an IntersectionObserver tied to the section IDs and update the active link as the user scrolls. Ensure the mobile version remains reachable and does not obscure the focused section.
- **Status:** **Open — current-source navigation polish/IA defect.**

### S-12-07 — Empty-state coverage is incomplete for settings collections

- **Severity:** Medium
- **Viewport/theme:** Current source; affects populated/zero-data states in all viewports/themes
- **Rule:** Requirements §15.3 states: loading, empty, error and long-content versions must exist; §15.4 requires every empty state to have an illustration/mark, one sentence, and one action.
- **Evidence:** Rates/packages have an explicit `EmptyState` when both arrays are empty, but the Venue profile only renders `0 configured` for halls/slots, and Team & access only renders `0 returned` for an empty team. There is no empty-state action for those collections. The supplied captures cannot verify any populated or empty settings state because their content area is blank.
- **Exact fix:** Render collection-specific `EmptyState` components for halls, slots, and team (and for each newly added settings category), with role-appropriate actions such as Add hall, Add slot, or Invite member; include explanatory copy and maintain a readable zero state for view-only roles.
- **Status:** **Open — current-source state gap; recapture required after implementation.**

### S-12-08 — Settings rail lacks an explicit accessible navigation name/current location

- **Severity:** Medium
- **Viewport/theme:** Current source; affects all viewports/themes
- **Rule:** Requirements §15.3 colour/focus and §15.4 navigation/accessibility; §15.6 keyboard and screen-reader passes.
- **Evidence:** The settings rail is a bare `<aside className="ws-settings-nav">` with anchors and one visual `active` class at line 513. It has no `aria-label`/heading association and no `aria-current`; the source provides no evidence that the active section is announced to assistive technology.
- **Exact fix:** Give the rail an accessible name (for example `aria-label="Settings sections"`), expose the current section with `aria-current="location"`, keep visible focus styling, and ensure heading/anchor relationships remain valid when sections are entered by keyboard or hash navigation.
- **Status:** **Open — current-source accessibility gap.** Keyboard and screen-reader behavior remain unverified.

## Verified positives and boundaries

- The current source routes `/app/settings` to a dedicated `SettingsView` (`Workspace.tsx:619`) and includes explicit management loading and error branches (`Workspace.tsx:511–512`); this is a source observation, not a visual pass.
- The source includes the required GST honesty note and fresh-password step-up copy in the GST section/dialog. This does not verify the rendered contrast, wrapping, focus order, or API behavior.
- The app shell source includes the `Credit` component, and the supplied captures visibly show the mydesignnexus credit in the sidebar. The settings capture does not establish contact behavior, and the app-shell contact requirement is handled separately from this screen.
- Source tokens declare the required light/dark palette and type scales in `client/src/styles/tokens.css`, but token declarations alone do not prove that the unstyled workspace classes consume them.

## Explicitly unverified / recapture matrix

The following were not tested and must not be counted as passes:

- Keyboard-only traversal, focus order/ring visibility, Escape behavior, hash navigation, and screen-reader announcements.
- Reduced-motion behavior, motion timing, route transitions, and Save/loading animation.
- Populated, loading, empty, error, long-content, permission-limited, dirty-form, failed-save, GST step-up, and server-conflict states.
- 360 × 740, 768 × 1024, 1024 × 768, 1280 × 800, and 1920 × 1080 captures; 200% zoom; 320 px reflow; text-spacing override; low-end Android/slow 4G/offline behavior.
- Contrast/axe results, touch-target measurements, overflow/clip detection, CLS, and performance.
- Source/API persistence, server authorization, and cross-venue isolation.

## Required next capture

After fixing the open current-source issues, re-capture S-12 at 390 and 1440 in light and dark, plus the missing Section 15 matrix widths. Use seeded populated settings and separately capture loading, empty, error, and role-limited views. Verify that the full Settings page shows its title/action, section rail, all required settings categories, cards/forms, explicit collection empty states, GST note, save/step-up feedback, and the app-shell credit without overflow or focus obstruction.
