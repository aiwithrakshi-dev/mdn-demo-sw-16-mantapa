<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# S-07 — Payments screen review

**Review type:** Current-work UI review; not final acceptance  
**Route:** `/app/payments`  
**Screen ID:** `S-07`  
**Review date:** 2026-12-04  
**Reviewer evidence:** `docs/screenshots/routes/payments-390-light.png`, `payments-390-dark.png`, `payments-1440-light.png`, `payments-1440-dark.png`; current source in `client/src/pages/Workspace.tsx`, `client/src/index.css`, `client/src/styles/tokens.css`, `client/src/styles/workspace.css`  
**Requirements read:** Sections 6, 14 and 15 of `docs/REQUIREMENTS.md`; `docs/SCREEN_INVENTORY.md` and `docs/ROUTE_AUDIT.json`  
**Capture matrix actually available:** 390 × 1035 and 1440 × 1014, light and dark. The files are not the full Section 15 matrix.  
**Credit:** Design & developed by mydesignnexus — https://www.mydesignnexus.in/

## Compact structured result

```yaml
id: S-07
route: /app/payments
criticalHighMedium: 3
lowestVerifiedScore: 1
reportPath: /home/ubuntu/mantapa/docs/ui-review/payments.md
current_work_review: true
final_acceptance: false
screenshot_capture_status: stale_and_requires_recapture
source_typecheck: passed_without_output_from_pnpm_run_check
```

`criticalHighMedium` counts the three confirmed Critical/High/Medium findings below, including findings whose status is recapture requested rather than current-open. It is not a release gate result.

## Scope and evidence handling

The four supplied screenshots were read at original resolution with the special-image decision rule. They are 390 × 1035 and 1440 × 1014, so they do not need tiling for this review; the requested content is visible enough to establish the broad failure. No crop was needed. The images show a very sparse, browser-default-looking staff shell and no Payments page content at all. Because the source file is newer than the captures (`Workspace.tsx` timestamp 14:42:06 UTC; captures 14:40:57–14:41:06 UTC), the screenshot result is recorded as historical evidence and a recapture request, not automatically as the current rendered result.

The current source does contain a Payments implementation: `routeMeta["/app/payments"]` defines the Accounts eyebrow, Payments title and statement-verification description; `DataTableView` defines a searchable payment table; `PaymentDialog` defines role-gated recording; and `DataRow` renders amount, received date, mode, reference, status and a verification action. However, the current source imports `client/src/styles/workspace.css`, whose 31 lines do not define the `ws-*` shell, page-header, toolbar, table, button, status or empty-state selectors used by this route. `client/src/index.css` also has no such selectors. This source gap is reported separately and was not browser-retested.

`pnpm run check` completed successfully. No browser, app interaction, database operation or application edit was performed for this review.

## Verified scorecard

Scores are only provided where the supplied screenshots or static source evidence support a judgement. They are not target scores and are not a final acceptance grade.

| Category | Verified score | Evidence basis | Limitation |
|---|---:|---|---|
| Layout and spacing | 1/10 | All four captures leave the main content region empty and render the shell as an unstyled vertical flow rather than a payment page. | Historical captures; current rendering still needs recapture. |
| Alignment | 1/10 | Visible shell labels/icons are stacked as separate browser-flow rows; no payment header, toolbar, card or table alignment is visible. | Payment content is absent in captures. |
| Hierarchy | 1/10 | No Payments heading, description, search, record-payment action, table or empty state is visible in any capture. | Source now defines intended hierarchy, but it was not rendered in the supplied evidence. |
| Typography | 1/10 | Visible text uses a browser-default-looking presentation rather than the Section 6 Fraunces/Manrope/IBM Plex Mono hierarchy; no payment amount/reference typography is shown. | Source font tokens exist; screenshot recapture is needed to verify application. |
| Colour | null | The light and dark backgrounds visibly differ and are broadly consistent with the paper/dark theme concept, but payment surfaces, state colours and contrast cannot be judged because the route content is absent. | Unverified beyond the visible shell backgrounds. |
| Components and states | 1/10 | No payment table, status pill, verification action, record-payment dialog, loading, empty or error state appears in the captures. | Static source now includes some of these components; interactive states were not tested. |
| Responsiveness | 1/10 | Both measured widths show the same non-composed flow; no responsive payment layout is evidenced. | Only 390 and 1440 are available; no 360/768/1024/1280/1920 evidence. |
| Accessibility | null | No keyboard, screen reader, focus, zoom, text-spacing or reflow pass was run. | Screenshot text alone cannot establish accessibility. |
| Motion | null | No motion or reduced-motion state was tested. | Do not treat absence of visible motion in a static capture as a pass. |
| Copy | null | The payment copy is not visible in the captures; source copy exists but was not rendered or interaction-tested. | Need recapture and state review. |

