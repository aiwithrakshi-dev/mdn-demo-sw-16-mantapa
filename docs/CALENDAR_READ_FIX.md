<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Calendar read fix

**Design & developed by [mydesignnexus](https://www.mydesignnexus.in/).**

**Integration status — 4 December 2026:** the authenticated registrar is mounted and staff month/week/year known-date masks are wired. `SECURITY_CALENDAR_AUDIT.json` records 12 passing live range/security checks, including complete 31-day coverage, vendor denial, disjoint other-venue halls and invalid/reversed/oversized-range rejection. The implementation steps below are retained as the integration contract, not pending work. SSE, all calendar states, full day-panel accessibility, offline and performance acceptance remain open.

## What changed

`/home/ubuntu/mantapa/server/mantapa/calendar-read.ts` adds a read-only, authenticated, venue-scoped ranged calendar contract. It accepts `from` and `to` as `YYYY-MM-DD`, rejects invalid/reversed ranges, caps a read at 366 days, and returns the complete requested date coverage, active halls, active slots, active muhurtham rows, and status-only occupancy rows. Occupancy reads join holds by both `holder_id` and `venue_id` and include a hold only while its hold is active and unexpired. The response deliberately contains no family name, enquiry, booking, holder stage, or public token data.

There is no SSE endpoint in the current server. The new route therefore does not start a stream, timer, or per-client loop. Changes become visible on the next range read; if a future endpoint adds SSE, it must use one cleaned-up connection per mounted component and must not add a server broadcast loop here.

`client/src/hooks/useCalendarRead.ts` fetches one complete requested range with the existing session cookie/bearer token and aborts superseded requests. It has explicit disabled/loading/ready/error states. `client/src/components/Calendar.tsx` keeps the existing `holds` prop, hold countdown, compact navigation, and `../styles/verification-fixes.css` import. A cell is Free only when the ranged response is complete for that date or when the caller provides an explicit full-grid known mask. Loading, error, offline, missing configuration, and occupancy-only bootstrap data render `Ask venue`/`Unknown`, never Free. Existing active occupied records can still be shown while a refresh is loading or fails.

The component also recognises the public endpoint's full status grid (`date × hall × slot`, including rows whose status is `Free`) as an explicit known mask. It does not treat a sparse occupancy list as coverage.

## Parent-owned host wiring (do not copy these edits into the files owned by this task)

The parent owns `server/mantapa/index.ts`, `client/src/pages/Workspace.tsx`, and `client/src/pages/Portals.tsx`. The following are the exact integration steps.

### 1. Mount the authenticated range route

In `server/mantapa/index.ts`, import the route registrar:

```ts
import { registerCalendarReadRoutes } from "./calendar-read";
```

Inside `createMantapaRouter()`, after the router has its shared dependencies available, register it with the existing auth/venue/result helpers:

```ts
registerCalendarReadRoutes(router, {
  query,
  requireAuth,
  requireVenue,
  result,
  fail,
});
```

The route is `GET /api/v1/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD`. It has its own `requireAuth` and `requireVenue` guards, so do not expose it beneath a public router or add a public fallback. Keep it outside the bootstrap `LIMIT 100` table loop. Do not add a role-specific occupancy transformation here: the existing hall/slot overlap rules remain the source of truth and the read only returns rows for the authenticated venue.

### 2. Staff month view

For the staff home compact month and the month view in `CalendarView`, pass the authenticated range endpoint explicitly:

```tsx
<Calendar
  ...
  calendarReadEndpoint="/api/v1/calendar"
/>
```

The component requests the visible month and refuses to call a date Free until the response is complete. Do not pass the endpoint to public or family components.

### 3. Staff week and year views

The current host's `WeekCalendar` and `YearCalendar` are separate renderers and currently receive `filteredOccupancies` from bootstrap. They must receive the ranged response, not the bootstrap list. Use one year-range read while `/app/calendar` is mounted so all three views have complete data:

```tsx
const year = month.getFullYear();
const calendarRead = useCalendarRead({
  from: `${year}-01-01`,
  to: `${year}-12-31`,
  endpoint: "/api/v1/calendar",
});
const calendarData = calendarRead.status === "ready" ? calendarRead.data : null;
const calendarOccupancies = calendarData?.occupancies || [];
const calendarHalls = calendarData?.halls || data.halls || [];
const calendarSlots = calendarData?.slots || data.slots || [];
const knownDates = calendarData?.knownDates || [];
```

Import `useCalendarRead` from `../hooks/useCalendarRead`. Pass `calendarReadEndpoint={false}` to the month `Calendar` when passing `calendarOccupancies` and `knownDates` yourself:

```tsx
<Calendar
  occupancies={hallId === "all" ? calendarOccupancies : calendarOccupancies.filter((row) => String(row.hallId ?? row.hall_id) === hallId)}
  halls={calendarHalls}
  slots={calendarSlots}
  muhurthamDays={calendarData?.muhurthamDays || data.muhurthamDays || []}
  holds={data.holds || []}
  availabilityKnown={knownDates}
  calendarReadEndpoint={false}
  month={month}
/>
```

Apply the same `hallId` filter to the range rows passed to `WeekCalendar` and `YearCalendar`. Pass `knownDates` into both helpers and change their empty-cell fallback from `Free` to `Unknown` unless the exact cell date is in `knownDates`. In particular, do not use `stateOf(undefined) === "free"` as evidence of availability. For a selected hall with no returned occupancy, keep that hall filter; do not conservatively block every hall/slot combination and do not alter `occupancyForSlot`'s buffered interval role logic.

When the year changes, the hook's `from`/`to` changes and its old range is discarded while loading. When a hold or booking mutation succeeds, invalidate or remount the calendar range read so the next read reflects the changed occupancy; a read-only calendar must not write or reserve anything.

### 4. Public venue page

Do **not** call the authenticated `/api/v1/calendar` route from `Portals.tsx`. Keep `/api/v1/public/venues/:slug` as the public source. Its returned `calendar` is a status-only grid, and the updated `Calendar` recognises complete returned date/hall/slot cells as known. Dates outside that public response remain `Ask venue`, not Free. Do not add family, holder, enquiry, quote, or booking fields to the public response.

## Verification run

Source validation completed without database writes, seed/reset, runtime restart, browser mutation, or publication:

- `pnpm check` — passed.
- `pnpm vitest run shared/dates.test.ts server/mantapa/scheduling.test.ts server/mantapa/backend.test.ts` — passed: **173 tests**.

Those are historical module-only checks. The later full suite passed 214 tests, and the mounted live route has the 12 scoped checks noted above. Complete multi-role/public/family/offline month/week/year/day-panel state and performance audits remain open; the passing ranged-read subset does not establish full calendar acceptance.
