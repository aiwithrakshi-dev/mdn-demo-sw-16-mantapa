<!-- Mantapa accounting step-up integration · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->

# Accounting step-up integration

This note describes the host integration required by `server/mantapa/accounting.ts`. It is an engineering contract, not tax advice. The accounting module now fails closed for protected actions when `requireStepUp` is absent; it does not silently bypass password confirmation.

## Stable action names

The host adapter receives exactly these action strings:

| Operation | Action |
| --- | --- |
| Issue a statutory document | `documents.issue` |
| Export accounting documents | `documents.export` |
| Reverse a verified payment | `payments.reverse` |
| Cancel a booking or cancel/reissue a malformed fictional receipt | `documents.cancel` |
| Future refund approval gate | `refunds.approve` |

The current module uses `documents.issue`, `documents.export`, `payments.reverse`, and `documents.cancel`. `refunds.approve` is exported as a stable name for the parent’s refund-approval integration but is not invoked by an existing accounting route in this scoped change.

## Host adapter contract

Pass `requireStepUp` in the `AccountingDeps` object passed to `registerAccountingRoutes`. The adapter should delegate to the management module’s existing `assertStepUp` implementation (the parent may export that helper), preserving its `428 STEP_UP_REQUIRED` behavior and session, actor, venue, action, and ten-minute expiry binding:

```ts
requireStepUp: (req, venueId, action) =>
  assertStepUp(managementDeps, req, venueId, action),
```

If the host does not export the helper, the equivalent behavior must validate the `x-step-up-token` header, hash it with SHA-256, hash the current `mt_session` cookie (or the same authenticated session source used by host auth), and query:

```sql
SELECT id
FROM mantapa_step_up_authorizations
WHERE token_hash=?
  AND session_token_hash=?
  AND user_id=?
  AND venue_id=?
  AND action=?
  AND expires_at>NOW()
LIMIT 1
```

A missing/invalid/expired token must throw an error with `{ status: 428, code: "STEP_UP_REQUIRED" }`. The token is obtained from `POST /auth/step-up` with `{ currentPassword, action }`, not from a management-prefixed route. Do not accept a token for another action or venue.

The host must pass this adapter when registering accounting routes. Without it, issue, export, reversal, booking cancellation, and malformed-document cancel/reissue return `503 STEP_UP_UNAVAILABLE` before their write path.

## Trusted verified-payment receipt callback

Automatic receipt issuance is intentionally not a staff route. The host’s verified-payment callback must call the existing service with the explicit trusted marker:

```ts
await issueReceiptVoucher(
  {
    query,
    execute,
    tx,
    requireAuth,
    role,
    getAuth,
    requireVenue,
    result,
    fail,
    cleanRow,
    trustedInternalService: "verified-payment",
  },
  venueId,
  paymentId,
  actorUserId,
);
```

The callback must run only after the payment is verified, and it must retain the default idempotency key `payment-verify-receipt-${paymentId}` unless it has an equivalent stable key. The service independently checks that the source payment is verified and never changes payment rows. A direct call without `trustedInternalService` is rejected with `403 INTERNAL_SERVICE_REQUIRED`.

The fictional seed backfill uses the separate marker `trustedInternalService: "seed-backfill"`. The retained actual dry-run stopped at `MALFORMED_EXISTING_DOCUMENTS` and issued zero documents; it was not rerun as a coverage claim.

## Malformed fictional receipt repair

`POST /documents/:id/cancel-reissue` is owner/accountant-only, requires `Idempotency-Key`, and uses the `documents.cancel` step-up action. It is deliberately limited to a fictional demo venue and a malformed `receipt_voucher` whose source is a positive verified payment. It appends `document_cancelled_reissued` to `mantapa_accounting_audit`, issues a new receipt through the normal series allocator, and never updates or deletes the original document, its payload, its PDF key, or its number. A second attempt is rejected as already cancelled.

`POST /accounting/bookings/:id/cancel` is owner-only because the owner approves cancellation. An accountant cannot approve that booking cancellation without a persisted approval record; no such approval shortcut is assumed here. The accountant may record the resulting refund voucher through the normal verified-payment workflow.

The backfill preflight and candidate query treat a document as cancelled only when an audit row explicitly records `document_cancelled` or `document_cancelled_reissued`. Thus an intentionally cancelled malformed record does not block dry-run or cause the source payment to be permanently hidden, while an unaudited malformed record remains a deliberate `MALFORMED_EXISTING_DOCUMENTS` blocker. The financial-year check is the exact `^[0-9]{4}-[0-9]{2}$` shape.

## Role policy

Managers can read all five accounting document types, including receipt and refund vouchers, but cannot issue, export, reverse, cancel, or reissue. This matches the manager’s read-only finance visibility while preserving owner/accountant write controls. The focused unit test records this policy explicitly.

## Host integration status — 4 December 2026

The host now exports/uses `assertStepUp`, supplies `requireStepUp` to accounting and passes `trustedInternalService: "verified-payment"` in the actual receipt callback. The latest 32-check live financial flow includes password-proof verification, booking/receipt conversion, five document types, private PDF isolation and append-only reversal. Twelve focused security/calendar checks include wrong-password denial without revoking the session, proof issuance and wrong-action/other-session denial. See `FLOW_AUDIT.json`, `SECURITY_CALENDAR_AUDIT.json` and `CURRENT_GATES.md`.

These are scoped results, not the complete all-role money audit. The narrow malformed fictional receipt cancel/reissue endpoint has not been executed. Historical wrong-period/other-type records, receipt backfill, expiry of proofs, refund approval, cancellation request/owner approval/accountant recording and every required financial reconciliation remain release gates.
