<!--
 Mantapa assistant documentation · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 mydesignnexus
-->

# Availability assistant implementation

`server/mantapa/assistant.ts` exports `registerAssistantRoutes(router, deps)`. The parent backend should call it before the legacy `/assistant` route:

```ts
registerAssistantRoutes(router, {
  query, execute, tx, requireAuth, role, getAuth, requireVenue, result, fail, cleanRow,
});
```

The module does not create a server, pool, migration, seed row, queue, WhatsApp connection, or external storage. It is deliberately dependency-injected so route tests can use pure mocks.

## Request and response contract

`POST /assistant` accepts a Zod-validated body:

```json
{
  "text": "Is 14 February free?",
  "phone": "+919900000000",
  "name": "Optional family name",
  "slug": "optional-public-venue-slug"
}
```

`text` is required and capped at 1,000 characters. `phone`, `name`, and `slug` are optional. Anonymous public requests default to the fictional `kaveri-convention-centre-demo` venue. When `getAuth(req)` exposes an authenticated staff identity with `venueId`, that venue always wins over the slug/default; a staff identity without a venue receives `VENUE_REQUIRED`. Vendor identities are not given staff-only details.

A successful response is:

```json
{
  "reply": "...deterministic English, Hindi, or Kannada template...",
  "facts": {
    "parsedDate": "2027-02-14",
    "availableHallsSlots": [
      {
        "hallId": 1,
        "hallName": "Main Hall",
        "slotId": 2,
        "slotName": "Evening reception",
        "startsAt": "17:00:00",
        "endsAt": "23:00:00",
        "capacity": { "seated": 1200, "floating": 1400 }
      }
    ],
    "rateBand": null,
    "source": "live calendar",
    "language": "en",
    "muhurtham": null,
    "approvalRequired": false
  },
  "threadId": 1,
  "enquiryId": 1
}
```

`rateBand` is copied only from explicit venue settings (`rateBand`, `rateBands`, `rateCard`, `rates`, or their `pricing` equivalents). No value is derived from GST settings, a guessed price, or a hard-coded demo amount. When no configured band exists, replies say that staff confirmation is needed. An enquiry uses `guest_count=0` to represent unknown guest count and `event_type='Unspecified'`; it does not fabricate family details.

## Intent and dates

Clear English, Kannada, and Hindi intent is recognized without an LLM. The shared `parseIndianDate` parser is tried first and supports the parent date utility's day-first Indian forms, native month names, embedded phrases, and digits. A `weekday`-confidence result is treated as unclear and receives a clarification request. `chrono-node` is a fallback only for a literal date phrase found in the input; an extracted LLM date phrase must occur in the input before it is parsed.

For ambiguous language only, the module may call the built-in Manus model `gemini-3.8-flash` using `MANUS_API_URL` and `MANUS_API_KEY`. It first verifies that the exact model ID is listed at `/v1/models`, uses a 2.5-second abort timeout, `reasoning: { effort: 'low' }`, `max_tokens: 800`, and a strict JSON schema:

```json
{
  "action": "availability | hold | visit | handoff | tax | other",
  "datePhrase": "literal phrase or null",
  "language": "en | kn | hi"
}
```

The LLM is an intent extractor only. It never receives calendar data and never generates the reply, date facts, availability, money, capacity, tax, or customer details. If credentials, model listing, or the call is unavailable, the assistant uses an honest `other` fallback rather than inventing an answer.

## Calendar fact rules

Availability reads active halls, active slots, imported active muhurtham rows, and active occupancies. Slot conflicts are interval-based using `starts_at`/`ends_at`, so a `Full day` slot overlaps both morning and evening slots. Hold occupancy is considered only when the joined hold has the exact venue, holder ID, and `expires_at > NOW()`; expired holds cannot block availability. Replies state the imported muhurtham label/source only when it exists.

Hold requests never create a hold. They return a staff-approval message, record an assistant activity row, and leave actual placement to the existing staff hold workflow. Handoff requests likewise record `assistant.handoff` activity. The module never discusses another family's stage, name, phone, or occupancy holder.

## Thread persistence and consent boundary

Inbound and outbound messages both append to `mantapa_threads.messages`, with the same facts snapshot attached to both directions. A phone identifies an existing thread only within the selected venue. Requests without a phone always create a new thread; anonymous conversations are never merged. The assistant does not enqueue or send real WhatsApp messages and does not put the Mantapa credit/contact inside family messages. A modest in-process rate cap (30 requests per phone/IP per 10 minutes) returns `429 RATE_LIMITED`.

The optional staff endpoint is `POST /inbox/:id/reply` and is registered only when `requireAuth`, `role`, `getAuth`, and `requireVenue` are supplied. It accepts `{text}`, permits `owner`, `manager`, or `front desk`, scopes the thread by venue, appends a simulator outbound message without exposing internal facts, and records `inbox.reply` activity. No vendor route is added.

## Integration and known gaps

- The parent must import and register this module before the legacy inline `/assistant` route; otherwise both handlers may exist and the legacy hard-coded venue response can run.
- The existing SQL schema has no `thread.status` column or thread-status enum. Handoff state is therefore represented by the outbound action/facts and `mantapa_activity` (`assistant.handoff`), without inventing a schema write.
- The current seed has no explicit pricing/rate-band setting, so the demo assistant correctly reports that price needs staff confirmation until a venue manager configures a rate band.
- Consent is not used for a real outbound transport because this module never sends external messages. Existing simulator/outbox workers remain responsible for consent-gated notifications.
- Automatic holds, payment collection, tax advice, family identity enrichment, and promised bookings are intentionally outside this route.
