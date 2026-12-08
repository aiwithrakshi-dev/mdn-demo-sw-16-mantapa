<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->

# S-10 · Inbox UI review

**Review type:** Current-work review, not final acceptance  
**Screen:** `/app/inbox`  
**Screen ID:** `S-10`  
**Reviewed:** 2026-12-04  
**Evidence reviewed:** `inbox-390-light.png`, `inbox-390-dark.png`, `inbox-1440-light.png`, `inbox-1440-dark.png`; `docs/ROUTE_AUDIT.json`; current `client/src/pages/Workspace.tsx`, `client/src/styles/workspace.css`, `client/src/index.css`; `docs/SCREEN_INVENTORY.md`; Requirements Sections 6, 14 and 15.

## Executive summary

The four supplied captures are legible and did not require crops or tiles. They show the staff shell as a raw, unstyled vertical flow at the left edge and a blank remainder of the viewport. No inbox page header, thread list, selected conversation, message history, simulator label, assistant hand-off details, reply composer, or empty-state illustration is visible at either viewport or theme. This blocks the primary inbox task in the supplied evidence.

The source is newer than the captures. Current `Workspace.tsx` (lines 459–467) now defines an inbox with thread selection, message rendering, a role-gated reply form, loading-independent empty/no-selection states, and `POST /inbox/:id/reply`; those newer surfaces are absent from the captures and must be recaptured. However, current `workspace.css` contains only waitlist/event/vendor/accounting rules and no definitions for the staff shell or inbox classes (`ws-app`, `ws-sidebar`, `ws-main`, `ws-page-header`, `ws-inbox`, `ws-thread-list`, `ws-thread-panel`, `ws-messages`, `ws-composer`, etc.). That source evidence indicates the unstyled result is not merely a screenshot-era observation and needs a styling fix before recapture.

`ROUTE_AUDIT.json` reports no overflow/errors for S-10 at 390/1440 light/dark, but its extracted text is generic shell text and does not prove the inbox body rendered. The audit matrix itself says only 390 and 1440 were measured. No keyboard, screen-reader, motion, loading, populated, long-content, permission-limited, 320 px/200% zoom, offline, slow-4G, or other required viewport/state pass was performed here.

## Verified scorecard

Scores are only given where the supplied captures or current source provide direct evidence. They are not final acceptance scores.

| Category | Score / 10 | Evidence basis |
|---|---:|---|
| Layout and spacing | 1 | All four captures show content beginning at x=0 in a raw vertical flow; the expected page padding, header-to-content gap, two-pane inbox layout, cards, and spacing hierarchy are absent. |
| Alignment | 1 | Shell labels/icons are stacked in document flow rather than aligned as a sidebar/top bar/content grid; the 1440 captures leave the large content area empty. |
| Hierarchy | 1 | The page title and inbox task hierarchy are not visible; only shell navigation, search, New enquiry, and mobile navigation text appear. |
| Typography | 1 | Capture text appears as unstyled/default-sized inline flow; no visible h1/page-header treatment, card type scale, or inbox message typography. Current source imports the required fonts globally, but the captured rendering does not evidence the intended component styles. |
| Colour | 2 | Light/dark backgrounds broadly resemble the required `--bg` tokens and the dark capture is visibly distinct, but no inbox surfaces, status fills, message bubbles, focus colours, or contrast checks are evidenced. |
| Components and states | 0 | No thread list, conversation panel, message state, assistant hand-off, simulator label, composer, populated/empty state, or error state is visible in any supplied capture. |
| Responsiveness | 1 | Both 390 and 1440 captures show the same unstyled shell behavior; the intended mobile bottom bar and desktop shell/content behavior cannot be verified. The route audit only confirms no measured overflow. |
| Accessibility | null | Keyboard-only, focus-visible, screen reader, target-size, reflow, and text-spacing passes were not tested. |
| Motion | null | No motion or reduced-motion behavior was tested; no inbox transition/feedback is visible in static captures. |
| Copy | 1 | Visible shell copy includes `Inbox0` (zero count glued to the label), `MStaff memberOwner` (role text glued to the name), and an unlabelled ellipsis control; inbox-specific copy is absent. Current source has newer copy for the search placeholder, so that capture text is not treated as current. |

**Lowest verified score:** `0/10` (components and states).  
**Verified Critical/High/Medium findings:** `6` (1 Critical, 3 High, 2 Medium; one Medium is a source-only finding not visually retested).  
**Unverified:** keyboard/focus, screen reader announcements, motion/reduced motion, loading, populated, empty, error, long content, permission-limited states, 360/768/1024/1280/1920 viewports, 320 px reflow, 200% zoom, text-spacing override, offline/slow 4G/low-end device, and actual API/database-backed inbox behavior.

## Findings

### S-10-F01 — Critical — Inbox task surface is absent from all supplied captures

