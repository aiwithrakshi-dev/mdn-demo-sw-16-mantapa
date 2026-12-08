<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Mantapa PWA privacy contract

/_! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ _/

## Scope

Mantapa's service worker provides a deliberately narrow offline experience for the authenticated staff calendar. It does **not** provide an offline copy of the workspace, family portals, staff directory, accounting records, documents, PDFs, search data, or authentication state.

The worker never caches `/api/v1/auth/me`, `/api/v1/bootstrap`, `/api/v1/auth/login`, `/api/v1/auth/logout`, arbitrary `/api/*` responses, or `/manus-storage/*` responses. The network response for `/api/v1/bootstrap` remains network-only; only a sanitized projection is written after a successful connected response.

## Session-bound cache contract

The client derives an opaque SHA-256 partition from the signed-in session identity (`user id`, `venue id`, and `role`) plus the current session token and sends only that digest in `X-Mantapa-Offline-Partition`. The raw bearer token, email, name, role text, venue identifiers, and family identifiers are never placed in a cache name or worker message.

Each partition has its own Cache Storage namespace:

```text
mantapa-calendar-v2-<64 lowercase hex digest>
```

The only key in that namespace is `/__mantapa_offline/calendar`. The worker does not use a shared calendar cache. When a login, venue, role, or session partition changes, the client asks the worker to delete the previous partition before using the new one. Logout and the existing 401 session-clearing paths delete the current partition. Activation removes the legacy shared cache names (`mantapa-calendar-v1`, `mantapa-calendar-v1-*`) and the old shell cache.

This is an isolation and accidental-disclosure boundary, not encryption. Cache Storage is local device storage. A person who can execute arbitrary same-origin code on an unlocked device can inspect that origin's storage; device lock, browser profile separation, and normal XSS protections still matter.

## Sanitized offline snapshot

The worker writes only this projection from the connected bootstrap payload:

- hall opaque id and short display name;
- slot opaque id, short display name, times, and setup/cleanup buffers;
- occupancy date, hall id, slot id, kind, and status;
- muhurtham date markers.

It strips customer/family names, phone numbers, email addresses, enquiry and booking records, staff/activity fields, holder ids/stages, payment amounts and references, settings, venue identity, statistics, document metadata, PDF URLs, and arbitrary payload fields. The snapshot is marked `offline: true` and has a capture timestamp.

The worker re-sanitizes the response itself; client-side filtering is not the security boundary.

## Offline UX and honest limitations

Only the calendar route attempts the snapshot fallback after a network failure. It shows an explicit offline notice. The cached view is last-known and may be stale. It cannot create or release holds, confirm availability, refresh hold expiry, show countdowns, access enquiries or family details, display staff details, read payments/documents, or make any other write or authenticated request. Server-side occupancy checks remain authoritative when connected.

If there is no partitioned snapshot for the current signed-in session, the calendar stays in its normal error state and asks the user to open it while connected. A logged-out user cannot read the current partition because the client removes its partition handle and logout cleanup deletes the partition.

## Focused deterministic audit

With Playwright Chromium available:

```bash
node tests/pwa-worker.audit.mjs
```

The audit runs the actual `client/public/sw.js` in Chromium and asserts that:

1. a connected bootstrap response produces only a partitioned calendar cache;
2. family/staff/role-like fields are absent from the stored snapshot;
3. auth-me and bootstrap URLs are not cached;
4. the legacy shared cache is removed;
5. clearing the session removes the partitioned calendar cache.

This audit is focused on the worker privacy contract. It is not full PWA acceptance: it does not certify install prompts, every browser, background sync, push, service-worker update UX, accessibility, visual quality, or all application routes offline.
