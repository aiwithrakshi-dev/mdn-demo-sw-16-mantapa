<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Accounting reconciliation — not accepted

This is an engineering record, not tax advice or a reconciliation certificate. **Current evidence overrides the historical static baseline:** `DATA_INTEGRITY.json` reports 235 bookings, 23 holds, 25 documents and **222 verified positive payments without receipts**. The earlier actual backfill dry-run stopped with `MALFORMED_EXISTING_DOCUMENTS`, issued zero documents and has not been rerun. Zero selection is not coverage.

## Current permission and step-up contract

Owner/accountant can read all five types and issue/export/reverse/cancel with the appropriate ten-minute password proof. Booking cancellation approval is owner-only. Manager reads all five types but cannot write; front desk reads receipt/refund types but cannot issue statutory documents; vendors cannot use staff accounting routes. Family access is token-scoped to its event.

Protected accounting actions fail closed with `STEP_UP_UNAVAILABLE` if the host adapter is absent. The adapter is now wired to `assertStepUp`; the verified-payment receipt callback carries the trusted `verified-payment` marker. `ACCOUNTING_STEPUP.md` records exact actions and remaining limits. The latest 32-check HTTP flow includes verified-payment conversion, persisted receipt/PDF checks, document types and append-only reversal; it is not complete statutory acceptance.

## Invoice advance reconciliation

Receipt/refund issuance uses the verified source amount and configured quote-line rates. Tax-on-advance allocation uses configured lines, not an invented first-line rate. Missing configured tax basis blocks issuance. Invoice calculations load prior receipts only through the matching venue/booking/payment relationship, show advance adjustment and retain integer-paise arithmetic. Full line-by-line recomputation, all CGST/SGST/IGST configurations, statutory fields, invoice-after-event enforcement, refund/credit links and every booking/series/ledger reconciliation remain open.

## Historical documents and safe backfill

The initial static baseline was 231 historical fictional verified payments with no receipt documents. Later QA writes changed counts and introduced documented malformed numbering/FY, then a valid-looking future-event FY. Original numbers, payloads and PDFs remain immutable evidence. New issuance now uses/stores the India-local issue date and fixed font rendering; the latest persisted receipt is `RV/26-27/0001`, marked DEMO with readable wording and one compact footer. This does not repair historical documents.

`scripts/backfill-seed-receipts.ts` is bounded to the two documented fictional venues, capped at 231 candidates with concurrency 2, uses stable `seed-receipt-backfill-<paymentId>` identities and the trusted `seed-backfill` marker, and does not reset/reseed or edit original financial records. Missing configuration is blocked, never guessed. Preflight refuses unaudited malformed issued documents. Only explicit append-only `document_cancelled`/`document_cancelled_reissued` audit records count as cancellation; an unaudited record remains a blocker.

The narrow `POST /documents/:id/cancel-reissue` exists for a malformed fictional receipt backed by a positive verified payment, with password proof and idempotency. **It has not been executed.** It does not cover all other-type/wrong-period/reversed-source historical cases. Establish supported auditable handling for those before backfill; do not delete/rewrite/reuse original numbers.

## Exact next step

Review historical sources with the venue/accountant, execute only supported and auditable fictional corrections with explicit reasons, then run a read/tax-basis dry-run in the existing managed environment:

```sh
pnpm exec tsx scripts/backfill-seed-receipts.ts --dry-run --report=docs/accounting-reconciliation-report.json
```

Do not run issuance merely to turn coverage green. Once every blocker has a valid configured basis and supported correction path, execute the bounded issuance, retain its issued/already-present/blocked/failed/unresolved/latency report, and independently reconcile every payment/refund/booking/document/series/ledger. The managed runtime supplies its existing database/storage credentials; do not ask for an external database or API key.
