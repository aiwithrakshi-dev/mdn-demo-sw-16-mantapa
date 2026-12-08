<!--
  Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
  mydesignnexus
-->
# Mantapa product film storyboard

Source-only storyboard for the 1920×1080, 30fps narrated film. The renderer opens each scene at a deterministic paused time; real app captures are loaded from `assets/screens/` and are intentionally not fabricated here.

| Scene | Reading-hold time | Stable frame to review | Primary proof | Transition |
| --- | ---: | --- | --- | --- |
| 01 / intro | 5.0s | Intro headline, browser month view, primary callout | `/app/calendar` | Hard cut to 02 on first narration word |
| 02 | 7.0s | Calendar views, three bullets, no-double-bookings card | `/app/calendar` | Hard cut |
| 03 | 7.0s | Hold countdown and waitlist highlight | `/app/holds` | Hard cut |
| 04 | 7.0s | WhatsApp answer and inbox hand-off | `/app/inbox` | Hard cut |
| 05 | 7.0s | Quote builder, family portal, signature | `/app/quotes/:id` | Hard cut |
| 06 | 7.0s | UPI/UTR verification and voucher | `/app/payments` | Hard cut |
| 07 | 7.0s | Vendor request, ledger and statement | `/app/vendors` | Hard cut |
| 08 | 7.0s | Run sheet, settlement and reports | `/app/reports` | Hard cut |
| 09 / outro | 5.0s | Dark contact pill and exact credit line | n/a | Fade audio only |

## Motion plan

The lead is the headline and real browser capture. Supporting bullets enter with a short, non-uniform rise; the highlight card follows the last clause. The browser frame uses only `transform` and `opacity`; the persistent badge never moves. The chapter cut is driven by audio start times in `timeline.json`, not by a visual animation timer.

## Review gate

Before rendering the full film, review the intro callout, every feature reading hold, and the outro at 100% and 66.7% scale. Verify that captures are real final-app screenshots/recordings, text is readable at 1280×720, and no missing-asset panel remains. This storyboard is a plan, not a QA pass.
