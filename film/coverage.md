<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Film coverage matrix

This matrix maps Section 13.3 feature rows to the product-film script and the retained real-app captures used in the measured production draft. It is evidence of visual coverage, not acceptance of the underlying feature gate.

| Requirement row | On-screen mapping | Script beats | Real route / asset | Status |
| --- | --- | --- | --- | --- |
| 02 · One calendar | Headline, three bullets, no-double-bookings highlight | 02-a, 02-b | `/app/calendar` · `assets/screens/02-calendar-views.png` | captured; feature acceptance remains open |
| 03 · Holds that let go | Hold countdown, conflict, waitlist highlight | 03-a, 03-b | `/app/holds` · `assets/screens/03-holds.png` | captured; expiry/waitlist acceptance remains open |
| 04 · Answers on WhatsApp | Live facts, approval, hand-off bullets | 04-a, 04-b | `/app/inbox` · `assets/screens/04-inbox-whatsapp.png` | captured; assistant acceptance remains open |
| 05 · Quotes families accept | Quote builder, family portal, signature | 05-a, 05-b | `/app/quotes/:id` · `assets/screens/05-quote-portal.png` | captured; portal acceptance remains open |
| 06 · Advances on record | UPI/UTR, verification, voucher, inked booking | 06-a, 06-b | `/app/payments` · `assets/screens/06-payment-documents.png` | captured; accounting acceptance remains open |
| 07 · Vendors together | Vendor request, acceptance, ledger, statement | 07-a, 07-b | `/app/vendors` · `assets/screens/07-vendors-ledger.png` | captured; ledger acceptance remains open |
| 08 · Event day and reports | Run sheet, settlement, final invoice, reports | 08-a, 08-b | `/app/reports` · `assets/screens/08-event-reports.png` | captured; event/report acceptance remains open |

## Render evidence

- The measured production draft renders without the missing-capture panel.
- Eight retained real-app route captures are packaged under `film/assets/screens/` and copied into the public film package.
- Output coverage is present in `client/public/film/manifest.json` and the nine chapter clips.
- The product film remains `unaccepted-draft` because `docs/acceptance-state.json` still has UI/feature acceptance flags set to false and the new narration has not received word-level sync/OCR review.

## Boundaries

The film says Mantapa records payments made outside the product and does not move money or give tax advice. No visual asset is fabricated as an accepted backend proof. The next acceptance step is to rerun the full UI/feature evidence suite, then perform word-level sync, OCR badge checks and whole-film review before changing the manifest status.
