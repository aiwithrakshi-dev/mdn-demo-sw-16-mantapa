<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Mantapa implementation plan

Mantapa is venue-booking software for convention halls and kalyana mantapas. Follow the supplied pencil-and-ink design: warm cream paper, kumkum confirmed bookings, hatched graphite-blue holds, marigold muhurtham markers. Fraunces headings, Manrope interface and IBM Plex Mono references. The mantapa canopy logo and mango-leaf toran are the only ornamental motifs. Calm GSAP entrances respect reduced motion; no ornament on working screens.

## Structure
`client/src/pages/` contains marketing, login, staff, family and vendor surfaces. `client/src/components/` contains shared credits, logo, calendar and forms. `client/src/styles/tokens.css` owns light and dark palette. `server/mantapa/` owns REST `/api/v1`, authentication, tenant authorization, Drizzle-managed MySQL persistence, deterministic seed, occupancy guards and document logic. `shared/` owns credit wording and application constants. `film/` owns narration, scenes, rendering and evidence. `docs/` records decisions and actual acceptance evidence.

## Build order
1. Review requested design library and establish plan, tokens and credits.
2. Create managed MySQL tables and deterministic fictional venue seed; implement real custom email/password sessions and server role checks.
3. Calendar and holds, enquiries, simulator, quotes, payments, documents, vendors, event planning and reporting.
4. Connect staff and private portals to REST resources and mutations; build public landing with illustration, immediately following film section, simulator, roles, FAQ and contact.
5. Run type/build/domain/API and browser flow checks. Record actual pass/fail status, never imply unrun checks passed.
6. Render narrated product walkthrough from final app where supported; embed and check media.
7. Save checkpoint and deliver access details with any remaining gaps explicitly documented.

No external database, payment gateway, money movement, real wedding photos, fabricated customer proof or guessed tax rates. Demo rates are illustrative and accountant-confirmed. Default accounts use Demo@12345. The initialized Express/Vite repository is adapted directly; preserve managed runtime and storage integration.
