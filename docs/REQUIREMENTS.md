# MASTER PROMPT: Build "Mantapa", a production-ready booking system for convention halls and wedding venues

You are the full engineering, product, design, motion, video and QA team. Read this whole prompt before writing code. Then plan, build and test; **apply the mydesignnexus credit, watermark and WhatsApp contact everywhere (Section 14)**; **audit the UI screen by screen (Section 15) and every feature against the backend and database (Section 16)**; **produce the narrated product film in the exact format of Section 13 and place it right after the landing introduction**; fix, and repeat until every item in the Final Acceptance Checklist (Section 20) passes. This is production code: no placeholder screens, dead buttons, "coming soon", lorem ipsum, TODOs, hard-coded demo arrays in the UI or leftover mocks.

**Product:** Mantapa (ಮಂಟಪ, "wedding pavilion"). Keep the name in one constant (`APP_NAME`).

**Pitch:** convention halls and kalyana mantapas in tier-2 cities run on a diary, a WhatsApp group and a receipt book, so two families get promised the same muhurtham, a cash advance goes unrecorded, and the GST invoice is typed in a hurry. With Mantapa, **every hall, date and slot lives in one calendar** where **holds are pencilled in and expire on their own**, a booking is inked only when the advance is recorded, and **the database makes a double booking impossible**. An **availability assistant answers "is 14 February free?" on WhatsApp** from the live calendar; **quotes** are built from the rate card and accepted in the family's portal; advances and refunds are **on record with GST vouchers and invoices**; and vendors are booked and settled in the same place.

