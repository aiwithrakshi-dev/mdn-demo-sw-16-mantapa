# Mantapa staff flow integration

## Scope

This pass owns only the staff workspace frontend surfaces in `client/src/pages/Workspace.tsx`, `client/src/components/Calendar.tsx`, and `client/src/styles/workspace.css`. No service was started and no database was changed by this pass.

## Implemented staff actions

- Calendar occupancy state now filters inactive and explicit `free` rows, derives state from `kind` before `status`, and renders meaningful `Free`, `Hold`, `Booked`, and `Blocked` labels with visual state patterns.
- Month view renders every returned hall/slot combination instead of the first three representative halls. The day route renders every hall and slot with its actual state and an occupancy count.
- Week view uses local calendar keys rather than `toISOString()` and renders one labelled state per hall/slot/day cell.
- `/app/holds?new=1` opens a real hold dialog. It posts `{ enquiryId, hallId, slotId, date }` to `POST /api/v1/holds`, invalidates the `bootstrap` query on success, and displays a conflict message for `409` responses. Active holds have a one-second countdown, extend via `POST /holds/:id/extend`, and release via `POST /holds/:id/release` after a destructive confirmation.
- Enquiry creation now invalidates the real `bootstrap` query. The enquiry detail quote action opens `/app/quotes/new?enquiry=...`.
- Quote creation now requires actual enquiry, hall, slot, date, guest count, an explicitly entered line amount, and a line description. Amounts are converted from rupees to integer paise; an optional GST rate is passed only when entered, otherwise the server venue configuration remains authoritative. Quote sending and approval use the documented endpoints and role checks.
- Payments page includes a real record-payment dialog using `POST /api/v1/payments`, with an actual quote or booking reference, amount in paise, mode, and UTR/cheque/last-four reference. Verify is shown only to owner/accountant and calls `POST /payments/:id/verify`.
- Documents page includes an owner/accountant-only issue dialog for the documented accounting types. It calls `POST /documents/issue` with a persistent request-shaped `Idempotency-Key` header and only real source record IDs. Document PDFs download through an authenticated Bearer fetch rather than relying on an inaccessible cookie-only anchor.
- Sidebar demo-banner dismissal persists in session state; the account menu logs out through `POST /auth/logout`, clears the Mantapa token and service-worker caches, and navigates to `/login`. Mobile `More` opens the navigation sheet instead of navigating to Settings.
- Global search now filters the returned enquiries, bookings, holds, and payments and navigates to a real result. The inert `⌘ K` affordance was removed.
- Workspace role controls default to view-only until `/auth/me` returns a role, preventing mutating controls from appearing during the auth-loading window. API `401` responses clear the client session and navigate to `/login`.
- Money display paths use canonical `amountPaise`/`totalPaise` fields and Indian rupee grouping.
- The staff sidebar uses the shared full `Credit` component rather than a shortened credit string.

## Endpoint mapping

| UI action | Endpoint | Role gate |
| --- | --- | --- |
| Create enquiry | `POST /enquiries` | owner, manager, front desk |
| Create hold | `POST /holds` | owner, manager, front desk |
| Extend/release hold | `POST /holds/:id/extend`, `POST /holds/:id/release` | backend-enforced; UI hides for view-only roles |
| Create/send/approve quote | `POST /quotes`, `POST /quotes/:id/send`, `POST /quotes/:id/approve` | create/send: owner, manager, front desk; approve: owner, manager |
| Record payment | `POST /payments` | owner, manager, front desk, accountant |
| Verify payment | `POST /payments/:id/verify` | owner, accountant |
| Issue document | `POST /documents/issue` with `Idempotency-Key` | owner, accountant |
| Download document | `GET /documents/:id/pdf` with Bearer token | authenticated venue member |
| Logout | `POST /auth/logout` | authenticated session |

## Validation status

- `Calendar.tsx` was type-checked independently during the edit.
- A final `pnpm exec tsc --noEmit` was attempted without starting the runtime. It is currently blocked by two parent-owned backend typing errors in `server/mantapa/index.ts` during accounting/scheduling route registration (`cleanRow` implicit parameter and the scheduling `execute` function type). No backend file was changed in this pass.
- Browser screenshots and runtime flow tests were not run because the parent reported the runtime as stopped/seed-in-progress and explicitly instructed this pass not to start services. The primary manual checks to run once the parent reports readiness are: calendar month/week/day, `/app/holds?new=1` create/conflict/countdown/release, payment record/verify by role, quote create/send, document issue/PDF download, mobile More, logout, and global search.

## Known integration caveats

The accounting route must be registered by the parent backend integration before the document issue action can succeed. The existing legacy payment verification route's receipt-voucher callback remains a backend integration responsibility described in `docs/ACCOUNTING_IMPLEMENTATION.md`. No unsupported future accounting controls were added.
