# Mantapa scheduling fixes

<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->

Implemented in `server/mantapa/scheduling.ts` and `server/mantapa/scheduling.test.ts`. No seed, frontend, server reset, database migration, WhatsApp API, or external key is used by this change.

## Central expiry path

- `expireVenueHolds(deps, venueId)` is the exported venue-scoped entry point. It accepts the minimum `{ query, execute, tx }` adapter and delegates to the same transactional `expireDueHolds` worker used by scheduled jobs.
- Expiry first obtains the configured component halls plus every currently-held occupancy hall, locks the deduplicated hall IDs in ascending order, re-reads the hold with `FOR UPDATE SKIP LOCKED`, and then changes the hold to `expired`.
- Every occupancy row is released only when its primary key, venue, exact `holder_id`, exact old `active_key`, `kind='hold'`, and `status='active'` still match. This prevents an old expiry from releasing a newer occupant. A multi-hall hold is therefore released as a complete exact-holder set, even if one component row was already changed.
- Each actually released component is passed through the interval-aware waitlist offer path. Expiry never directly marks an occupancy without also transitioning the owning hold and attempting the corresponding offer.

The host integration should replace any legacy read-triggered expiry helper that directly updates hold/occupancy status with:

```ts
await expireVenueHolds({ query, execute, tx }, venueId);
```

The existing host still owns route registration and notification integration; this module does not edit the host router.

## Waitlist acceptance invariant

- Offer acceptance uses the same active combination mapping as main hold creation: a hall in any active configured combination expands to the sorted union of all halls in those combinations.
- Hall rows are locked in ascending order before the waitlist row is locked/re-read. Expired holds touching those components are expired through the same exact-holder release routine, not by a broad occupancy update.
- Occupancy conflicts are checked across every component hall and every slot interval, not just the requested slot ID. The query includes slot setup and cleanup buffers, so Morning/Full day and other overlapping slots cannot be accepted through the waitlist path.
- A successful accepted combination inserts one occupancy row per component hall with the same hold ID and per-hall active key, then marks the waitlist entry accepted. Declines and offer timeouts use the same hall-lock order before offering the next queued entry.
- Queue selection retains `FOR UPDATE SKIP LOCKED`, which is supported by the managed TiDB target and prevents concurrent workers from offering the same queued entry.

## Worker safety and consent

- A claimed job increments attempts while its row is locked. Retry eligibility is calculated from the incremented attempt number, so the final allowed attempt is not incorrectly requeued. A stale ten-minute lease can be reclaimed only while attempts remain below `max_attempts`.
- Completion updates are guarded by the worker lease. If another process reclaimed the job, the old worker cannot overwrite the newer job state or close its run record.
- Reminder and waitlist notifications remain consent-gated simulator outbox records. The worker only transitions simulator rows to `simulated` or `skipped`; it never calls WhatsApp or reads an external WhatsApp key.

## Focused verification

`server/mantapa/scheduling.test.ts` covers timing, offer deadlines, deterministic ordering, exact occupancy matching, buffered interval overlap, and an expiry regression using mysql2's `[rows, fields]` and `[result, fields]` driver contracts. The regression verifies that all component rows are released with exact venue/holder/active-key predicates.

Verified locally:

```text
pnpm vitest run server/mantapa/scheduling.test.ts --reporter=verbose
8 tests passed

pnpm tsc --noEmit
passed
```

The parent integration should still run the real API expiry/restart test against the managed MySQL/TiDB environment after wiring the host's legacy expiry call to `expireVenueHolds`.
