# Mantapa transactional fixes

<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->

Implemented in `server/mantapa/index.ts` with the additive migration `server/mantapa/004_transactional_fixes.sql`.

## Holds and occupancy

- Hold creation now validates the enquiry, hall, and slot inside the transaction.
- Candidate hall rows are locked in ascending `id` order before reading occupancy rows. This serializes competing attempts for the same hall/date, including different slots.
- Active occupancy conflicts are interval-based using slot start/end times plus the configured `setup_buffer_minutes` and `cleanup_buffer_minutes`. Morning/Full day and other overlapping slot pairs therefore conflict even when their slot IDs differ.
- Expired holds are ignored only through an exact `mantapa_holds h` join on `h.id = o.holder_id` and `h.venue_id = o.venue_id`, with `h.status='active'` and `h.expires_at > NOW()`. Expired occupancy rows are cleared under the same holder join before the conflict read.
- If optional `mantapa_hall_combinations` / `mantapa_combination_halls` rows are configured, all component halls are sorted, locked, checked, and inserted atomically. Each occupancy row carries the same hold ID, so expiry and release operate on the complete component set.
- The unique `active_key` remains the final database guard. A conflict is still surfaced as HTTP 409 with the occupancy holder/stage fields when available.

## Payment verification and booking conversion

- The payment row is locked with `FOR UPDATE` inside the verification transaction. The quote is then looked up and locked inside that same transaction; no pre-transaction quote snapshot is used.
- Verification rejects a missing or non-`accepted` quote and rejects a missing, expired, or mismatched active hold before changing payment status. Rejected checks therefore do not mark a payment verified.
- The conversion locks the relevant hall rows in sorted order, validates every component occupancy, locks the existing booking-by-quote lookup, creates at most one booking, converts every occupancy row for the exact hold ID, marks that hold converted, and links `mantapa_payments.booking_id` to the booking before commit.
- A `verified` replay is idempotent: it does not create another booking and reuses the receipt issuance idempotency key.
- Receipt success now returns the actual document ID and URL (`/api/v1/documents/:documentId/pdf`). If document/PDF issuance fails, the response contains `receipt: null` and an explicit `receiptFailure` code/message; it never claims a legacy payment-ID PDF exists.

## Portal acceptance and tenant references

- Portal reads, acceptance, and simulated payments bind only to the exact hashed `portal_token_hash` and an unexpired quote. The old latest-Kaveri fallback is removed from mutation and read paths.
- Acceptance locks the current quote row. A first acceptance stores `accepted_version`; a replay with the same name/signature/version is idempotent, while any changed accepted signature or version is rejected with a 409 and an explicit error code.
- Staff payment recording now verifies that supplied booking and quote references both belong to the current venue and, when both are supplied, refer to the same quote.

## Assistant registration

`registerAssistantRoutes(...)` is called after accounting registration and before the remaining routes. The legacy inline `/assistant` handler was removed, so the completed dependency-injected module is the only assistant route.

## Focused verification

`server/mantapa/backend.test.ts` now covers the pure buffered interval predicate for Morning/Full day overlap and setup/cleanup buffer overlap. Run `pnpm check` and `pnpm test -- server/mantapa/backend.test.ts server/mantapa/assistant.test.ts server/mantapa/accounting.test.ts` in an environment with the configured database to include the DB-backed unique-index test.

## Known gaps and non-claims

- The existing schema has no pre-existing combination configuration or UI; the migration adds the tables and the transaction honors rows configured there, but it does not seed a combination or add frontend configuration.
- The application still relies on the existing active-key unique index and MySQL/TiDB row-lock behavior; a pure temporary-table race test is not a substitute for the parent agent's real HTTP concurrency test.
- This change does not claim completion of unrelated accounting, waitlist, cancellation, or frontend requirements.
