<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Decisions

The Manus-provisioned database is MySQL-compatible; no external database is configured. Custom email/password accounts are explicitly requested and implemented separately from Manus project visibility. `mt_session` uses Secure and SameSite=None to work in the HTTPS embedded Preview; this differs from the requested Lax because Lax does not accompany iframe requests. A real signed-in session token may be carried as a Bearer token when browser cookie restrictions apply; it does not create or bypass a user session.

All money crossing REST boundaries is integer paise, formatted with en-IN grouping. No payment gateway or funds movement is present. Demo GST values are explicitly illustrative. Real rates must come from the venue's accountant, not from the assistant.

The hall miniature is a generated illustration of a fictional venue, not a real venue photograph. Its raster poster does not require WebGL and is the first-load fallback. The interactive demand-rendered scene is lazy and restricted to the marketing/sign-in surface.

The provided repository has one installed package workspace. Its existing managed Express/Vite runtime is preserved while modules are separated under client/server/shared/film. This is not yet an npm multi-workspace conversion.

Each audit report records performed checks and outstanding work. No full WCAG certification, physical Android test, Lighthouse score, film word-level sync score or production operational approval is claimed without measurement.

The private offline calendar cache is cleared when signing in or out to avoid retaining another role's data. Offline mode is read-only; writes still require the live server.

## Verification repair decisions — 4 December 2026

HTTP success is not financial acceptance. Invalid FY/number output, missing DEMO/typographic glyphs, and a valid-looking FY sourced from a future event were found independently. Statutory series now follow the India-local issue date, stored as `issuedOn`. Previously issued rows/numbers/PDFs remain immutable; cancellation/reissue must append evidence and allocate a fresh number. The bounded backfill stops on unresolved malformed records or missing tax basis rather than inventing either.

Manager finance visibility is read-only across all five document types. Owner/accountant remain document writers; an accountant cannot approve booking cancellation without persisted owner approval. Protected financial routes fail closed without a session/venue/actor/action-bound password proof. The automatic receipt service is marked server-side and validates verified-payment source rows.

Sparse bootstrap occupancy is not proof of availability. Complete ranged reads and known-date masks are used; unqueried/error/offline dates are Unknown/Ask venue, never Free. Vendor/admin full-venue calendar reads are denied. SSE and complete role/date/performance acceptance remain distinct gates.

Offline support is restricted to a sanitized stale calendar in an opaque session partition. Auth, staff/family data, financial records and PDFs remain network-only. Family offline-calendar completion remains open rather than exposing an unpartitioned portal cache.

No source-header test, API race, correct-looking PDF, smaller 3D bundle or populated screenshot is full Sections15/16 acceptance. Film and publication remain gated. An unaccepted checkpoint preserves work without presenting it as a released product.
