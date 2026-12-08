# Mantapa

**MDN-DEMO-SW-16** · demo project by [MyDesignNexus](https://github.com/aiwithrakshi-dev)

| | |
|---|---|
| Demo number | MDN-DEMO-SW-16 |
| Live demo | https://lekkaclose-elvpyqyu.manus.space/ |
| Prompt | https://drive.google.com/file/d/1joMclKOfEjECTJvukdR3KkenoxvXeEeH/view?usp=sharing |
| Source archive | https://drive.google.com/file/d/1I05Rmqf_fnJKUbihabgARZNL95fbE__l/view?usp=sharing |
| Platform | manus.im |
| Developer | Rakshith |
| Licence | [MIT](LICENSE) |

---

<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Mantapa

**Every date promised once. Every rupee on record.**

Mantapa is a React/Express booking workspace for convention halls and kalyana mantapas. It records outside payments; it never collects, moves or splits funds. It prepares documents from venue/accountant-entered settings, never offers tax advice, files returns or generates IRNs.

## Current status

This repository is an **in-progress, database-backed implementation, not production acceptance**. TypeScript/build and214 tests passed. The real32-check HTTP flow,12 scoped range/security checks and four retained-fixture restart checks passed. Corrected persisted receipt numbering follows the issue date, and PDF DEMO/wording/footer checks passed. Historical malformed/wrong-period issued documents and222 missing verified-payment receipts remain financial blockers. The merged238-entry UI matrix includes42 passing targeted recaptures with no tracked overflow/heading/axe/page-error failures; all-state/role/manual/phone-target/expert-score acceptance is not established. Family/vendor/event/cancellation/report completeness, performance and final film remain open. See [release gates](docs/CURRENT_GATES.md), [UI report](docs/UI_AUDIT_REPORT.md), [feature matrix](docs/FEATURE_MATRIX.md) and [deployed acceptance](docs/ACCEPTANCE.md).

**No live publication is claimed.** The narrated film must not be rendered/released before Sections15/16 are clean.

## Stack and structure

React19, TypeScript, Vite, React Router, TanStack Query/Table, Tailwind4/Radix, lucide, GSAP/R3F and self-hosted fonts. Express serves the frontend and REST `/api/v1` from one origin. MySQL-compatible Manus-managed persistence uses Drizzle plus checked-in additive SQL migrations; database-backed jobs use row locks, leases and retries. PDFs use pdf-lib/fontkit and private Manus storage.

- `client/src/pages`: marketing/login, staff, admin, private family/vendor and public venue routes.
- `client/src/components`: calendar, brand and reusable UI.
- `client/src/styles/tokens.css`: cream/kumkum light and dark tokens; base staff/portal/calendar layers precede domain addenda.
- `server/mantapa`: auth/router, accounting, scheduling, management, assistant, platform, migrations and fictional seed.
- `shared`: credits, Indian dates and integer-paise money.
- `scripts`: real HTTP/browser audits, integrity checks and credit guards.
- `film`: script, native narration/timestamps, scene/render sources and explicit unaccepted sync evidence.
- `docs`: requirements, decisions, contracts, reviews and measured JSON/PDF/screenshots.

## Setup and environment

Use the already provisioned Manus project. **Do not create an external database, provide a connection string, or add API keys.** The managed runtime injects `DATABASE_URL` and storage/service credentials; never put them in client code, source, screenshots or logs. Node20+ and pnpm10 are required.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
pnpm start
```

The application honors `PORT`, default3000, and binds `0.0.0.0`. Health is `/api/health`. Boot applies checked-in additive Mantapa SQL migrations and runs the one-time fictional seed guard; **do not delete the seed guard or reset/reseed shared data**. The managed database is shared between development/testing/publication. Development is a declared foreground command (`NODE_ENV=development pnpm exec tsx server/_core/index.ts`), managed through the project's runtime configuration; source changes require a managed restart in stable audit mode.

Demo mode and application-origin/session/master-key validation are not yet fully aligned with every Section17 environment requirement; do not invent secrets merely to make a checklist green. Optional built-in intent extraction uses platform-provided service capabilities; deterministic database facts remain authoritative.

## Commands and evidence

`pnpm check` checks TypeScript. `pnpm test` runs Vitest. `pnpm build` builds client/server. `pnpm check:credits` currently checks source headers, **not the complete bundle/route/frame guard**. `node scripts/auth-audit.mjs` exercises seven accounts and role endpoints. `QA_DATE=<unused future date> node scripts/flow-audit.mjs` creates clearly labeled fictional QA records; never blindly retry a money POST after uncertain transport. `node scripts/ui-audit.mjs` runs real populated-route captures; use the current `PREVIEW_ORIGIN` for managed-asset resolution, never publish that development address. `scripts/data-integrity.ts` reports persistence and financial coverage without resets.

`pnpm db:push` is the starter Drizzle generate/migrate command, not an alternative seed reset. Full Drizzle coverage remains a documented gap. `pnpm film` is deliberately gated while UI/feature acceptance is false; the existing renderer is not an accepted production pipeline.

## Demo accounts

All use **`Demo@12345`**:

| Email | Scope |
|---|---|
| `owner@kavericonvention.demo` | Kaveri owner |
| `manager@kavericonvention.demo` | Kaveri manager |
| `desk@kavericonvention.demo` | Kaveri front desk |
| `accounts@kavericonvention.demo` | Kaveri accountant |
| `orders@annapurnacaterers.demo` | Annapurna vendor only |
| `owner@gokulamantapa.demo` | Gokula owner |
| `admin@mantapa.demo` | Aggregate-only platform console |

In Preview use `/login`, `/vendor`, `/p/demo-family`, `/v/kaveri-convention-centre-demo`, and the landing simulator. These are fictional demonstrations, not customer proof. Real private family links are hashed32-byte tokens sent by quote sharing; never treat knowledge of one link as permission for another event.

## Domain definitions

A **venue** is the tenant; a **hall** is one bookable space, and a **combination** occupies its component halls. A **slot** is a named time interval including setup/cleanup buffers. **Muhurtham days** are venue-imported/marked, never calculated by Mantapa. An **occupancy** is a hold, booking or block; an **enquiry** is a family/company request with a pipeline stage. A **quote** is a versioned configured price/schedule/policy accepted by the family. **Payments on record** are outside receipts verified by an accountant. **GST documents** are separately numbered receipt/tax/refund/credit/bill-of-supply records. A **vendor booking** attaches a service and ledger allocation to an event. An **event** runs from planning to settlement.

## Scheduling and money rules

Sorted component-hall locks, interval overlap and the unique active-key guard prevent simultaneous promises. Expiry releases only the exact venue/holder/active-key rows and offers waitlists in order. Hold conversion requires an accepted quote and verified advance; repeated verification reuses the booking and receipt. Central expiry runs from both reads and jobs, but real downtime/waitlist acceptance still needs execution evidence.

All money is integer paise. Corrections append reversals/refund records; issued numbering is never silently edited or reused. Stable `Idempotency-Key` headers on staff/portal money POSTs bind the payload and replay the same response; changed payloads under a reused key are rejected. The browser retains draft request identities across failure/reload and clears them only after success. These identities are not the financial records; persistence lives in the database.

Document taxes/SAC/place-of-supply come from configured values. Never infer rates for incomplete historical data. Invalid issued QA numbering must be cancelled/reissued through an auditable path, not rewritten. Vendor allocations/outside payments/commissions are a ledger marked **No payment collected**, not a checkout.

## Assistant and portals

The date parser handles English, Kannada, Hindi and Indian day-first expressions. A bounded built-in intent model may interpret a request; it cannot invent facts. Availability/rates/markers come from the selected venue's live database. Holds wait for staff approval; unsupported prices, tax and private-family requests are refused/handed off. The simulator sends no real WhatsApp messages. Consent, privacy download/deletion, full portal lifecycle and all role matrices still require completion/verification.

## Film and re-rendering

The prepared native Indian-English narration measures115.96seconds with word timestamps. `film/SYNC_REPORT.md` explicitly records rawWER9.3% and unverified picture/action sync. There is no final MP4/WebM/guide-clip delivery. After UI and feature acceptance: review `film/storyboard.md`, fix the audio-master paused GSAP renderer, record real app actions, render1080p/720p/WebM/clips, verify word/cut/click timing, badge/OCR, final transcription, −16..−17LUFS/≤−1.5dBTP and whole-film readability. Only then upload to managed storage and embed immediately after the hero. Re-render whenever the final interface changes.

## Credits

**Design & developed by mydesignnexus — https://www.mydesignnexus.in/**

WhatsApp Contact: **+91 8861 241984** · https://wa.me/918861241984?text=Hi%2C%20I%20would%20like%20to%20know%20more%20about%20Mantapa

The shared credit constant is authoritative. Mantapa's own pages show full credit/contact; venue/family/vendor pages and financial PDFs show only compact attribution, with no mydesignnexus contact. Family WhatsApp messages carry no developer credit. Every final video must show the persistent badge and contact outro.