## Confirmed findings

### PAY-01 — Payments route content is absent in all supplied captures

- **screenID:** `S-07`
- **severity:** `Critical`
- **viewport/theme:** 390 × 1035 light; 390 × 1035 dark; 1440 × 1014 light; 1440 × 1014 dark
- **rule:** REQUIREMENTS §15.3 (the route must render its layout and states; no clipped/blank task surface); §15.4 (clear page hierarchy and usable tables/cards); §15.7 (Critical finding blocks a task or breaks layout)
- **evidence:** Each supplied payment screenshot shows the shell text/icons beginning at the top-left, then the search/new-enquiry/mobile-navigation fragments, but no `Payments` page heading, statement description, payment rows, search field for payments, record-payment control, empty state or error state. `ROUTE_AUDIT.json` records no overflow or console errors, but also records `heading: []`; its text is shell-only.
- **exact fix:** Re-run the payment route capture after the current route/source changes. The resulting frame must visibly include the Payments page header, statement-verification description, role-appropriate `Record payment` action, payment table or intentional empty state, and the page toolbar/content region at all required viewports/themes. If the blank content persists, fix the route render/data loading before recapturing.
- **status:** `Recapture requested — historical screenshot defect; do not use these four files as current visual acceptance evidence.`

### PAY-02 — Current source has no loaded stylesheet definitions for the payment/staff workspace classes

- **screenID:** `S-07`
- **severity:** `High`
- **viewport/theme:** Current source; affects light/dark and all viewports; screenshot correlation at 390/1440 light/dark
- **rule:** REQUIREMENTS §6.9 (single token/component source and design conformance); §15.3.1–7 (overflow/spacing/alignment/sizing/typography); §15.5 (score the rendered screen against the design system)
- **evidence:** `client/src/pages/Workspace.tsx:50` imports `../styles/workspace.css`. The current `client/src/styles/workspace.css` contains only 31 lines of waitlist/event/vendor/accounting additions and does not define `.ws-app`, `.ws-sidebar`, `.ws-main`, `.ws-content`, `.ws-topbar`, `.ws-page-header`, `.ws-toolbar`, `.ws-table`, `.ws-table-card`, `.ws-button`, `.ws-status` or `.ws-empty`, all used by the current workspace/payment implementation. `client/src/index.css` contains no matching `ws-*` definitions. The screenshot appearance is consistent with these missing definitions, but no browser retest was performed.
- **exact fix:** Restore or add the complete token-driven workspace stylesheet and ensure it is imported exactly once by the staff route. Define the shell, page header, content grid, toolbar/search, table/card, buttons, status pills, empty/error/loading states, dialog and mobile bottom navigation using Section 6 tokens and documented breakpoints. Then run the UI audit and recapture S-07 in both themes.
- **status:** `Open in current source; browser confirmation and post-fix recapture required.`

### PAY-03 — Payment table action column is unnamed and reversal/bounced states are not represented in the current route UI