**Credits and contact:** Design & developed by mydesignnexus (https://www.mydesignnexus.in/); contact on WhatsApp +91 8861 241984. Section 14 says exactly where these must appear.

---

## 0. How to work

1. Read Sections 1 to 21 fully. Do Section 2 (skills), Section 6 (design system) and Section 14 (credits) before any feature code.
2. Write `docs/PLAN.md` mapping each phase in Section 18 to tasks; tick them off as you go.
3. Build in the Section 18 order. After each phase, run the app, click through it, run the design conformance check (Section 6.9), the credits check (Section 14) and the quick UI audit (Section 15), fix what is broken, then continue.
4. When feature-complete, run the full UI audit (Section 15) and the feature execution audit (Section 16) until both are clean, then produce the product film (Section 13) on the final interface, pass its sync check, embed it after the introduction, and deliver Section 21.
5. When something is ambiguous, choose what a careful venue manager and their accountant would (never promise a date twice, record every rupee with a document, ask a person before committing, never guess a tax rate), log it in `docs/DECISIONS.md`, and keep going.

---

## 1. Non-negotiable constraints

These win over anything else in this prompt.

1. **Frontend:** React 18+ with TypeScript and Vite, Tailwind CSS driven only by the Section 6 tokens, shadcn/ui (Radix) restyled to the tokens, React Router, TanStack Query and Table (virtualised), React Hook Form with Zod, Recharts, date-fns with the `en-IN` locale (Indian number grouping such as ₹12,50,000 everywhere), lucide-react, **GSAP 3 with `@gsap/react`** (ScrollTrigger, Flip, SplitText, DrawSVG; all free in the standard `gsap` package) for motion and the product film, **React Three Fiber with drei** for 3D, and Lenis on the landing page only. The staff app and the customer portal are installable PWAs that read the calendar offline.
2. **Backend:** Node.js 20+, Express with TypeScript, REST under `/api/v1`, Zod on every input, pino, node-cron, a database-backed job queue (row locking, retries, concurrency) for hold expiry, reminders and documents, `chrono-node` plus a custom Indian-date parser (Section 9.4), `pdf-lib` and Playwright's Chromium for quotes, vouchers, invoices and the film, and `ffmpeg-static` for the film.
3. **Database: use the database that Manus provisions and manages for this web app (Manus's built-in database).** Do not use Supabase. Do not use Firebase, MongoDB Atlas, PlanetScale, Neon, Redis or any other external database or queue. Never ask the user to create a database account, paste a connection string or connect anything. Use Drizzle ORM with the dialect matching the SQL engine Manus provides, with real migrations and a real seed script. Store PDFs, photos and documents in Manus's built-in file storage.
4. **Works with dummy data from the first minute:** two fictional venues with 18 months of enquiries, holds, bookings, quotes, payments, GST documents, vendors and WhatsApp conversations (Section 8), so every screen is meaningful and every button does something real.
5. **Working login:** email-and-password authentication for staff and vendors (Section 10) with seeded demo accounts; families open their portal by a private link.
6. **No payment integration:** no Stripe, Razorpay, UPI gateway, payment links from a payment provider, payouts or checkout. Mantapa **records** payments the venue has received in its own bank or UPI app (with the UTR or cheque number) and never moves, holds or splits money; vendor shares and commissions are a ledger and a statement marked "No payment collected". Venue plans are quotas set by the platform admin, labelled "Demo plan, no billing".
7. **No API keys required:** WhatsApp runs through a built-in **WhatsApp simulator** behind an adapter interface (a production adapter is documented, off by default); the availability assistant uses Manus's built-in LLM only to understand messages, and every fact it says comes from the database.
8. **Honest documents:** Mantapa prepares GST documents from the rates, SAC codes and settings the venue enters with its accountant; it never gives tax advice, never guesses a rate, and says so on the GST settings screen. It does not file returns or generate e-invoice IRNs (Section 9.7).
9. **Production quality:** strict TypeScript, no console errors, responsive from 360 px to 1920 px, keyboard accessible, WCAG 2.2 AA, light and dark themes, loading, empty and error states everywhere, 60 fps motion, good Core Web Vitals, and a clean Section 15 audit.
10. **Multi-tenant, one repository:** every venue is a workspace, every row carries `venue_id`, vendors see only their own bookings, families see only their own event, and every query is scoped on the server. npm workspaces `client/`, `server/`, `film/` (Section 13) and `shared/` (schemas, money, tax arithmetic, date parsing, document numbering); Express serves client and API from one origin.
11. **Product film:** a narrated 100 to 130 second product video in the exact layout, pacing and audio standard of Section 13, voiced by Manus, with picture and sound checked against each other, stored in the app and embedded on the landing page directly after the introduction.
12. **mydesignnexus credit, watermark and contact:** "Design & developed by mydesignnexus — https://www.mydesignnexus.in/" in all code and on every page, the "mydesignnexus" watermark badge on every frame of every video, and "WhatsApp Contact: +91 8861 241984" on the landing page, public pages and videos (Section 14).

---

## 2. Install and use the design skills (first)

Use the open-source skill library **https://github.com/aiwithrakshi-dev/claude-design-skills**. Each skill is a folder with a `SKILL.md`, at `plugins/<plugin>/skills/<skill>/SKILL.md`.

### 2.1 Install into the Manus Skills library

1. On the Skills page, click **+ Add → Import from GitHub** and paste each skill folder URL: `https://github.com/aiwithrakshi-dev/claude-design-skills/tree/main/plugins/<plugin>/skills/<skill>`
2. If a folder URL is not accepted, clone the repository, zip each skill folder on its own (with `SKILL.md` at the top of the zip), and add it with **+ Add → Upload a Skill**.
3. Review each `SKILL.md` and any scripts before use; never run a script you have not read.
4. Also clone the repo into your sandbox and read each listed `SKILL.md` in full before the phase that uses it.

### 2.2 Skills to install, by phase (paths relative to `plugins/`)

**Design foundations:** `website-dev-ux-product/skills/ux-design-from-scratch`, `ux-color`, `ux-typography`, `ux-layout-spacing-grids`, `ux-iconography` (all in `website-dev-ux-product/skills/`), `website-dev-design-taste/skills/design-taste-frontend`, `website-dev-mengto-collection/skills/no-ai-design-slop` (a quality gate on every screen), `website-dev-mengto-collection/skills/beautiful-shadows`.

**Motion and 3D:** from `website-dev-gsap/skills/`: `gsap-core`, `gsap-react`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-utils`, `gsap-performance`; from `website-dev-mengto-collection/skills/`: `animation-systems`, `cinematic-gsap-lenis-motion-system`, `gsap-scrolltrigger-storytelling`, `masked-reveal`, `3d-feature-objects`, `build-threejs-scroll-worlds`, `optimize-web-animations`; from `website-dev-emil-motion/skills/`: `emil-design-eng`, `animation-performance`, `choreograph`, `remove-animations`.

**Screens and components** (in `website-dev-ux-product/skills/`): `ux-login-signup`, `ux-onboarding`, `ux-dashboard`, `ux-tables`, `ux-cards`, `ux-inputs-and-forms`, `ux-selection-controls`, `ux-buttons`, `ux-navigation`, `ux-menus`, `ux-search`, `ux-modals-and-dialogs`, `ux-tooltips`, `ux-empty-states`, `ux-loaders-and-progress`, `ux-error-recovery`, `ux-notifications-and-toasts`, `ux-activity-feed`, `ux-settings`, `ux-microcopy`, `ux-contact-support`, `ux-landing-page`; plus `website-dev-mengto-collection/skills/product-proof-saas`.

**Audit and verification (used in Sections 15 and 16):** `ux-heuristics-audit`, `ux-accessibility-audit`, `ux-aesthetics-audit`, `ux-mobile-responsiveness-audit`, `ux-microcopy-audit`, `ux-information-architecture-audit`, `ux-dark-patterns-audit`, `ux-design-review` (in `website-dev-ux-product/skills/`); `website-dev-interface-guidelines/skills/web-interface-guidelines`; `improve-ui`, `baseline-ui`, `fixing-accessibility`, `fixing-metadata`, `fixing-motion-performance` (in `website-dev-ui-polish/skills/`); `website-dev-emil-motion/skills/break-ui`; and from `website-dev-mengto-collection/skills/`: `audit-ai-design-slop`, `stitched-full-page-capture` (reliable full-page screenshots), `workflow-score-to-target` (score every screen out of 10 and raise it), `audit-verify-explain-grade-5` (prove every claim with evidence) and `iterate-until-verified` (the final loop).

Skip `ux-checkout-payment`. Record in `docs/SKILLS_USED.md` each skill, how it was installed, and which screens or systems it shaped.

---

## 3. The product

**Problem:** a 1,200-seat convention centre in Hassan books 180 weddings a year from a diary on the manager's desk. In peak muhurtham season two families were promised the same morning, a ₹1,50,000 cash advance was never entered, and the GST invoice for a corporate event had the wrong tax split.

### 3.1 Key definitions (use these exact meanings everywhere)

- **Venue:** the tenant, with halls, slots, rate cards, policies, GST settings, people, vendors and a plan.
- **Hall and combination:** a bookable space with seated and floating capacity; a **combination** (Main Hall with Dining Hall) occupies each of its halls.
- **Slot:** a named time block for a hall on a date (Morning muhurtham 6:00 to 14:00, Evening reception 17:00 to 23:00, Full day), with set-up and clean-up buffers.
- **Muhurtham day:** an auspicious date the venue marks or imports for the year (Mantapa never calculates it), with its own pricing and shorter hold times.
- **Occupancy:** one hall, date and slot taken by a **hold** (pencilled in, expires at a set time), a **booking** (inked: confirmed by a recorded advance) or a **block** (maintenance, the owner's own use). At most one active occupancy per hall, date and slot, ever.
- **Enquiry:** a family or company asking about dates, with source, event type, preferred dates, guests, budget and pipeline stage; a slot can have a **waitlist** of enquiries.
- **Quote:** a versioned price built from the rate card, packages and add-ons, with taxes, discount, payment schedule and cancellation policy; the family accepts one version in their portal.
- **Payment on record:** money the venue received in its own account (UPI, transfer, cash, cheque or card), verified by the accountant, each with its GST document.
- **GST documents:** receipt voucher (advance), tax invoice, refund voucher, credit note and bill of supply, each in its own numbered series per financial year.
- **Vendor booking:** a caterer, decorator, photographer, musician or other vendor attached to an event with its price, their share and any commission.
- **Event:** a booking from planning to settlement: guests, menu, run sheet, checklists, readings, damages and the refundable deposit.

### 3.2 Roles and permissions (enforce on the server for every endpoint)

| Permission | Platform admin | Venue owner | Manager | Front desk | Accountant | Vendor | Family (portal link) |
|---|---|---|---|---|---|---|---|
| Admin console, plans, watermark | Yes | No | No | No | No | No | No |
| Venue, halls, slots, rate cards, policies, team | No | Yes | Yes, except team | No | No | No | No |
| Calendar | No | Yes | Yes | Yes | View | Their event dates | Their event |
| Enquiries, holds and waitlists | No | Yes | Yes | Yes | View | No | No |
| Override a hold, block dates, extend a hold twice | No | Yes | Yes | No | No | No | No |
| Quotes (discounts above the limit need approval) | No | Yes | Yes, approves | Yes | View | No | Accept their quote |
| Record payments | No | Yes | Yes | Yes, needs verification | Yes, verifies | No | See their receipts |
| GST settings, invoices and credit notes | No | Yes | View | No | Yes | No | Download their documents |
| Cancellations and refunds | No | Approves | Requests | Requests | Records | No | Request |
| Vendors and vendor bookings | No | Yes | Yes | View | Ledger | Their bookings | Contacts for their event |
| Reports | No | Yes | Yes | Pipeline only | Finance | Their statement | No |
| Reset demo data, delete venue | No | Yes | No | No | No | No | No |

Hide controls a role cannot use, or disable them with a tooltip saying why.

---

## 4. Routes

**Public:** `/` landing (Section 12.1) with the product film right after the introduction (Section 13), `/v/:slug` (a venue's public page: halls, photos, a month view showing only Free, Few slots left or Booked, an enquiry form and the availability chat), `/p/:token` (a family's private portal), `/vendor` (vendor sign-in), `/login`, `/forgot-password`, `/reset-password/:token`, `/invite/:token`, `/guides` (feature clips), `/privacy`, `/terms`, `/humans.txt`, 404.

**Staff app:** `/app` (Today), `/app/calendar` (month, week and year views by hall), `/app/calendar/:date` (day panel), `/app/enquiries` (pipeline board and list) and `/app/enquiries/:id`, `/app/holds` (all holds with countdowns and waitlists), `/app/quotes/:id` (builder, versions, preview), `/app/bookings` and `/app/bookings/:id`, `/app/payments`, `/app/documents` (GST documents by series), `/app/vendors` and `/app/vendors/:id`, `/app/inbox` (WhatsApp simulator threads and assistant hand-offs), `/app/reports`, `/app/settings` (halls, slots, muhurtham days, rate cards, packages, policies, GST, series, team), `/app/activity`, `/app/design-system`, `/app/about`.

**Vendor portal:** `/vendor/app` (event requests to accept or decline, upcoming events with run-sheet times, their share ledger and commission statement).

**Platform admin:** `/admin`, `/admin/venues`, `/admin/plans`, `/admin/watermark`, `/admin/system`.

**Shells:** the staff app has a collapsible sidebar (Today, Calendar, Enquiries, Holds, Bookings, Payments, Documents, Vendors, Inbox, Reports, Settings) and a phone bottom bar (Today, Calendar, Enquiries, Inbox, More); the portal and vendor app are single-column; all carry notifications where relevant, a dismissible demo banner and the Section 14 credit.

---

## 5. Core flows that must work end to end

1. **Demo sign-in** with "Try a demo account" chips, plus "Open a demo family portal" and "Open the WhatsApp simulator".
2. **Enquiry to answer:** a message "is 14 February free?" in the WhatsApp simulator gets the assistant's answer from the live calendar (which halls and slots are free, the rate band, a muhurtham note) and an offer to pencil a hold or book a site visit; the thread appears in the inbox and creates an enquiry.
3. **Pencil a hold:** the front desk holds Main Hall, morning, for 48 hours (24 on a muhurtham day); a second attempt on the same slot is refused with the holder's stage; reminders go out; an unextended hold expires on time and the first family on the waitlist is offered the date.
4. **Quote and accept:** a quote from the rate card, catering per plate and decor; a discount above the front desk's limit waits for the manager; the family accepts in the portal with their name and signature.
5. **Record the advance:** the front desk records a UPI advance with its UTR, the accountant verifies it, a receipt voucher is issued, and the hold is inked into a booking.
6. **Plan the event:** guest count, menu, timings and documents in the portal; vendors requested and accepted in the vendor portal; the run sheet built.
7. **Event day and settlement:** checklists, meter readings, a damage note with a photo, the final tax invoice adjusting the advances, the deposit refunded less damage, and vendor shares and commission settled on the ledger.
8. **Cancel and refund:** the policy computes the refund by days before the event, the owner approves, a refund voucher (or credit note after an invoice) is issued, and the date goes to the waitlist.
9. **Reports:** occupancy, muhurtham-day use, the enquiry funnel, booked against collected, dues and commissions.
10. **Invite, password reset and reset demo data** work end to end in demo mode (Section 10, item 3).

---

## 6. Design system (follow it exactly)

The source of truth for every pixel and motion. Write it into `DESIGN.md` before feature code, implement it as tokens (Section 6.9), and build every screen only from these tokens and components. If a skill suggests a change, log it in `docs/DECISIONS.md` and update `DESIGN.md` first.

### 6.1 Theme: "Pencil and ink"

Warm, festive and trustworthy, like a good venue's booking register: cream paper, deep kumkum ink for what is confirmed, graphite pencil for what is only held, and marigold for muhurtham days. A hold becoming a booking is the signature moment; the calendar is the home of the product and must read at a glance. No surface gradients, glass, neon, purple, gold foil effects, clip-art couples, emoji icons or stock wedding photos in the app.

### 6.2 Colour tokens

| Token | Light (default) | Dark | Use |
|---|---|---|---|
| `--bg` | `#FAF7F2` | `#12100E` | App background |
| `--surface` | `#FFFFFF` | `#1B1815` | Cards, calendar cells, documents |
| `--surface-2` | `#F2ECE2` | `#26211C` | Hover, inputs at rest, weekends |
| `--line` | `#DED5C8` | `#3B342D` | Hairlines, calendar grid |
| `--ink` | `#1D1713` | `#F4EEE6` | Text |
| `--ink-2` | `#5F554B` | `#BBB0A3` | Secondary text |
| `--primary` | `#8C1D2E` | `#F2A3AA` | Primary buttons, links, focus ring, booked (inked) slots |
| `--on-primary` | `#FFFFFF` | `#3A0A12` | Text on primary |
| `--hold` | `#3C5A8A` | `#93B2E6` | Held (pencilled) slots, always with hatching and a countdown |
| `--free` | `#2E7D4F` | `#5FD394` | Free slots, verified payments |
| `--blocked` | `#77706A` | `#8D857D` | Blocked slots, cross-hatched |
| `--marigold` | `#C77A00` | `#F5B83D` | Muhurtham markers and highlights; graphics and large text only |
| `--danger` | `#B42318` | `#FF6B5E` | Overdue dues, conflicts, destructive actions |
| `--info` | `#2F6B73` | `#7CC7CF` | Notices, simulated labels |

Rules: text meets WCAG 2.2 AA and graphics 3:1 in both themes; a slot's state is always shown by a word, an icon and a fill pattern (outline for Free, hatching for Hold, solid for Booked, cross-hatch for Blocked), never by colour alone; money is always shown with the ₹ sign and Indian grouping.

### 6.3 Typography

**Fraunces** (600, 700) for the landing display, page titles and document headings; **Manrope** (400 to 800) for the interface; **IBM Plex Mono** (400, 500) for document numbers, UTRs, GSTINs and SAC codes; **Noto Sans Kannada** and **Noto Sans Devanagari** (400 to 700) for the portal, messages and bilingual document lines. Only these weights, `font-display: swap`, self-hosted.

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `display` | 64 / 68 (clamp 40 to 64) | Fraunces 700 | Landing hero only |
| `h1` | 30 / 36 | Fraunces 600 | Page titles, quote and invoice titles |
| `h2` | 20 / 28 | Manrope 700 | Section titles |
| `h3` | 16 / 24 | Manrope 700 | Card titles |
| `body` | 15 / 24 | 400 | Default text |
| `body-sm` | 13 / 20 | 400 | Tables, meta, calendar chips |
| `label` | 12 / 16 | 600 | Labels, pills (sentence case) |
| `figure-xl` | 40 / 44 | Manrope 800, tabular | Totals, occupancy, dues |

Formats: "₹12,50,000", "Sun, 14 Feb 2027", "Morning muhurtham · 6:00 to 14:00", "Hold ends in 21 h 40 m", "RV/26-27/0042", "UTR 402918736521"; sentence case.

### 6.4 Space, layout, shape and depth

- Spacing tokens 4, 8, 12, 16, 20, 24, 32, 40, 56, 80. Page padding 24 (16 on phones); 24 between page header and content; 32 between sections; 16 inside cards; 8 between an icon and its label.
- The calendar uses the full width (week: halls by days; month: days with stacked slot chips; year: occupancy heat; phones: a list of days); other screens use a 12-column grid (max 1440 px) with a detail panel from 1280 px.
- Control heights 32, 40 and 48; touch targets at least 44 × 44 on phones. Radius 4 (chips, inputs), 8 (buttons, cards), 14 (dialogs, phone and browser frames). Shadows from `beautiful-shadows`: `shadow-1` (popovers), `shadow-2` (dialogs, frames).
- **Toran motif:** a thin scalloped line of small mango-leaf arcs under the landing hero and at the top of quotes and the family portal; the logo is a mantapa (four pillars under a curved canopy) in a rounded tile; nowhere else.

### 6.5 Components and states

Build once in `client/src/components/ui/`: the standard set (Button, form controls, Tabs, Dialog, Sheet, Popover, Tooltip, Toast, CommandMenu, Skeleton, EmptyState, ErrorState, StatusPill, KPI, ChartCard, DataTable, PageHeader) plus **CalendarMonth**, **CalendarWeek**, **CalendarYear**, **SlotChip** (Free, Hold with countdown ring, Booked, Blocked; muhurtham marker), **DayPanel**, **ConflictNotice**, **WaitlistList**, **EnquiryBoard**, **WhatsAppThread**, **AssistantAnswer** (with the facts used), **QuoteBuilder**, **QuotePreview**, **SignatureField**, **PaymentSchedule**, **RecordPaymentForm**, **VerifyQueue**, **DocumentPreview** (every document type), **DuesAging**, **VendorRequest**, **ShareLedger**, **RunSheet**, **Checklist**, **MeterReading**, **DepositSettlement**, **OccupancyChart**, **FunnelChart**, **SimulatedBanner**, **BrowserFrame** (film), **Credit** and **WhatsAppButton** (Section 14). Every interactive component has hover, active, focus-visible (2 px `--primary` ring, 2 px offset), disabled and loading states.

### 6.6 Motion system (GSAP)

Motion is calm and celebratory only at the right moment. Tokens in `client/src/motion/tokens.ts` (the film uses `film/tokens.ts`): durations `xs` 0.1 s, `sm` 0.18 s, `md` 0.3 s, `lg` 0.5 s, `hero` 0.9 to 1.2 s (landing only); eases `power3.out` (enter) and `power2.in` (exit); stagger 0.03 s (max 20 items); entrance offsets 8 to 12 px.

**Primitives** (scoped `useGSAP`): `<Reveal>`, `<Stagger>`, `usePageTransition`, `useFlipList`, `<DrawLine>`, `useCountTo`.

**Signature moments:** (1) **Inking:** when a verified advance turns a hold into a booking, the hatched chip fills with `--primary` left to right (0.45 s) and its ring closes. (2) **Countdown:** hold rings drain in real time and pulse once in the last hour. (3) **Quote total:** totals count to new values and lines Flip into order. (4) **Month turn:** the calendar slides a month as grid lines draw in.

**Rules:** animate only `transform`, `opacity` and SVG strokes; nothing over 0.5 s in the app; final values always in the DOM immediately for screen readers; `gsap.matchMedia()` makes everything instant under reduced motion; kill ScrollTriggers on route change.

### 6.7 3D system (React Three Fiber)

Only on the landing page and the staff sign-in side panel; never on working screens, the portal or documents.

- **"The hall wakes up":** a low-poly hall with a mantapa stage (four pillars, a curved canopy), rows of chairs and strings of lights. Scrolling takes it from dim and empty (an enquiry) to a graphite outline round the stage (a hold) to warm lights, marigold garlands and filled chairs (the booking inked). A slow pointer-tilted drift (up to 6°) on sign-in.
- **Build and fallbacks:** simple bevelled geometry, instanced chairs and lights, one key light, a contact shadow, token colours; lazy (under 200 KB gzip); `<Canvas dpr={[1, 1.5]} frameloop="demand">`, paused off screen; a WebP poster without WebGL, under reduced motion or Save-Data, or with 4 GB of memory or less. LCP never waits for 3D.

### 6.8 Icons and imagery

lucide-react at 1.5 px stroke, 16 or 20 px, with a word. Venue photos are the venue's uploads (seeded with generated, clearly illustrative hall images, no real venues or people); payment apps and banks appear in plain text, never as logos.

### 6.9 Enforcement and the living style guide

1. **Single source:** `client/src/styles/tokens.css` holds every variable for both themes; `tailwind.config.ts` **replaces** (not extends) the colour, font size, radius, shadow and spacing scales; charts, documents, the portal and the film read the same tokens.
2. **Lint:** `npm run lint:design` fails on colour literals and pixel font sizes outside the token files, on Tailwind arbitrary values, and on `gsap` calls that skip the motion tokens.
3. **Living style guide** at `/app/design-system`: tokens with contrast ratios, every component in every state (each slot state with and without a muhurtham marker, each enquiry stage, each document type), motion with replay, the 3D scene, the film layouts and the Credit component.
4. **Visual regression:** Playwright screenshots of the style guide, twelve key screens (calendar month, week and year, a quote, the portal and an invoice included) and one frame of each film layout in both themes, locked after the Section 15 audit.
5. **Design conformance check** after every phase, logged in `docs/DESIGN_CONFORMANCE.md`.

---

## 7. Data model (Manus database through Drizzle ORM)

Tables in `server/src/db/schema/`, migrations with drizzle-kit applied on boot. Every tenant table has `id`, indexed `venue_id`, `created_at`, `updated_at`. Money is stored as integer paise; payments, documents, ledger entries and the audit log are append-only (corrections are new rows that reverse old ones).

**Identity:** `users` (email unique, password_hash, role, language, failed_logins, locked_until), `sessions`, `venues` (city, state code, address, GSTIN or unregistered, composition and e-invoicing flags, payee details, settings), `memberships`, `invites`, `password_resets`, `vendors` (category, phone, optional GSTIN, commission rate), `vendor_users`, `venue_vendors`.

**Calendar:** `halls` (seated, floating, photos), `hall_combinations`, `combination_halls`, `slots` (start, end, buffers), `muhurtham_days`, `blocks`, `occupancies` (hall, date, slot, kind (hold, booking, block), source, status, `active_key`), `holds` (enquiry, expires_at, extensions, status (active, expired, released, converted)), `waitlist_entries` (position, offered_at, response).

**Sales:** `customers` (phone, email, address, optional GSTIN, ID type and last four digits only), `enquiries` (source, event type, preferred dates, guests, budget band, stage, lost_reason, owner, next_follow_up), `site_visits`, `rate_cards` (hall or combination, slot, season (muhurtham, peak, regular, off-season weekday), price), `packages` (items, SAC code, GST rate), `quotes` (version, status (draft, awaiting approval, sent, accepted, superseded, expired), lines, discount, approved_by, taxes, totals, schedule, policy snapshot, valid_until, acceptance name, signature, time and IP), `bookings` (quote, customer, date, halls and slots, guests, status (confirmed, completed, cancelled), deposit).

**Money:** `payment_schedules`, `payments` (amount, mode (UPI, bank transfer, cash, cheque, card at venue), reference (UTR, cheque number, or last four digits), received_on, recorded_by, verified_by, status (to verify, verified, bounced, reversed)), `refunds`, `deposits` (held, deductions, refunded), `documents` (type, series, number, financial year, date, place of supply, lines with SAC, rate and taxable value, CGST, SGST, IGST, totals, amount in words, linked documents, recorded IRN fields, pdf_path, status), `document_series` (type, prefix, financial year, next number).

**Vendors and events:** `vendor_bookings` (service, price, commission, status (requested, accepted, declined, done)), `ledger_entries` (kind (allocated, paid to vendor, commission due, commission received), amount, reference), `run_sheets`, `run_items`, `checklists`, `checklist_items`, `meter_readings` (with photos), `damage_notes` (photo, amount).

**Messaging and system:** `wa_threads` and `wa_messages` (simulator: direction, text, language, assistant facts JSON, handed_off), `message_templates`, `consents` (customer, channel, given_at), `notifications`, `outbox`, `audit_log`, `jobs`, `job_runs`, `videos`.

**Invariants (unit-tested):** at most one active occupancy per hall, date and slot, enforced by a unique index on `active_key` (set to hall, date and slot while active and NULL otherwise) and taken inside a transaction that locks the rows, so 20 simultaneous attempts on one slot give exactly one winner; a combination occupies every hall in it; a booking needs an accepted quote and a verified payment; document numbers are unique and consecutive within a series and financial year and never reused; the sum of a booking's verified payments, refunds and invoice adjustments always reconciles; ledger entries for a vendor booking never exceed the amount allocated; cross-venue access is impossible.

---

## 8. Seed data

`npm run seed` is idempotent (demo venues only), deterministic (`faker.seed(30)`) and dates everything relative to today, except that it always places a booking on the evening of the next 14 February in the Main Hall so the film's question has an interesting answer; "Reset demo data" in settings re-runs it. Venues, families, vendors and people are fictional; demo GSTINs use the format with the obviously fake PAN part `AAAAA0000A` and a correct check character, and every demo document carries a "DEMO" mark; tax rates and SAC codes on demo items are labelled "Demo values: confirm with your accountant".

**Kaveri Convention Centre (demo), Hassan, Karnataka:** Main Hall (1,200 seated), Mini Hall (300), Dining Hall (600 a sitting) and Lawn (800), with Main and Dining as a combination; three slots; 40 muhurtham days for the coming year marked as imported; rate cards for four seasons; veg catering packages per plate, decor packages, 20 rooms and add-ons; a cancellation policy by days before the event; 18 months of activity: about 230 enquiries in every stage, 170 settled events, 60 upcoming bookings, 18 active holds (three ending today) with waitlists, multi-version quotes and one discount awaiting approval, payments in every mode (one bounced cheque), one cancellation with a refund voucher, one credit note, and WhatsApp threads in English, Kannada and Hindi.

**Vendors:** Annapurna Caterers (demo), Mallige Decor (demo), Chitra Studio (demo, photography and video), Mangala Vadya (demo, nadaswara and band), Prakash Lights and Sound (demo), with requests, acceptances, ledgers and commission statements.

**Gokula Kalyana Mantapa (demo), Mysuru:** one hall, two slots and a few bookings, to prove isolation.

**Demo accounts (password `Demo@12345` for all):**

| Email | Role | Scope |
|---|---|---|
| `owner@kavericonvention.demo` | Venue owner | Kaveri Convention Centre |
| `manager@kavericonvention.demo` | Manager | Kaveri Convention Centre |
| `desk@kavericonvention.demo` | Front desk | Kaveri Convention Centre |
| `accounts@kavericonvention.demo` | Accountant | Kaveri Convention Centre |
| `orders@annapurnacaterers.demo` | Vendor | Annapurna Caterers' bookings |
| `owner@gokulamantapa.demo` | Venue owner | Gokula Kalyana Mantapa |
| `admin@mantapa.demo` | Platform admin | All (admin console) |

With `DEMO_MODE=true` the sign-in page shows "Try a demo account" chips, a link to a seeded family portal and a link to the WhatsApp simulator, each clearly labelled.

---

## 9. Calendar, holds, enquiries, assistant, quotes, payments, GST documents, vendors and events

Business logic lives in `server/src/domain/` and `shared/` as pure, unit-tested functions; routes only validate, authorise and call them. All money arithmetic is in integer paise with one rounding rule, in `shared/money.ts`.

### 9.1 Calendar and the no-double-booking rule

Every hold, booking and block writes **occupancy rows** for each hall it covers (a combination writes one per hall) in one transaction that locks that hall's rows for the date; the unique `active_key` index is the final guard, and a conflict returns `409` naming the holder and their stage, never a silent overwrite. Set-up and clean-up buffers count when slots meet. Views read one aggregated endpoint and update live over Server-Sent Events; the public page shows only Free, Few slots left or Booked. Muhurtham days are imported from a CSV or marked by hand and change pricing and hold rules only.

### 9.2 Holds, expiry and the waitlist

A hold pencils a hall, date and slot for an enquiry: 48 hours by default (24 on a muhurtham day, set per venue); front desk may extend once and a manager once more; a family may hold at most two dates. Reminders go at half time and two hours before expiry. A job expires holds on the minute, and every read re-checks expiry, so an expired hold never blocks anyone. On expiry, release or cancellation the slot's **waitlist** is offered in order, each family getting a 12-hour first refusal. A hold becomes a booking only when its quote is accepted and an advance is verified; the chip is then inked.

### 9.3 Enquiries and the pipeline

Enquiries come from the WhatsApp simulator, the public form and chat, walk-ins and calls; duplicates by phone are merged. Stages: New, Contacted, Site visit, Quoted, On hold, Won, Lost (price, date taken, chose another venue, postponed, other). Each has an owner, a next follow-up and a timeline; overdue follow-ups appear on Today; dragging between stages enforces the rules (Won needs a booking).

### 9.4 Availability assistant (WhatsApp simulator and public chat)

1. **Understand:** a deterministic parser in `shared/dates.ts` reads Indian date forms ("14 Feb", "14/2" as day first, "14-02-2027", "next Sunday", "any Sunday in February", English, Kannada and Hindi month names); a past date means next year. Manus's built-in LLM extracts only the intent (availability, price, visit, hold, a person) and slots (dates, guests, event type) into a Zod schema; if it disagrees with the parser, the parser wins and the assistant asks.
2. **Answer from the database only:** confirm the date in words ("Sunday, 14 February 2027, a muhurtham day"), list free halls and slots for the guest count, give the rate band from the rate card, and offer "Pencil a hold" or "Book a site visit". It never promises a date, never gives a figure not in the rate card, never discusses tax, and says "Our team will confirm" otherwise.
3. **Act within limits:** chat holds wait for staff approval in the inbox unless the venue turns on automatic holds; each reply stores the facts it used; "talk to a person" hands off at once; out of hours it says when someone will reply.
4. **Voice:** short replies in the family's language (English, Kannada or Hindi), signed as the venue's assistant, never pretending to be a person.

### 9.5 Quotes and acceptance

The builder starts from the rate card for the hall or combination, slot and season, then adds catering per plate × guests, decor and other packages, rooms and add-ons, each line with its SAC code and GST rate from settings. A discount above the front desk's limit (default 5 %) waits for a manager. The quote shows taxes, the payment schedule (for example 25 % to confirm, 50 % thirty days before, the rest seven days before), the refundable deposit, the cancellation policy and a validity date. Sending creates a version and a portal link; the family accepts one version with their typed name and a drawn signature, and the quote locks.

### 9.6 Payments on record (no money moves through Mantapa)

Payment requests show the amount, due date, purpose and the venue's own payee details as text. When money reaches the venue's bank or UPI app, staff record the mode and reference (UTR, cheque number, or a card's last four digits); the accountant verifies it against the statement, and only verified payments count. Each verified advance gets a receipt voucher; a bounced cheque reverses its payment and voucher with new entries. Dues follow the schedule, with reminders before and after due dates. In demo mode the portal has a labelled "Simulate the family's payment" button.

### 9.7 GST documents (prepared from the venue's settings, no tax advice)

- **Settings:** GSTIN (or unregistered), state, composition and e-invoicing flags, each package's SAC code and rate, tax on advances, and document series, under the note "Mantapa prepares documents from the codes and rates you set. Confirm them with your accountant."
- **Documents:** a **receipt voucher** for each verified advance; a **tax invoice** after the event that adjusts the advances already taxed; a **refund voucher** when an advance is refunded without a supply; a **credit note** for a reduction after an invoice; a **bill of supply** for unregistered or composition venues. Each carries the fields the CGST Rules require, including a consecutive number unique within its financial year (at most 16 characters), place of supply, SAC, taxable value, rate, tax and the total in figures and words.
- **Tax split:** the place of supply defaults to the venue's state for services at the venue (CGST and SGST); the accountant can change it on a document, which switches to IGST; totals always reconcile.
- **E-invoicing and exports:** Mantapa does not connect to the government's invoice registration portal; if the venue marks e-invoicing as applicable, B2B invoices show "IRN required" with fields to record what the venue obtained. A monthly CSV and PDF bundle goes to the accountant; Mantapa files nothing.

### 9.8 Vendors, shares and commission

A vendor booking sends a request to the vendor portal to accept or decline. When a family pays the venue for a vendor's service, the accountant allocates it on the **share ledger**; payment to the vendor (made outside Mantapa) is recorded with its reference; commission due and received are separate entries. Vendors see requests, events with run-sheet times and their statement; the venue sees a commission statement per vendor and month, marked "No payment collected".

### 9.9 Event day, settlement, cancellations and reports

- **Event day:** a run sheet shared with vendors; set-up and hand-over checklists; electricity and generator readings with photos; damage notes with photos and amounts.
- **Settlement:** deductions from the deposit acknowledged by the family in the portal, the final tax invoice, the deposit refund recorded, the booking closed.
- **Cancellation:** the policy computes the refund by days before the event; staff request, the owner approves, the accountant records the refund and its document; the date goes to the waitlist.
- **Reports:** occupancy by hall, slot and month, muhurtham-day use, the enquiry funnel by source with lost reasons, booked against collected, dues by age, refunds and vendor commissions, each with drill-down and CSV export.

### 9.10 Jobs (database queue and node-cron, logged in `job_runs`; idempotent and locked)

Hold expiry every minute, reminders, waitlist offers and time-outs, quote expiry, follow-up nudges, document PDFs, the monthly accountant bundle, portal link expiry and notifications.

---

## 10. Authentication and security

1. **Passwords and sessions:** bcrypt (cost 12) or argon2id, at least 10 characters with a letter and a number, common passwords rejected; a random 32-byte token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie `mt_session`, 12 hours sliding; only hashes stored; lockout for 15 minutes after 5 failed attempts; sign-ins audit-logged.
2. **Step-up:** overriding holds, approving discounts, verifying or reversing payments, cancelling documents, approving refunds, changing GST settings and exporting data ask for the password again (valid 10 minutes).
3. **Reset and invites:** hashed, single-use tokens (reset 30 minutes, invites 7 days) sent to the simulated outbox; with `DEMO_MODE=true` the link also shows on screen, labelled "Demo mode: this link would be emailed."
4. **Isolation:** `requireVenue` scopes every query; vendors see only their bookings; portal links (random 32-byte tokens, stored hashed, expiring 30 days after the event, revocable) open only their event; tests try cross-venue, cross-vendor and cross-family access and expect 404.
5. **Money and documents:** recorded payments and issued documents are never edited or deleted, only reversed or cancelled with a reason, and every change is audit-logged.
6. **Personal data (DPDP):** collect only what an event needs; never store Aadhaar or full card or bank numbers (ID type and last four digits only); record consent before messaging a family; families can download their data or ask for deletion in the portal (documents the law requires the venue to keep are retained and listed); rate-limit the public page, chat and portal; the assistant never reveals another family's details.

---

## 11. API (`/api/v1`)

REST JSON with shared Zod schemas; errors as `{ error: { code, message, fields? } }`; `409` with details on any occupancy conflict; idempotency keys on every money and document call; cursor pagination (max 100); Server-Sent Events for calendar and inbox updates.

Resource groups: `auth`, `venues`, `team`, `halls`, `slots`, `muhurtham`, `calendar`, `holds` (create, extend, release, convert), `waitlists`, `enquiries`, `quotes` (versions, approve, send), `portal` (token-scoped), `bookings`, `payments` (record, verify, reverse), `refunds`, `documents` (issue, cancel, PDF, exports), `vendors`, `ledger`, `events` (run sheets, checklists, readings, damages, settlement), `wa` (simulator, threads, hand-off), `assistant`, `public` (rate-limited), `reports`, `notifications`, `videos` and `admin/*`.

---

## 12. Screens

Every screen has loading skeletons, an empty state with one clear next action, an error state with retry, and works at 360 px.

- **Today:** events today and tomorrow with run-sheet times, holds ending soon, follow-ups due, payments to verify, dues late, vendor requests pending.
- **Calendar:** month, week and year views by hall with SlotChips, muhurtham markers and filters; the DayPanel with each slot's holder, countdown, waitlist and quick actions (hold, block, open booking).
- **Enquiries and holds:** EnquiryBoard and list with filters by source, stage, date and owner; enquiry detail with timeline, WhatsApp thread, holds, quotes and site visits; the holds list with countdowns and waitlists.
- **Quotes and bookings:** QuoteBuilder and QuotePreview with versions; booking tabs for overview, payments, documents, vendors, planning, run sheet, settlement and activity.
- **Payments and documents:** received, to verify, due and refunds; the document register by series with previews, PDFs and the accountant bundle.
- **Vendors and inbox:** vendor list and detail with ledger and statement; the WhatsApp simulator inbox with assistant answers, facts used and hand-offs.
- **Reports, settings, activity, admin, about and design system:** as in Sections 4, 6.9, 9 and 14.
- **Portals:** the family portal (quote to accept, schedule with payee details, documents, event forms, vendor contacts, rules, deposit settlement, messages, "Download or delete my data") and the vendor portal (requests, events, ledger, statement).

### 12.1 Landing page (for owners and managers of halls and kalyana mantapas)

Sections in order:

1. **Introduction (hero):** "Every date, advance and invoice in one calendar." with the hall 3D scene, a one-line explanation, "Ask the demo venue on WhatsApp" (opens the simulator) and "Watch the product film" (smooth-scrolls to the film and focuses its play button).
2. **Product film, immediately after the introduction** (Section 13.8). Nothing may be placed between the hero and this section.
3. Three short statements: one date promised twice, an advance nobody wrote down, an invoice typed in a hurry.
4. The pinned scroll story: a WhatsApp enquiry, a hold that expires on its own, a quote accepted in the portal, the advance verified and the date inked, vendors, event day and settlement.
5. "Try it": the WhatsApp simulator against the demo venue's live calendar (labelled).
6. For every role, from owner to families.
7. Honest notes: Mantapa records payments and prepares documents; it never moves money, gives tax advice or files returns.
8. FAQ; final call to action.
9. Contact us: WhatsApp +91 8861 241984 (Section 14.3).
10. Footer with the mydesignnexus credit and contact (Section 14).

Use SplitText for the hero line once and Lenis for smooth scroll. No invented customer logos, testimonials, statistics or brand logos.

---

## 13. Product film (professional narrated SaaS video)

Make one polished product film that explains every main feature: narrated, chapter by chapter, with the message on the left and the real app in a browser frame on the right, in the format of mydesignnexus's product videos. **If a reference video (for example `swagata-desk-demo.mp4`) is attached to this task, study it frame by frame and match its layout, pacing and sound; this section describes it.** Produce the film after the Section 15 and 16 audits pass. Everything lives in the `film/` workspace; `npm run film` runs the whole pipeline, sync check included.

### 13.1 Format

| Property | Requirement |
|---|---|
| Size and rate | 1920 × 1080, 30 fps (plus a 1280 × 720 version) |
| Length | 100 to 130 seconds |
| Structure | Introduction, seven feature chapters numbered "02 / 08" to "08 / 08", then a contact outro |
| Chapter length | 11 to 15 seconds, cut on the first word of the chapter's narration |
| Narration | Generated by Manus, about 140 words a minute, about 250 to 300 words in total |
| Sound | Voice over a soft royalty-free music bed, mixed continuously from first frame to the fade-out |
| Persistent elements | Logo and product name top left, chapter counter top right, the "mydesignnexus" badge bottom right on every frame |

### 13.2 Layouts (pixel positions at 1920 × 1080; build them as React scenes in `film/`)

**Introduction (01, about 12 seconds):** like the reference, the introduction and chapters use the light theme and the outro uses the dark theme. Light `--bg` background with two large soft circles (pale kumkum cut off at the top right, pale marigold at the bottom left). Left column from x 110: logo tile (60 px, the mantapa) and "Mantapa" in Fraunces 44 px bold; an uppercase eyebrow pill ("BOOKINGS FOR HALLS AND MANTAPAS"); a 68 px Fraunces bold headline, at most four lines ("Every date, advance and invoice in one calendar."); a 30 px Manrope subline in `--ink-2`; outlined chips ("Holds that expire on their own", "Advances on record", "GST documents ready"). Right: a BrowserFrame (about 860 × 620, radius 16, `shadow-2`, window dots, URL pill "mantapa.app/app/calendar") showing the month view with pencilled holds, inked bookings and muhurtham markers. At about 4 seconds a `--primary` callout card pops in over the frame's lower left corner ("14 Feb morning: pencilled in" / "Releases itself in 48 hours").

**Feature chapter (02 to 08):** same background without circles. Logo tile (40 px) and name at x 80, y 44; counter pill "03 / 08" top right. Left column x 80 to 620: eyebrow pill; a 50 px Fraunces bold headline, at most three lines; three 26 px Manrope bullets with 28 px filled `--primary` check circles, each at most two lines; at y 840 a highlight card (525 × 110, white, 2 px `--primary` border, 8 px accent bar inside the left edge, 26 px bold `--primary` title, 20 px subline). Right: a BrowserFrame from x 660, y 132 to x 1840, y 940, URL pill showing the real route, playing the chapter's screen clip.

**Contact outro (about 10 seconds):** full-bleed dark `--bg` (`#12100E`) with two large, slightly lighter circles. Centred: white logo tile (76 px) and "Mantapa" in white Fraunces 60 px bold; the two-line tagline "Every date promised once. / Every rupee on record." (52 px, white, bold); a 26 px line "Convention halls · Kalyana mantapas · Banquet halls | Calendar, quotes, advances, GST"; a white pill (about 980 × 78): "WhatsApp Contact: +91 8861 241984 · Start Free Today" in `#8C1D2E` Manrope 30 px bold; below it "Design & developed by mydesignnexus — https://www.mydesignnexus.in/" in 24 px bold light rose.

**Badge:** 192 × 52, radius 8, 24 px from the bottom and right edges, deep kumkum `#4A0E18`, "mydesignnexus" in white 20 px bold over "mydesignnexus.in" in 14 px, on every frame (semi-transparent white outline on the outro).

### 13.3 Chapters

| # | Eyebrow | Headline | Highlight card | Screen clip (real route) |
|---|---|---|---|---|
| 02 | ONE CALENDAR | Every hall, date and slot at a glance | No double bookings, ever | Calendar month, week and year with muhurtham days |
| 03 | HOLDS THAT LET GO | Pencil it in. It lets go on time. | The waitlist gets the next offer | A hold's countdown, a refused second hold, expiry and the waitlist offer |
| 04 | ANSWERS ON WHATSAPP | "Is 14 February free?" answered in seconds | Straight from the live calendar | The WhatsApp simulator, the assistant's answer, the hold request in the inbox |
| 05 | QUOTES FAMILIES ACCEPT | A quote in minutes, accepted on the phone | Discounts approved by the manager | QuoteBuilder, the family portal and the signature |
| 06 | ADVANCES ON RECORD | Every advance verified and receipted | GST vouchers and invoices ready | Recording a UPI advance with its UTR, verification, the receipt voucher, the date inked |
| 07 | VENDORS TOGETHER | Caterers, decor and photos in one place | Shares and commission on the ledger | A request accepted in the vendor portal, the share ledger and statement |
| 08 | EVENT DAY AND REPORTS | Event day runs to the minute | Occupancy and dues at a glance | The run sheet, deposit settlement, the final invoice and reports |

Write three bullets per chapter from the real features in Sections 3 to 12 (each under 60 characters). Every feature in the feature matrix (Section 16) must appear in a headline, bullet, highlight or narration line; record this in `film/coverage.md`, and fail the build if any row is missing.

### 13.4 Narration (generated by Manus)

- Write `film/script.json`: per chapter, its on-screen text and narration beats, each beat one sentence tied to one on-screen event (the cut, a bullet, a click in the clip, the highlight card).
- The first line: "Welcome to Mantapa. Every hall, every date and every advance, in one calendar that never promises the same muhurtham twice." Then the value line, two or three sentences per chapter, a credit line ("Designed and developed by MyDesignNexus.") and the close: "Contact us on WhatsApp at plus nine one, eight eight six one, two four one nine eight four, to get started free today."
- Speak only what is on screen, in the order it appears; plain, warm, confident Indian-English; no claims the product cannot back up, and never a suggestion that Mantapa moves money or gives tax advice.
- Generate the speech with **Manus's own voice output (text to speech)**, one WAV per beat at 48 kHz, with correct pronunciation of Mantapa ("mun-ta-pa"), Hassan and muhurtham, and amounts read the Indian way ("one lakh fifty thousand rupees"). Only if Manus voice output is unavailable, use a bundled offline Piper voice; never an API key, never a real person's voice. Note the voice and settings in `film/README.md`.

### 13.5 Timing: audio first, then picture

1. Measure each beat's duration and word timestamps (Manus speech to text, or bundled offline whisper.cpp) into `film/timeline.json`; leave 0.5 to 1.2 seconds between chapters.
2. Build one paused GSAP master timeline from `timeline.json`: the chapter cut lands on its first word; the headline rises in over 0.4 seconds; each bullet fades and slides in (12 px) as its phrase begins; the highlight card appears with the chapter's final clause; the browser frame eases from 0.98 to 1.0 scale over the chapter; cuts between chapters are hard cuts (or a 6-frame crossfade); the intro callout card pops in with its sentence; the outro holds until the audio has faded.
3. Record each chapter's screen clip from the real app and seeded workspace (headed Chromium under Xvfb at 1440 × 934, the frame's aspect ratio, captured with ffmpeg `x11grab` at 30 fps; Playwright `recordVideo` only as a noted fallback), driven by the same timeline so each click lands on the word that names it; frozen clock, cursor dot with click ripples, no demo banner; log each action's time, route and anchor text.

### 13.6 Render and mix

- Render frame by frame: open the film page in headless Chromium at 1920 × 1080, seek the master timeline and each embedded clip (`currentTime`, wait for `seeked`) for every frame at 30 fps, capture, and pipe the frames to ffmpeg.
- Music: a calm royalty-free bed the project owns (generated by Manus if it can make music, otherwise a soft pad synthesised in code), continuous, 10 to 12 dB under the voice while speaking and never louder than the voice.
- Master to −16 to −17 LUFS integrated with true peak at or below −1.5 dBTP; fade the voice and music out over the last 1.5 seconds.

| File | Format |
|---|---|
| `mantapa-product-film-1080p.mp4`, `-720p.mp4` | H.264 High, CRF 20, yuv420p, AAC 160 kbps at 48 kHz, `+faststart`; 1080p under 40 MB |
| `mantapa-product-film-1080p.webm` | VP9 with Opus |
| `clips/<chapter>.mp4` | Each chapter on its own with a 3-second mini outro (contact pill and credit), for `/guides` |
| `poster.webp`, `captions.en.vtt`, `chapters.vtt`, `transcript.md` | Poster from the intro once the callout card is visible; text from the script and measured timings |

MP4 metadata on every file: `title`, `artist` ("mydesignnexus") and `comment` ("Design & developed by mydesignnexus — https://www.mydesignnexus.in/").

### 13.7 Sync and quality check (must pass before publishing)

1. Transcribe the final mix with word timestamps and compare with `script.json`, the timeline and the recorder log: word error rate under 5 %; chapter cuts within ±200 ms of their first word; bullets and clicks within ±250 ms of their words; highlight cards within ±300 ms; the counter matching the chapter.
2. Sample one frame per second: the badge is present on every sample; OCR finds "+91 8861 241984" and "mydesignnexus.in" on the outro and the right headline on each chapter.
3. Sound: loudness and true peak within target; no clipping; no silence over 1.4 seconds before the final fade; music at least 10 dB under speech.
4. Watch and listen to the whole film with Manus's video understanding and confirm, chapter by chapter, that what is said is what is shown, in the same order, and that text is readable at 720p.
5. Write `film/SYNC_REPORT.md` (one row per beat: expected, actual, offset, status) and `film/QA.md`; fix and re-render until every row passes. Re-run `npm run film` whenever the interface changes.

### 13.8 On the landing page, directly after the introduction

- A section `id="film"` headed "See Mantapa in 2 minutes" (duration from the metadata) with a reserved 16:9 frame (max width 1120 px, radius 16, `shadow-2`), the poster and a large play button under the toran line.
- `<video controls playsinline preload="none">` with WebM then MP4 sources (720p below 768 px), English captions on by default and chapters; loads only when played; never autoplays with sound.
- Chapter chips that seek, "Read the transcript", "Voiceover generated with AI", and a "Questions? Chat on WhatsApp" button (Section 14.3).
- `/guides` shows the chapter clips; each landing feature section links to its clip. Store everything in Manus file storage with metadata in `videos`, served with range requests and immutable caching; `VideoObject` JSON-LD for each video; the hero, never the film, is the LCP element.

---

## 14. mydesignnexus credit, watermark and contact (in all code, every page and every video)

Mantapa is designed and developed by mydesignnexus. Add the credit, the "mydesignnexus" watermark and the WhatsApp contact in Phase 2, before feature code, so every file, screen and video starts with them.

### 14.1 One source of truth

`shared/credits.ts` holds the only copy of the wording and the contact; every other place imports it or is generated from it:

```ts
export const CREDIT = {
  name: 'mydesignnexus',
  url: 'https://www.mydesignnexus.in/',
  line: 'Design & developed by mydesignnexus — https://www.mydesignnexus.in/',
  watermark: 'mydesignnexus',
  watermarkSub: 'mydesignnexus.in',
  contact: {
    label: 'WhatsApp Contact',
    whatsapp: '+91 8861 241984',
    link: 'https://wa.me/918861241984?text=Hi%2C%20I%20would%20like%20to%20know%20more%20about%20Mantapa',
  },
} as const;
```

### 14.2 Watermark in all code

**Header in every hand-written source file** (`.ts`, `.tsx`, `.js`, `.css`, `.html`, migrations, scripts, Markdown), as its first lines, in that language's comment syntax:

```ts
/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */
```

Use `/*!` so minifiers keep it, `<!-- … -->` in HTML and emails, `--` in SQL and `#` in shell and YAML; add it to file generators too. Then:

1. **Built bundles:** a Vite and Rollup `banner` on every JS and CSS chunk, with esbuild `legalComments` set to keep it.
2. **Package and project files:** `"author": "mydesignnexus (https://www.mydesignnexus.in/)"` in every `package.json`; a Credits section in `README.md`; a `NOTICE` file; `/humans.txt`; `<meta name="author" content="mydesignnexus">` and `<link rel="author" href="/humans.txt">` on every page; an `X-Built-By: mydesignnexus` header on API responses; one `console.info` line at start-up with the credit.
3. **Guard:** `npm run check:credits` fails the build if any source file lacks the header, any bundle lacks the banner, any route lacks the visible credit or contact that Section 14.3 requires for it (checked by Playwright), any film frame sample lacks the badge, or the wording or number anywhere differs from `shared/credits.ts`. It runs in every build and in the Section 15 audit.

### 14.3 Visible credit, watermark and contact

| Where | What |
|---|---|
| Landing, sign-in, password pages, `/vendor` sign-in, `/guides`, privacy, terms, 404 | Footer line "Design & developed by mydesignnexus — https://www.mydesignnexus.in/" (the URL is a link that opens in a new tab with `rel="noopener"`) and "WhatsApp Contact: +91 8861 241984" |
| App shell | The credit at the foot of the sidebar (a tooltip icon when collapsed) and in the phone "More" sheet; credits, contact and version on `/app/about` |
| Every video (product film and chapter clips) | The "mydesignnexus" badge from first frame to last (Section 13.2) and the contact outro or mini outro with the WhatsApp pill and the credit line |
| Venue public pages (`/v/:slug`), the family portal, the vendor portal, quotes and GST documents | A small footer line "Mantapa · Design & developed by mydesignnexus"; on quotes and documents only below the signature block, never inside a document's body; no floating button and no mydesignnexus WhatsApp contact, so families always reach the venue |
| Emails, exports and messages | The credit line in email footers; a `CREDITS.txt` in every zip and accountant bundle; the `X-Built-By` header on API responses; never inside WhatsApp messages to families |
| Social share image | Small "mydesignnexus" text on the Open Graph image |
| Contact us | A "Contact us" section on the landing page just before the footer, with the number shown as text, a WhatsApp button (`CREDIT.contact.link`, click-to-chat with the message pre-filled, no API or tracking) and a `tel:+918861241984` link; a 56 px floating WhatsApp button on Mantapa's own marketing pages (never on venue pages, the portals or the staff app) that never covers video controls, page content or the phone bottom bar; the same contact in the help menu |

### 14.4 Rules

- The credit and contact use `body-sm` in `--ink-2` with at least 4.5:1 contrast in both themes, are keyboard-focusable, have accessible names ("Chat with mydesignnexus on WhatsApp"), and follow the spacing tokens; the Section 15 audit checks them on every route and viewport.
- Never hide them: no `display: none`, zero opacity, text smaller than 12 px, background-coloured text or covering elements.
- The `Credit` and `WhatsAppButton` components appear in the living style guide in both themes.

---

## 15. Post-build UI audit (after development, before delivery)

When every feature is built, stop and audit the whole interface; nothing ships until this passes. During development, run `npm run audit:ui -- --quick` on changed routes after each phase.

### 15.1 Screen inventory

`docs/SCREEN_INVENTORY.md`: every route, tab, dialog, sheet, menu and toast (the staff app, the family and vendor portals, the venue public page, the WhatsApp simulator, every document PDF and `/guides` included) with its states (loading, empty, error, populated, long content, permission-limited), its roles and an ID (S-01 …) used in every finding.

### 15.2 Capture matrix

Capture every inventory item at 360 × 740, 390 × 844, 768 × 1024, 1024 × 768, 1280 × 800, 1440 × 900 and 1920 × 1080, light and dark, with seeded data (full pages via `stitched-full-page-capture`), plus `break-ui` worst cases: a venue with 8 halls and 4 slots in week view, a muhurtham day with every slot held and a waitlist of 12, 2,000 enquiries on the board, a quote with 60 lines, an invoice that runs to three pages, very long family, vendor and hall names, Kannada and Hindi text, amounts over ₹1,00,00,000, zero items, counts over 99, offline, slow 4G.

### 15.3 Automated layout checks (`scripts/ui-audit.ts`, Playwright)

It visits every item at every viewport and theme, writes JSON and Markdown results, boxes offending elements in red on the screenshots, and fails on:

1. **Overflow:** page `scrollWidth` wider than the viewport; elements past the viewport or their scroll container; flex or grid children wider than their parent (usually a missing `min-width: 0`); fixed widths that do not fit at 360 px.
2. **Clipping:** text overflowing its box unless deliberately truncated with an ellipsis and a tooltip; line clamps only where designed.
3. **Overlap:** interactive elements, labels or icons whose boxes intersect; sticky headers, the phone bottom bar, toasts or floating buttons covering content or the focused element (WCAG 2.4.11).
4. **Spacing:** every computed margin, padding and gap is a spacing token (Section 6.4); equal siblings have identical gaps; page, header and section gaps match Section 6.4; no content touches a container edge.
5. **Alignment:** header, content and cards share grid edges; row items share a centre line or baseline; icons are optically centred; table numbers are right-aligned; form labels and inputs line up.
6. **Sizing:** buttons 32, 40 or 48 px high; icon-only buttons square; touch targets at least 44 × 44 px on phones and 24 × 24 px on desktop (WCAG 2.5.8); inputs 40 px; loading buttons keep their width.
7. **Typography:** family, size, weight and line height come from the type scale; at most three sizes in one card; body lines 45 to 80 characters; headings use `text-wrap: balance`.
8. **Colour and focus:** every computed colour is a token value; axe-core contrast passes; every focusable element shows the focus ring.
9. **Images and media:** every image, logo, poster and canvas has dimensions or `aspect-ratio` set; aspect ratio matches the file within 2 % unless `object-fit: cover` is intended; no upscaling beyond 1.25 ×; `srcset` and `sizes` on raster images; lazy below the fold, eager with `fetchpriority="high"` for the LCP image; meaningful `alt` or `alt=""`; token spacing between images and their text.
10. **Flex and grid health:** `gap`, not margins, between children; wrapped rows keep their gaps; equal-height cards in a row; grids collapse at the documented breakpoints without orphan cards; no nested scroll areas on phones except tables.
11. **Stability:** CLS under 0.05 per screen, both on load and when data arrives; skeletons match the final layout's dimensions; no interaction causes a long task over 50 ms.
12. **States:** the loading, empty, error and long-content versions of each inventory item exist and render correctly.
13. **Calendar, money and documents:** slot states read without colour (word, icon and pattern); countdowns are correct and never negative; muhurtham markers never hide a slot's state; every amount uses ₹ and Indian grouping and right-aligns in tables; document PDFs fit A4 with no clipped line, the totals reconcile, and the amount in words matches the figure; simulated payments and the WhatsApp simulator are always labelled.
14. **Credits and contact:** the mydesignnexus credit and the WhatsApp contact are present, linked, readable (4.5:1) and evenly spaced on every route, viewport and theme; the floating WhatsApp button never overlaps content or controls (Section 14).

### 15.4 Component audit (by eye, against Sections 6.4 and 6.5)

- **Buttons:** one primary per view; sentence-case verb labels; 16 px icons with an 8 px gap; destructive actions styled and confirmed; consistent placement (page actions top right, dialog primary bottom right with Cancel to its left, the main phone action sticky above the safe area); disabled buttons explain why.
- **Forms:** labels above fields, helper text below, errors replace helper text with an icon and a fix; 16 px between fields and 32 px between groups; field widths match the expected input.
- **Cards, tables, dialogs:** consistent card padding; 44 px table rows with sticky headers and truncation tooltips; dialogs 480, 640 or 800 px wide with 24 px padding and a scrolling body, never a scrolling footer.
- **Navigation, toasts and empty states:** clear active states, one toast position, and every empty state with an illustration, one sentence and one action.

### 15.5 Expert review and scores

Run the Section 2.2 audit skills on every screen, then score each out of 10 with `workflow-score-to-target` on layout and spacing, alignment, hierarchy, typography, colour, components and states, responsiveness, accessibility, motion and copy. Target: at least 9 on every line.

### 15.6 Manual passes

Keyboard only through every Section 5 flow; a screen reader through the calendar (each slot announced with its state, hall, date and countdown), placing a hold, the quote builder, the family portal's acceptance and signature (with a typed alternative), recording a payment, a document preview, the reports with data tables and the landing film (captions, chapters and transcript); 200 % zoom and 320 px reflow (WCAG 1.4.10); the text-spacing override (WCAG 1.4.12); and the staff app and portal on a low-end Android phone, online and with the calendar offline (4 × CPU slowdown, slow 4G).

### 15.7 Report and fix loop

Log every finding in `docs/UI_AUDIT_REPORT.md`: ID, screen, viewport, theme, issue, the rule it breaks (a section here or a WCAG criterion), severity (Critical: blocks a task or breaks layout; High: obvious defect or accessibility failure; Medium: off the design system; Low: polish), annotated screenshot, fix and status. Fix every Critical, High and Medium finding; fix or justify each Low. Re-run and re-capture with `iterate-until-verified` until a full run shows zero failures, then lock the visual baselines. Include before-and-after pairs for the 15 biggest fixes and a plain-language summary written with `audit-verify-explain-grade-5`.

---

## 16. Feature execution audit (frontend, backend and database)

After the UI audit, prove that every feature really works end to end.

1. **Feature matrix:** `docs/FEATURE_MATRIX.md` lists every feature, screen control and Section 5 flow with its API endpoints, the tables it reads and writes, the roles allowed, and the automated test that proves it. No row may have an empty cell.
2. **Click-every-control crawler (`scripts/click-audit.ts`):** as each role in a freshly seeded sandbox workspace, it visits every route, opens every tab, menu and dialog, and uses every enabled button, link, toggle, option and row action. It fails on a dead control (no request, navigation or visible change), an unexpected 4xx or 5xx, a console error or unhandled rejection, a spinner over 10 seconds, a form that accepts invalid or rejects valid data, and a disabled control with no reason.
3. **Persistence:** after every create, update and delete, reload the page and see the change, read it back through the API, then restart the server and see it again. This proves the data lives in the Manus database, not in memory or `localStorage`. Holds, bookings, payments, documents, ledgers and the product film must still work after a restart, and a hold that expired while the server was down must be expired on start-up.
4. **No fake data:** remove hard-coded business data, `Math.random` in components and placeholder text from the client; change seed values and confirm every number changes with them.
5. **Roles and isolation:** generated tests call every endpoint as every role and from another workspace, and expect exactly the 200, 403 or 404 that Section 3.2 implies.
6. **Flow runs:** Playwright runs every Section 5 flow on desktop and phone viewports, including a WhatsApp question answered from the calendar, a hold placed, a second hold refused, 20 simultaneous hold attempts with exactly one winner, a hold expiring on time and the waitlist offered, a quote with a discount approved and accepted in the portal, a UPI advance recorded, verified and receipted with the date inked, a bounced cheque reversed, vendors requested and accepted, event-day records, settlement with the deposit and the final invoice, a cancellation with its refund voucher and the date released, and every report; it triggers every scheduled job by hand and checks its effect in the database.
7. **Money and documents:** recompute every booking's paid, due and refunded amounts from the payment rows; check every document's taxes, totals and amount in words from its lines; confirm each series is consecutive without gaps or repeats per financial year; confirm every advance has its receipt voucher and every refund its voucher or credit note; confirm the share ledger never exceeds what was allocated; confirm the calendar never shows two active occupancies for one hall, date and slot.
8. **Report:** `docs/FEATURE_AUDIT_REPORT.md` shows every matrix row passing; fix failures and re-run until clean.

---

## 17. Production readiness

- **Tests:** Vitest for occupancy, combinations and buffers, holds and waitlists, the date parser (at least 150 phrasings in English, Kannada and Hindi), the assistant's facts and refusals, rate cards, quote arithmetic, payment states, tax splits, rounding and amount in words, document numbering, refunds, deposits, ledger limits and the credits check; Supertest for auth, step-up, isolation, portal tokens, vendor limits and a concurrency test of 20 simultaneous holds on one slot; Playwright for Sections 15 and 16, the calendar offline, a short film run with the sync check, and visual regression. Results in `docs/TEST_REPORT.md`.
- **Performance budgets:** the month calendar for 8 halls renders in under 300 ms and updates live in under 1 second; an assistant reply in under 3 seconds; a hold placed in under 200 ms; a document PDF in under 2 seconds; the staff app's JS under 250 KB gzip; 3D under 200 KB and lazy; landing LCP under 2.5 s, INP under 200 ms, CLS under 0.1 with the film section in place; Lighthouse 95+ on the PWAs and 95+ Accessibility everywhere.
- **Reliability and code:** error boundaries; request IDs; idempotent money and document calls; holds expired correctly after any downtime; graceful shutdown; validated environment variables (`SESSION_SECRET`, `MASTER_KEY`, `APP_URL`, `DEMO_MODE`); ESLint, Prettier, `lint:design` and `check:credits` clean; zero TypeScript errors; scripts `audit:ui`, `audit:click`, `film` and `dates:fixtures`.
- **Deploy** on Manus hosting with migrations and seed on first deploy; confirm the simulator, portal links and PWAs work from outside; show job runs and errors on `/admin/system`.

---

## 18. Build phases

1. Skills and plan. 2. Design system (tokens, self-hosted fonts, components, motion, 3D, style guide, `lint:design`) and the credits module with headers, banner, footers, contact and `check:credits` (Section 14). 3. Data model, money and date utilities, and seed. 4. Auth, roles, step-up, isolation and portal tokens. 5. Venue settings: halls, combinations, slots, muhurtham days, rate cards, packages, policies. 6. Calendar views and the occupancy rule with the concurrency test. 7. Holds, expiry, reminders and waitlists. 8. Enquiries, pipeline, site visits and follow-ups. 9. The WhatsApp simulator and the availability assistant with the date parser. 10. Quotes, approvals, versions and portal acceptance. 11. Payments on record, verification, dues and reminders. 12. GST settings, document series and every document type with PDFs and exports. 13. Vendors, the vendor portal, the share ledger and commission statements. 14. Event planning, run sheets, checklists, readings, damages and settlement. 15. Cancellations, refunds, reports, notifications, admin and jobs. 16. Landing page with the film section, the venue public page, `/guides` and Contact us. 17. Tests, performance and hardening. 18. Post-build UI audit (Section 15) until clean. 19. Feature execution audit (Section 16) until clean. 20. Product film (Section 13): script, Manus voiceover, timing, screen clips, render, sync check, embed after the introduction. 21. Checklist and deliverables.

---

## 19. Do not

Use Supabase or any external database or queue, or ask the user to connect one. Add a payment gateway, payment links from a provider, UPI collection, payouts, split settlements, checkout or any code that moves money. Require any API key. Allow two active occupancies for one hall, date and slot, or let an expired hold block anyone. Let the assistant promise a date, invent a price, discuss tax or reveal another family's details. Present a tax rate or SAC code as advice, file returns, or generate IRNs. Edit or delete a recorded payment or an issued document instead of reversing or cancelling it; reuse or skip a document number. Store Aadhaar or full card or bank numbers, message a family without consent, or use real venues, people or photos in demo data. Put the mydesignnexus WhatsApp contact on venue pages, the portals or documents, put the credit inside a document's body or a message to a family, or remove, hide or shorten it on Mantapa's own pages and videos. Publish a film that skips a feature, lacks the badge, or is out of sync; autoplay it with sound, or put anything between the hero and the film. Skip or shorten the Section 13, 15 or 16 work. Ship placeholders, dead buttons, hard-coded demo data, "coming soon" or lorem ipsum. Use emoji icons, purple gradients, glassmorphism or decorative 01/02/03 markers outside the film's chapter counter.

---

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

## 21. Deliverables

Report back with: (1) the live URL, demo accounts, a demo family portal link and the WhatsApp simulator link; (2) the product film and clip files, links to `/#film` and `/guides`, and `film/coverage.md`, `SYNC_REPORT.md` and `QA.md`; (3) screenshots of the landing hero, film and Contact us sections, and every main screen (the calendar in each view, a hold countdown, the portal acceptance at phone size and a document preview included); (4) the concurrency test log, the date-parser fixture results, and sample PDFs of a quote, receipt voucher, tax invoice, refund voucher and credit note; (5) `README.md` (setup, environment, scripts, architecture, Section 3.1 definitions, the occupancy rule, holds, the assistant's limits, payments on record, GST documents, the vendor ledger, re-rendering the film); (6) `DESIGN.md` and every `docs/` file named above; (7) anything not completed, why, and the exact next step, or a statement that nothing is outstanding.
