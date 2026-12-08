# Mantapa accounting implementation

This implementation is isolated in `server/mantapa/accounting.ts` and `server/mantapa/002_accounting.sql`. It does not edit `index.ts`, `seed.ts`, or the existing Mantapa schema. The source headers carry the required credit: **Design & developed by mydesignnexus — https://www.mydesignnexus.in/**.

## Parent integration

Import the module in the Mantapa backend and register its routes **before** the existing broad document/PDF routes so the accounting PDF handler wins:

```ts
import { prepareAccounting, registerAccountingRoutes } from "./accounting";

// During startup, after the existing Mantapa migration and before seed-dependent calls:
await prepareAccounting(db());

// In createMantapaRouter(), after router-level headers and before existing document routes:
registerAccountingRoutes(router, {
  query, execute, tx, requireAuth, role, getAuth, requireVenue,
  result, fail, cleanRow,
});
```

The forwarded dependency object is deliberately typed in `accounting.ts`; the existing `index.ts` helpers satisfy it. The parent should call `issueReceiptVoucher(deps, venueId, paymentId, userId)` at the end of the verified-payment transaction/callback. The helper is idempotent under `payment-verify-receipt-${paymentId}` and creates the receipt voucher from the verified payment and quote line settings. If private storage is unavailable it leaves the immutable document row recorded and returns a storage error rather than inventing a URL.

`prepareAccounting(pool)` executes `002_accounting.sql` only. It is safe to call once after the base Mantapa tables exist and before seed-dependent accounting use. No service is started and no database is touched by the unit tests.

## Implemented routes

- `POST /documents/issue` — owner/accountant; accepts `type` (`receipt_voucher`, `tax_invoice`, `refund_voucher`, `credit_note`, `bill_of_supply`), optional booking/payment/quote source, optional lines, and optional accountant-entered place of supply. Requires `Idempotency-Key` (or body `idempotencyKey`).
- `GET /documents/:id/pdf` — venue-authenticated, tenant-scoped, private backend stream. It signs the managed private-storage key server-side and streams bytes; it never returns a storage URL to the client.
- `GET /quotes/:id/pdf` — venue-authenticated, tenant-scoped quote PDF. This is a quote preview, not a numbered GST document.
- `GET /portal/:token/documents/:id/pdf` — token-scoped family PDF access, constrained through the quote → booking → document relationship.
- `POST /payments/:id/reverse` — owner/accountant; creates a negative/reversal payment row and immutable link to the original, then issues a refund voucher. It never edits the original payment.
- `GET /vendors/:id/ledger`, `POST /vendors/:id/ledger`, `GET /vendors/:id/statement` — owner/accountant venue-scoped share/commission/payment-outside-Mantapa ledger and statement.
- `GET /vendor/statement` — vendor role; derives vendor identity from the authenticated `user_id`, never from a client-supplied vendor id.
- `POST /accounting/bookings/:id/settle` — owner/accountant; records deposit, deductions, acknowledgement and refund, closes the booking, and attempts a final tax invoice from explicit lines/quote settings.
- `POST /accounting/bookings/:id/cancel` — owner; records an append-only cancellation and releases the occupancy. It does not pretend an outside refund occurred; the response tells staff to record a refund voucher after that payment is made.
- `POST/GET /accounting/bookings/:id/events` — scoped event-day records for run-sheet/checklist/readings/damages or other event notes as typed `kind` + JSON data.

## Tax/document behavior

All amounts are integer paise. `calculateTaxLines` uses the shared `splitTax` implementation, reconciles CGST/SGST or IGST, and keeps totals equal to taxable value plus tax. Place of supply defaults to the venue state and switches to IGST only when the accountant enters another state. `gstRate` is never guessed for tax invoices or credit notes; missing rates fail with `GST_CONFIGURATION_REQUIRED`. Receipt advances use tax only when `settings.taxOnAdvances === true` and a quote line supplies the rate. Bill-of-supply documents force tax to zero. PDFs include SAC where supplied, tax splits, totals in figures and Indian amount words, the IRN-required note when the venue setting says so, and the accountant-confirmation note.

Document numbers are allocated inside a transaction after locking `mantapa_document_series` with `FOR UPDATE`. The generated format is `<configured-prefix>/<FY short>/<zero-padded sequence>` and is checked at 16 characters. Document lines, idempotency records, and accounting audit rows are inserted in the same transaction as the document. Issued documents and recorded payments are never edited or deleted.

Private PDFs use the existing project helpers and exact environment names from `server/storage.ts`: `MANUS_API_URL` and `MANUS_API_KEY`. Upload or signed-fetch failures are surfaced as storage errors. There is no fallback public path, guessed CDN URL, or external key.

## Known gaps / parent-owned follow-up

The existing payment verification route still needs the `issueReceiptVoucher` callback integration described above. Existing legacy `/payments` recording remains outside this module, so the parent should add its idempotency enforcement if the legacy route is retained. The migration stores event records generically; a future UI can add dedicated forms for electricity/generator photos, checklists and damage evidence. Vendor statement PDFs are streamed from authenticated server memory rather than persisted as monthly accountant bundles. Monthly CSV/PDF bundles, e-invoice IRN entry screens, cancellation approval workflow, step-up password verification, and tax-inclusive advance allocation across multiple quote lines are intentionally not claimed here. No government filing, payment movement, or tax advice is performed.
