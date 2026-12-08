# Accounting fixes

## PDF layout and fonts

- All three accounting PDF renderers now paginate instead of truncating: issued documents, vendor statements, and quotes create a new A4 page at **595 × 842 pt** when the next measured row would cross the **82 pt content floor**.
- The usable horizontal span is **48–547 pt (499 pt)**. Text is wrapped using the active embedded font's `widthOfTextAtSize`, not character counts. Long descriptions are measured at **220 pt** for issued-document tables, **370 pt** for vendor entries, and **350 pt** for quote lines.
- Table amounts use right edges at **370 pt**, **450 pt**, and **547 pt**, so large values such as ₹1 crore remain inside the page and align consistently.
- Every page gets the compact footer `${APP_NAME} · Design & developed by ${CREDIT.name}` plus a page number at **34 pt**. The final issued-document signature line is held above the footer; the credit is drawn below the signature line on the final page.
- Manrope remains the Latin face. The owned `manrope-400.woff` and `manrope-700.woff` files contain a merged Manrope TrueType payload with the working Latin subset plus the latin-ext rupee glyph. This is kept under the existing `.woff` filenames because the installed latin-ext WOFF subset has a fontkit cmap defect for several Latin code points. Noto Sans Devanagari and Noto Sans Kannada are embedded from `/usr/share/fonts/truetype/noto/` and selected per grapheme cluster for Indic runs.
- Customer GSTIN and address are rendered only when present in existing booking/quote source fields and are carried into document metadata without inventing new GST fields. Footer branding comes from `shared/credits.ts`; no contact detail is included.

## Payment reversal and settlement safety

- `/payments/:id/reverse` now passes `mode` and `reference` to the correct SQL placeholders. The reversal row retains the original booking/quote links, has a negative ledger amount, and cannot reverse a non-positive payment. The refund voucher is issued from the actual reversal payment with the reversal reference and a positive voucher amount derived from the absolute reversal amount.
- Existing idempotency records are returned on same-key retries. The unique reversal relation still rejects a second reversal of the same original payment, so a different key cannot create new money.
- Settlement requires a positive verified payment source for the booking/quote, limits the deposit to verified collected funds, and enforces `deductions <= deposit` and `refund <= deposit - deductions` before changing status.
- Cancellation limits any requested refund to verified collected funds. It does not claim that an outside refund occurred; the response continues to instruct the venue to record a refund voucher after the outside refund is made.

## Family portal PDF authorization

- Added private `GET /portal/:token/quote/pdf`, authorized only by the exact SHA-256 portal token hash.
- Document PDF access authorizes exact token matches through either the document's booking quote or its payment quote. It no longer rejects accepted family receipts merely because `valid_until` has passed.
- The route does not add a broad date-based demo fallback; the seeded `demo-family` token resolves through the canonical quote hash owned by the portal integration.

## Verification

- `pnpm check` passes with no accounting/server diagnostics.
- `pnpm vitest run server/mantapa/accounting.test.ts` passes all 6 accounting tests, and the complete `pnpm test` suite passes all 199 tests.
- A real multilingual sample is available at [`docs/accounting-sample.pdf`](./accounting-sample.pdf): **5 A4 pages**, embedded Manrope regular/bold plus both Noto fallback fonts, ₹1 crore-scale amounts, long measured descriptions, Indic text, per-page footers, and final-page signature/credit placement. The first page was raster-checked for no clipping; the final page was raster-checked for signature and footer separation.
