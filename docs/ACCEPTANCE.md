<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Deployed acceptance — NOT ACCEPTED

No app or film has been published. Therefore no deployed checklist item is ticked. Partial development evidence must not be mistaken for deployed acceptance.

## 20. Final acceptance checklist

Verify on the deployed app, tick in `docs/ACCEPTANCE.md`, and fix any failure before reporting completion.

- [ ] All seven demo accounts sign in; a sixth wrong password locks the account; the vendor sees only Annapurna's bookings; Gokula sees nothing of Kaveri; a family portal link opens only its event.
- [ ] The calendar shows every hall, slot and muhurtham day in all three views; a second hold on a taken slot is refused; 20 simultaneous attempts give exactly one hold; combinations block each hall.
- [ ] A hold counts down, reminds, extends within the limits, expires on time (including after a restart) and offers the date to the waitlist in order.
- [ ] "Is 14 February free?" in English, Kannada and Hindi gets a correct answer from the live calendar with the rate band, offers a hold or visit, creates an enquiry, and hands off on request.
- [ ] A quote is built from the rate card and packages, a discount waits for approval, and the family accepts it in the portal with a signature.
- [ ] A UPI advance is recorded with its UTR, verified, receipted and the date inked; a bounced cheque reverses cleanly; dues and reminders are correct.
- [ ] Every document type has correct fields, consecutive numbers, the right tax split and matching amounts in words; the accountant bundle exports.
- [ ] Vendors accept requests; the ledger and commission statement are correct; settlement with the deposit and the final invoice closes a booking; a cancellation gives the right refund and document and releases the date.
- [ ] **Product film:** 100 to 130 seconds in the Section 13 layouts; Manus voiceover in sync (`film/SYNC_REPORT.md` all passing, every feature in `film/coverage.md`); sound within limits; the badge on every frame; directly after the landing introduction with poster, captions, chapters and transcript; clips on `/guides`; no sound autoplay or layout shift.
- [ ] **Credits and contact:** `check:credits` passes; the full credit and the WhatsApp contact show on Mantapa's own pages and in the staff app; venue pages, portals and documents carry only the small credit line; messages to families stay clean.
- [ ] `docs/UI_AUDIT_REPORT.md`: the layout checks pass at all seven viewports in both themes, every screen scores at least 9 on every line, and no Critical, High or Medium finding is open.
- [ ] `docs/FEATURE_AUDIT_REPORT.md`: every feature matrix row passes, the crawler finds no dead controls or errors, and data survives a server restart.
- [ ] `lint:design`, the style guide and visual regression pass; reduced motion is respected; 3D only on the allowed screens with fallbacks; performance targets met; all tests pass; zero serious or critical axe violations.
- [ ] The repository contains no Supabase, payment, analytics or third-party database code or dependency, and no secret in any file.

---

## Exact next steps

1. Finish auditable correction of historical malformed/wrong-period documents; rerun the bounded receipt dry-run and reconcile222 missing verified-payment receipts without inventing tax basis.
2. Complete scheduling/downtime/waitlist/job execution, all role/privacy/reset/invite lifecycles and every Section5 family/vendor/event/cancellation/report flow.
3. Complete all route/state/role/worst-case/manual UI coverage, >=9 scores, zero open C/H/M, strict design/credit guards and performance budgets.
4. Only after UI/feature gates pass, review storyboard, capture real actions, repair the audio-master GSAP film and pass all sync/audio/OCR/badge tests.
5. Save the accepted version, publish on Manus hosting, and repeat this checklist on the deployed app.
