# Mantapa scheduling implementation

<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->

This implementation owns `server/mantapa/scheduling.ts`, `server/mantapa/003_scheduling.sql`, `server/mantapa/scheduling.test.ts`, and this document. It does not modify the backend-owned `index.ts`, `seed.ts`, `001_mantapa.sql`, or `schema.ts`, and it does not start a server or connect to a database during tests.

## Integration

The host should apply the additive scheduling migration after the existing Mantapa migration and seed have run:

```ts
await prepareMantapa();
await prepareScheduling(dbPool);
startScheduling(dbPool);
```

`startScheduling` is a resident in-process `setInterval` worker. It does not create a standalone process or service. Multiple managed Node instances are safe: recurring jobs use idempotency keys, job claims use `FOR UPDATE SKIP LOCKED`, stale leases are reclaimable after ten minutes, and the unique outbox key prevents duplicate reminder/offer records.

Register routes on the existing `/api/v1` router with the dependency adapter specified by `SchedulingDeps`:

```ts
registerSchedulingRoutes(router, {
  query, execute, tx,
  requireAuth, role, getAuth, requireVenue,
  result, fail, cleanRow,
});
```

The adapter deliberately receives the existing authentication and response helpers rather than importing or changing `index.ts`. `tx` must provide a MySQL `PoolConnection` whose `query` method returns the normal `mysql2/promise` tuple.

The migration is additive and idempotent. It creates waitlist entries, muhurtham days, jobs, job runs, simulator outbox rows, audit rows, and consent rows. It also inserts one fictional demo marker for the next 14 February for `kaveri-convention-centre-demo`, with `hold_hours=24`. Mantapa marks/imports this date; it does not calculate astrology. The marker is intentionally only a scheduling fixture.

## Endpoints

All routes below are relative to the router mount (normally `/api/v1`). Auth, venue scoping, role checks, and consistent error envelopes are applied in the module.

| Method | Endpoint | Access | Behavior |
|---|---|---|---|
| `POST` | `/waitlist` | owner, manager, front desk | Adds an enquiry to an ordered venue/hall/slot/date queue. Same request is idempotent and returns the existing entry. |
| `GET` | `/waitlist` | owner, manager, front desk, accountant | Lists waitlist entries. Optional `hallId`, `slotId`, and `date` filters are venue-scoped. The read path expires due holds first, so a missed cron tick cannot leave an expired hold blocking the view. |
| `POST` | `/waitlist/:id/respond` | owner, manager, front desk | Body `{ "response": "accepted" | "declined" }`. Acceptance locks the offer, re-checks occupancy, creates the hold and occupancy atomically, and only then marks the entry accepted. Decline marks the entry declined and offers the next queued family. |
| `POST` | `/admin/jobs/run` | admin or owner | Body `{ "jobType": "hold_expiry" | "hold_reminders" | "waitlist_timeout" | "outbox_simulator" }`; type defaults to `hold_expiry`. Enqueues and runs due work, returning the number processed. |
| `GET` | `/jobs` | admin, owner, manager | Returns recent `job_runs` with current job status, attempts, retry limit, and last error. Owners/managers see their venue plus global scheduler runs; admins see all runs. |

The response handler uses the host's `result`, `fail`, and `cleanRow` helpers. Occupancy conflicts return HTTP 409 with a structured conflict payload where available.

## Scheduling behavior

* Hold expiry is minute-granular and transactional. The expiry update matches `venue_id`, the exact hold id as `holder_id`, hall, slot, date, `kind='hold'`, `status='active'`, and the old `active_key`. An expired old hold cannot release a newer occupant in the same hall/date/slot.
* On release by expiry, the first `queued` waitlist entry ordered by `(position, id)` gets `status='offered'`, `offered_at=NOW()`, and a twelve-hour `offer_expires_at`. The next entry is offered after a decline or offer timeout.
* Accepting an offer is transactional: the offer deadline is checked while locked; stale expired holds are re-evaluated; active occupancy is locked; a hold and occupancy are inserted with the unique active key; and the waitlist entry is marked accepted only after both inserts succeed. A duplicate-key race is therefore a conflict, not a silent overwrite.
* The accepted waitlist hold uses the imported muhurtham `hold_hours` where present, otherwise the venue setting `muhurthamHoldHours`, otherwise the venue setting `holdHours`/`defaultHoldHours`, and finally 48 hours. The fixture is 24 hours.
* Reminder jobs check the hold's twenty-four-hour and one-hour windows. An outbox row is written only when a live WhatsApp consent row exists for that venue and enquiry. Outbox delivery is simulator-only: the worker changes `queued` to `simulated` or `skipped`; it never calls WhatsApp or reads an external key.
* Every claimed job writes a `job_runs` row. Failures are recorded, retried with exponential backoff up to `max_attempts`, and then remain failed. Claim leases older than ten minutes can be reclaimed by another instance.
* The worker has four recurring jobs: `hold_expiry`, `hold_reminders`, `waitlist_timeout`, and `outbox_simulator`. Jobs are database rows, not in-memory-only timers.

## Verification status

Run without a database or server:

```text
pnpm exec vitest run server/mantapa/scheduling.test.ts
1 test file passed; 6 tests passed.
```

The tests cover 24-hour timing, twelve-hour offer deadlines, deterministic waitlist ordering, exact venue/holder/key occupancy matching, and stable reminder idempotency keys.

A repository-wide `pnpm exec tsc --noEmit` was attempted. It reached a pre-existing error in backend-owned `server/mantapa/accounting.ts:328` (`financialYearFor(source.booking?.event_date ?? new Date())`, where the source value is typed `{}`), so no database or server runtime verification is claimed. No DB migration was applied, no seed was run, and no server was launched.