- **screenID:** `S-07`
- **severity:** `Medium`
- **viewport/theme:** Current source; all viewports/themes; not visible in the supplied captures because the table is absent
- **rule:** REQUIREMENTS §6.5 (every interactive component and payment state); §15.3.6, §15.3.12 and §15.3.13 (sizing, states, money/state handling); §16.6–7 (payment verification, bounced cheque reversal and money/document flow)
- **evidence:** `client/src/pages/Workspace.tsx:410` configures payment columns as `Payment`, `Received on`, `Mode`, `Reference`, `Status`, followed by an empty `<th />` at line 416. `DataRow` line 437 renders a `Verify` button only when the status string is `to_verify`; every other status renders only a chevron. There is no visible action-column label, no role-gated reverse/bounced-payment control, no reversal reason/reference UI, and no explicit bounced/reversed state treatment on this screen. The backend supports `to_verify` and `verified` and has reversal logic, so the UI gap should not be hidden by treating all non-pending rows as passive.
- **exact fix:** Give the final column an accessible `Actions` header (or visually hidden equivalent with `scope="col"`). Add a role-gated, confirmed `Reverse payment` action for eligible verified records with reason/reference fields and append-only wording; render `Bounced`/`Reversed` statuses distinctly and preserve the original record. Confirm the accountant/owner/front-desk permission model against Section 3.2, then capture verification, reversal, loading and error states.
- **status:** `Open in current source; interaction and permission behavior unverified.`

## Source-supported positives (not passes)

- The route metadata uses the intended accounts framing: `Payments` and “Money received by the venue, verified against its own statement.” This is aligned with Section 3.1’s “payment on record” boundary and avoids implying that Mantapa moves money.
- The record-payment dialog copy explicitly says the venue already received the money, Mantapa never moves funds, and the accountant verifies against the statement. This is directionally compliant with Sections 1.6 and 14, but the dialog was not opened or tested.
- The payment amount formatter uses the rupee sign and `en-IN` grouping in `Workspace.tsx:98–101`; the payment row uses that formatter. This is source evidence only, not a visual pass.
- The source includes role gates for recording (`owner`, `manager`, `front desk`, `accountant`) and verification (`owner`, `accountant`). The role behavior, hidden/disabled explanation and server response were not tested.
- The shell includes the `Credit` component in the sidebar. The supplied captures visibly show the mydesignnexus credit line, but do not establish contrast, link semantics, collapsed-sidebar behavior or the phone More sheet.

## Unverified coverage — do not treat as passes

- 360 × 740, 768 × 1024, 1024 × 768, 1280 × 800 and 1920 × 1080; 320 px reflow; 200% zoom; text-spacing override.
- Populated table with realistic amounts, Indian grouping, long names/references, many rows, sticky headers, row truncation/tooltips and horizontal-scroll behavior on phones.
- Loading/skeleton, empty, API error, slow network, offline, stale data and retry states.
- Record-payment dialog at phone and desktop widths, labels/helper/error text, validation, focus trap, initial focus, Escape/close, submit loading width and post-submit confirmation.
- Verification action, permission-limited owner/accountant/front-desk views, server errors, duplicate submissions and idempotency behavior.
- Bounced cheque, reversed payment, refund/document linkage, and reversal confirmation/state presentation.
- Keyboard-only order and visible focus rings; screen-reader table headers/status/action announcements; accessible names for icons and the unnamed action column.
- Reduced-motion behavior, transitions, status animations and 60 fps performance.
- Contrast ratios for every payment surface/status in both themes; only broad background theme separation is visible in the captures.
- Data persistence, tenant isolation, role authorization and database/API execution. This review did not perform DB operations or feature execution tests.

## Recapture request

After resolving PAY-02 and PAY-03 (or explicitly documenting why PAY-03 belongs to another surface), recapture `/app/payments` with seeded populated data at 360 × 740, 390 × 844, 768 × 1024, 1024 × 768, 1280 × 800, 1440 × 900 and 1920 × 1080 in light and dark. Include the default populated state, search/no-results, loading, error/retry, permission-limited view, record-payment dialog, verification pending/verified, and bounced/reversed states. Re-run the automated layout checks and manual keyboard/focus pass before replacing the four historical baselines.

## Review conclusion

S-07 is **not ready for visual acceptance**. The four supplied captures prove a Critical historical render failure and are unusable as payment-screen baselines. The newer source has meaningful payment route structure, but the missing workspace class definitions are a current source-level blocker to trustworthy visual review, and the action/state model is incomplete for reversal/bounced-payment coverage. No score is supplied for colour, accessibility, motion or copy because those aspects were not evidenced sufficiently or tested.
