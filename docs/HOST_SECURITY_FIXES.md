# Mantapa host security fixes

Design & developed by mydesignnexus — https://www.mydesignnexus.in/

This note records the server-side fixes in `server/mantapa/index.ts`, the additive claim migration in `server/mantapa/006_host_security.sql`, and the focused tests in `server/mantapa/host-security.test.ts`. The managed runtime was not restarted.

## Implemented

- Read-triggered hold expiry now delegates to `expireVenueHolds({ query, execute, tx }, venueId)` from `scheduling.ts`, so expiry, occupancy release, waitlist offering, locking, and audit behavior use the shared transactional implementation.
- Bootstrap is role-redacted. Front desk receives calendar/enquiry/payment data but no GST/settings data and no document list. Manager settings are non-GST only. Owner and accountant may receive GST settings; manager, owner, and accountant may receive GST documents. This is response redaction, not a replacement for route authorization.
- `GET /reports` is role-scoped: front desk receives only `{ funnel }`; accountant receives only `{ finance }`; owner and manager retain `{ occupancy, funnel, finance }`.
- The legacy `PATCH /settings` route was removed. `PATCH /management/settings` remains the settings owner and validates the documented fields, including the management module's GST step-up path.
- Quote creation now requires explicit lines (the old invented default line is gone). Discount allocation is quantity-weighted and reconciles integer paise; tax is calculated from each line's extended, post-discount taxable value. Accepted quotes cannot be resent, approved, or otherwise mutated through the legacy send/approve routes. Portal acceptance remains version-checked and same-payload idempotent; changed accepted name/signature/version is rejected.
- Staff payment recording and portal simulated payment recording use a unique venue-scoped database claim. A successful request stores the exact response for replay. Reusing a key with a different payload returns `409 IDEMPOTENCY_KEY_REUSED`; no transport retry is performed by the server.
- Password reset requires a 64-hex token, at least 10 characters, at least one letter, at least one number, and rejection of the common-password list. Reset-token lookup, conditional `used_at` update, and password update occur under one transaction/row lock, preventing concurrent single-use replay.
- Unexpected server failures return the generic `{ error: { code: "INTERNAL_ERROR", message: "The request could not be completed" } }` response rather than SQL/schema details.

## Exact frontend contracts

### Staff payment recording

`POST /api/v1/payments` requires the existing payment body plus a stable idempotency key:

```http
Idempotency-Key: <stable opaque key>
Content-Type: application/json
```

```json
{
  "bookingId": 42,
  "quoteId": 17,
  "amount": 150000,
  "mode": "UPI",
  "reference": "UTR402918736521"
}
```

`bookingId` or `quoteId` is required. Amount is integer paise. The body may also carry the optional `idempotencyKey` for clients that cannot set a header; when both are present, the header is the key used. The key must be retained across failed requests and reloads and removed only after a successful response. A successful first request and same-key retry both return the same payment object with HTTP `201`. A missing/invalid key returns `400 IDEMPOTENCY_REQUIRED`; a changed payload under an existing key returns `409 IDEMPOTENCY_KEY_REUSED`. The server does not blindly retry failed requests.

### Portal simulated payment

`POST /api/v1/portal/:token/payment` has the same idempotency requirement and optional body field:

```json
{
  "amount": 150000,
  "reference": "FAMILY-UPI-001"
}
```

The response remains:

```json
{
  "id": 123,
  "status": "to_verify",
  "message": "Payment recorded for venue verification; no money was moved by Mantapa."
}
```

A same-key retry returns that exact response. The key is bound to the portal token, quote, amount, mode, and reference; using it for another payload, quote, or portal returns `409 IDEMPOTENCY_KEY_REUSED`.

### Reports and bootstrap

Clients must tolerate omitted role-forbidden keys rather than assuming all roles receive the same shape:

- Front desk reports: `{ funnel }` only.
- Accountant reports: `{ finance }` only.
- Front desk bootstrap: no GST/settings payload and `documents: []`; calendar, enquiries, holds, payments, bookings, and other permitted operational resources remain available.
- Manager bootstrap settings are stripped of GST-sensitive keys. Owner/accountant may receive the GST settings needed for accounting views.

### Quote sending and acceptance

`POST /api/v1/quotes/:id/send` is a one-way transition from a draft. A sent, approved, or accepted quote returns `409 QUOTE_LOCKED`; it does not rotate the portal token or version. `POST /api/v1/portal/:token/accept` accepts `{ name, signature, version? }`. An identical acceptance replay succeeds with the same accepted quote; a changed accepted name, signature, or version returns `409 QUOTE_ACCEPTANCE_IMMUTABLE` (or `409 QUOTE_VERSION_CHANGED` for a stale supplied version).

## Verification completed

`npm run check` passes. The focused host-security test covers password policy, quantity-weighted paise allocation, route/migration contract evidence, idempotency claim wiring, accepted-quote immutability, and generic 5xx handling. The full test suite should be run against the managed database for end-to-end transaction, unique-claim, role/session, and reset replay behavior.

No claim is made here that the complete step-up matrix or every acceptance flow has been browser- or database-tested; the management step-up implementation is delegated to the existing management module and remains outside this focused test's scope.

## Remaining blockers and caveats

The broader product still has unimplemented or unverified work outside this host-security patch: complete booking/quote version lifecycle and document workflows, full cancellation/refund/reversal coverage, portal-link revocation and event-date expiry policy, all step-up actions beyond the existing management GST path, vendor and family isolation end-to-end tests, rate limiting/CSRF/session audit coverage, complete reporting/export drill-downs, and the full scheduling/queue acceptance audit. Existing seed/demo data and fictional payment/booking records were not reset or changed by this work.
