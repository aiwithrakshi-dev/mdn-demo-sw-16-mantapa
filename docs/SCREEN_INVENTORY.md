<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Screen inventory

The route manifest is `client/public/manus-routes.json`. This inventory does not imply every state has been captured. Every data surface is required in loading, populated, empty, error, long-content and permission-limited states; offline and slow-network states are additional required checks.

| ID | Route/surface | Roles | Captured scope |
|---|---|---|---|
| S-01 | `/app` Today | owner, manager, front desk, accountant | 390/1440 light/dark |
| S-02 | `/app/calendar`, month | staff | 390/1440 light/dark; subsequent overlap/text changes need recapture |
| S-03 | `/app/enquiries` | staff, accountant view | 390/1440 light/dark |
| S-04 | `/app/holds` | staff, accountant view | 390/1440 light/dark |
| S-05 | `/app/quotes`, `/app/quotes/:id` | staff; accountant view | list only, 390/1440 light/dark |
| S-06 | `/app/bookings`, `/app/bookings/:id` | staff | list only, 390/1440 light/dark |
| S-07 | `/app/payments` | staff, accountant | 390/1440 light/dark |
| S-08 | `/app/documents` | owner/accountant; role-safe reads | 390/1440 light/dark |
| S-09 | `/app/vendors`, `/app/vendors/:id` | owner/manager; role-safe reads | list only, 390/1440 light/dark |
| S-10 | `/app/inbox` | owner, manager, front desk | 390/1440 light/dark |
| S-11 | `/app/reports` | owner/manager; pipeline-only front desk, finance accountant | 390/1440 light/dark; role redaction pending |
| S-12 | `/app/settings` | owner, manager; accountant GST | 390/1440 light/dark; catalog forms need recapture |
| S-13 | `/app/activity` | staff | 390/1440 light/dark |
| S-14 | `/app/about` | staff | 390/1440 light/dark |
| S-15 | `/app/design-system` | staff | 390/1440 light/dark |
| S-16 | `/p/:token` private family portal | exact token | 390/1440 light/dark |
| S-17 | `/v/:slug` public venue page | public | 390/1440 light/dark |
| S-18 | `/` hero, film frame, journey, simulator, FAQ, contact | public | seven required viewports, both themes |
| S-19 | `/login`, `/vendor` sign-in | public | desktop login capture only |
| S-20 | `/forgot-password`, `/reset-password/:token`, `/invite/:token` | public/private token | not captured |
| S-21 | `/vendor/app` | authenticated vendor only | not captured |
| S-22 | `/admin`, `/admin/venues`, `/admin/plans`, `/admin/watermark`, `/admin/system` | platform admin only | not captured |
| S-23 | `/guides` | public | not captured; verified film clips absent |
| S-24 | `/privacy`, `/terms`, 404 | public | not captured |
| S-25 | `/app/calendar/:date`, week, year, hall filter, month navigation | staff | not fully captured |
| S-26 | `/app/enquiries/:id`, new enquiry dialog, pipeline moves/search | staff | interactive states pending |
| S-27 | hold dialog/conflict/countdown/extend/release; waitlist offer/respond | staff | interactive states pending |
| S-28 | quote builder/catalog/discount/approval/send; family typed acceptance | staff/family | interactive states pending |
| S-29 | payment record/verification/reversal; document issue/download | staff/accountant/family | API evidence exists; UI states pending |
| S-30 | event record/run sheet/checklist/meter/damage/settlement/cancellation | staff with role gates | interactive states pending |
| S-31 | vendor request/respond/ledger/statement; inbox reply/handoff | staff/vendor | interactive states pending |
| S-32 | settings general/GST step-up/catalog/team invite; admin quota editor | permitted role | interactive states pending |
| S-33 | account menu, notifications, mobile More, logout, error toasts | staff | interactive states pending |
| S-34 | quote/receipt/invoice/refund/credit-note/bill-of-supply/statement PDFs | exact venue/token | multilingual 5-page layout sample inspected; API PDFs pending |
| S-35 | PWA install/offline/read-only calendar/logout cache isolation | staff/family | not measured |
| S-36 | film play/captions/chapter seek/transcript and guide clips | public | unavailable pending release gates |

The mandatory remaining matrix includes 360×740, 768×1024, 1024×768, 1280×800 and 1920×1080 for all non-landing surfaces, all dialogs/states, all roles, 320px/200% reflow, text spacing, keyboard/screen-reader, offline, 4× CPU and slow 4G. Worst-case 8-hall/4-slot calendars, 12-person waitlists, 2,000 enquiries, 60-line quotes, long Indic names and large amounts remain explicit unverified cases, not implicit passes.