- **Severity:** Critical (blocks the primary screen task)
- **Viewport/theme:** 390×1035 light; 390×1035 dark; 1440×1014 light; 1440×1014 dark
- **Rule:** Requirements 6.5 (Inbox/WhatsAppThread/AssistantAnswer components); 15.3 states and layout; 15.7 Critical = blocks a task or breaks layout.
- **Evidence:** In every capture, the visible content ends after the shell/navigation flow and the remaining viewport is blank. There is no `Inbox` page header/description, `WhatsApp simulator` thread list, selected thread, messages, assistant facts/hand-off, composer, or empty state. The supplied route-audit text likewise contains only generic shell text and no inbox-specific body text.
- **Exact fix:** Render the current `InboxView` into a styled two-pane inbox surface: page header; thread list with selected state and readable preview/date; conversation header with simulator/hand-off status; message history; role-safe reply composer or review-only notice; and explicit empty/no-selection/error/loading states. Ensure the content is present in the DOM before capture and recapture all four required S-10 baselines.
- **Status:** **Open; recapture required.** Current source is newer: `Workspace.tsx:459–467` now has the above view logic, so the captures are stale relative to source. Do not mark fixed until a new visual capture proves it.

### S-10-F02 — High — Staff shell and inbox render as unstyled document flow

- **Severity:** High (obvious layout/design-system failure)
- **Viewport/theme:** 390 light/dark and 1440 light/dark
- **Rule:** Requirements 6.4 page padding/grid/controls; 6.9 token enforcement; 15.3 spacing, alignment, sizing, typography, flex/grid health; 15.4 navigation/cards.
- **Evidence:** The screenshots show icons and labels stacked one after another at the left edge with no sidebar width, top bar, cards, borders, control sizing, gaps, or content grid. The 1440 captures expose a large blank area rather than a max-width working surface. Current `client/src/styles/workspace.css` has only 31 lines of waitlist/event/vendor/accounting rules and no selectors for `ws-app`, `ws-sidebar`, `ws-main`, `ws-topbar`, `ws-page-header`, `ws-inbox`, `ws-thread-list`, `ws-thread-panel`, `ws-messages`, or `ws-composer`.
- **Exact fix:** Add the missing token-backed staff-shell and inbox CSS (or restore the intended stylesheet) with desktop sidebar/topbar/content grid, 24 px desktop/16 px phone page padding, 12-column/max-1440 layout, 16 px card padding, 8 px card radius, 40/44/48 px controls as appropriate, readable message spacing, and responsive collapse rules. Remove literal/non-token values except where allowed by the design-system enforcement.
- **Status:** **Open in current source; source fix plus recapture required.** The missing selectors are source-confirmed, while the visual failure is capture-confirmed.

### S-10-F03 — High — Mobile and desktop navigation modes are not styled or separated

- **Severity:** High (responsive layout failure and likely interaction confusion)
- **Viewport/theme:** 390 light and dark; desktop comparison at 1440 light and dark
- **Rule:** Requirements 4 shell behavior (collapsible sidebar and phone bottom bar); 6.4 responsive layout/touch targets; 15.3 overflow/overlap/alignment/sizing; 15.6 320 px reflow/manual device pass.
- **Evidence:** At 390 px the full desktop-style sidebar content is followed by the phone navigation labels (`Today`, `Calendar`, `Enquiries`, `Inbox`, `More`) in the same visible vertical document flow. At 1440 px the same raw sequence remains at the left with no visible desktop shell/content separation. Current source always renders both `Sidebar` and `.ws-bottom-nav` (`Workspace.tsx:264–272`), but current CSS has no rules that establish the desktop/mobile display model.
- **Exact fix:** Define the desktop shell grid and hide `.ws-bottom-nav` above the mobile breakpoint; at phone widths hide the persistent desktop sidebar until `.is-open`, keep the bottom bar fixed above the safe area with 44 px targets, and ensure the open drawer/scrim does not cover focused content. Verify at 360×740, 390×844, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080, 320 px reflow, and 200% zoom.
- **Status:** **Open in current source; recapture required.** No browser interaction was performed, so drawer/focus behavior remains unverified.

### S-10-F04 — High — Required inbox information hierarchy and simulator labeling are not visible

- **Severity:** High (workflow comprehension failure)
- **Viewport/theme:** 390/1440 light and dark
- **Rule:** Requirements 6.5 (`WhatsAppThread`, `AssistantAnswer`); 15.3 hierarchy, typography, and simulated-label requirement; 15.4 navigation/empty states.
- **Evidence:** Captures show no distinction between thread list and conversation, no selected-thread affordance, no family/venue message direction, no assistant facts, no hand-off state, and no explicit “simulator” label in the inbox body. The route requirement calls for “WhatsApp simulator threads and assistant hand-offs” (`Workspace.tsx:183` route metadata), but that content is not visible in any capture.
- **Exact fix:** Give the inbox a clear two-pane hierarchy: “Inbox” h1 and description; “WhatsApp simulator” list heading and thread count; selected row styling; conversation heading with contact and status; message bubbles with direction and timestamp; explicit simulator badge; assistant facts/hand-off block when present; and a visible review-only notice for roles that cannot reply. Add accessible names and state text, not colour alone.
- **Status:** **Open; source is newer than captures.** Current JSX contains some of these elements, but their final visual hierarchy and accessibility are not proven until styled recapture.

### S-10-F05 — Medium — Navigation/count/account copy is ambiguous in the captured shell

- **Severity:** Medium (copy/polish and status clarity)
- **Viewport/theme:** 390/1440 light and dark
- **Rule:** Requirements 6.3 sentence-case copy; 6.5 status/readability; 14.4 readable/evenly spaced credit; 15.3 copy and typography.
- **Evidence:** Captures visibly show `Inbox0`, `MStaff memberOwner`, and an ellipsis with no visible label. `Inbox0` reads as a glued zero rather than a meaningful unread count; the role/name string is not spaced; the ellipsis has no visible purpose. The credit line is visible in the sidebar, but the screenshot gives no evidence that its links/focus states meet Section 14.4.
- **Exact fix:** Render the unread count only when non-zero or give it an explicit accessible label such as “0 unread”; add spacing/semantic grouping between avatar, name, and role; give the account trigger an accessible name and visible menu state; keep the credit at body-sm/ink-2 with keyboard focus and 4.5:1 contrast in both themes. Source check: `Workspace.tsx:242` currently hard-codes the Inbox badge to `0`, so this part is not only a stale-capture concern.
- **Status:** **Open in current source for the hard-coded zero badge; capture-era spacing issue should be rechecked after shell styles are restored.**

### S-10-F06 — Medium — Selected thread can remain stale after a successful reply (source-only, not visually tested)

- **Severity:** Medium (state feedback risk in the core reply flow)
- **Viewport/theme:** Not evidenced by supplied captures; applies to current source behavior in all themes/viewports
- **Rule:** Requirements 5.2 enquiry-to-answer/inbox flow; 6.5 interactive loading/success states; 15.3 stability/states; 15.7 evidence-based fix loop.
- **Evidence:** Current `InboxView` initializes `selected` once from `(data.threads || [])[0]` (`Workspace.tsx:461`). The reply mutation invalidates `bootstrap` on success (`Workspace.tsx:464`) but does not reconcile `selected` with the refreshed thread object. The message list is read from `selected.messages` (`Workspace.tsx:466`), so a newly stored outbound message may not appear until the user selects another thread and selects back. This is a static source finding, not a browser retest.
- **Exact fix:** Track the selected thread ID separately and derive the selected object from current `data.threads`, or synchronize `selected` in an effect after bootstrap refresh. Preserve selection when the thread remains and fall back to the first available thread when it is removed. Show an in-place sending/success/error state without losing context.
- **Status:** **Open source finding; not verified interactively.** Include in the next inbox state recapture/test pass.

## Source-vs-capture reconciliation

- **Capture-era facts:** The four PNGs show a blank/unstyled inbox body and raw shell flow at 390/1440 in both themes. These are confirmed visual findings from the supplied files.
- **Current-source changes:** `InboxView` now has selected threads, messages, role-gated reply, empty/no-selection copy, and `/inbox/:id/reply`; the search placeholder is also newer than the captured placeholder. These source additions are not visible in the old PNGs and must not be called absent from current code.
- **Current-source risks:** `workspace.css` still lacks the shell/inbox selectors, `Inbox` currently hard-codes a `0` badge, and the selected-thread object is not synchronized after reply refresh. These are current-source observations and should be fixed or explicitly verified before recapture.
- **Automated audit boundary:** `ROUTE_AUDIT.json` confirms only that the 390/1440 route visits reported no measured overflow/errors and that the credit was present. Its generic shell text does not validate the inbox body, visual hierarchy, state coverage, accessibility, or motion.

## Required next evidence

1. Restore/apply the token-backed staff shell and inbox styles, then recapture S-10 at 390×844 and 1440×900 in light and dark; the supplied images are 390×1035 and 1440×1014, so the next baseline should follow the Section 15.2 viewport sizes.
2. Capture populated, empty, no-selection, loading, error, long-message, hand-off, and review-only role states. Include owner, manager, front desk, and a review-only role where the UI is intentionally restricted.
3. Run the required keyboard/focus-visible, screen-reader, 320 px/200% reflow, text-spacing, reduced-motion, offline/slow-network, and low-end-device checks. Treat all as unverified until executed.
4. Re-run the route audit and retain annotated before/after evidence for the Critical/High/Medium fixes. Do not treat the current no-overflow result as visual acceptance.
