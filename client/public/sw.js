/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
const SHELL = "mantapa-shell-v2";
const CALENDAR_CACHE_PREFIX = "mantapa-calendar-v2-";
const OFFLINE_CALENDAR_PATH = "/__mantapa_offline/calendar";
const PARTITION_HEADER = "X-Mantapa-Offline-Partition";
const PARTITION_RE = /^[a-f0-9]{64}$/;
const LEGACY_CACHE_NAMES = new Set(["mantapa-shell-v1", "mantapa-calendar-v1"]);

const isPartition = value =>
  typeof value === "string" && PARTITION_RE.test(value);
const calendarCacheName = partition => `${CALENDAR_CACHE_PREFIX}${partition}`;
const emptyOfflineResponse = () =>
  new Response(
    JSON.stringify({
      error: {
        message: "You are offline. Open the calendar once while connected.",
      },
    }),
    { status: 503, headers: { "Content-Type": "application/json" } }
  );

function partitionFromRequest(request) {
  const header = request.headers.get(PARTITION_HEADER);
  if (isPartition(header)) return header;
  const value = new URL(request.url).searchParams.get("partition");
  return isPartition(value) ? value : null;
}

function safeId(value) {
  return typeof value === "string" || typeof value === "number"
    ? value
    : undefined;
}

function safeDate(value) {
  return typeof value === "string" ? value.slice(0, 10) : undefined;
}

function sanitizeCalendarPayload(payload) {
  const rows = value => (Array.isArray(value) ? value : []);
  const halls = rows(payload?.halls)
    .map(hall => ({
      ...(safeId(hall?.id) !== undefined ? { id: safeId(hall.id) } : {}),
      ...(typeof hall?.name === "string"
        ? { name: hall.name.slice(0, 120) }
        : {}),
    }))
    .filter(hall => hall.id !== undefined);
  const slots = rows(payload?.slots)
    .map(slot => ({
      ...(safeId(slot?.id) !== undefined ? { id: safeId(slot.id) } : {}),
      ...(typeof slot?.name === "string"
        ? { name: slot.name.slice(0, 120) }
        : {}),
      ...(typeof slot?.startsAt === "string"
        ? { startsAt: slot.startsAt.slice(0, 16) }
        : {}),
      ...(typeof slot?.endsAt === "string"
        ? { endsAt: slot.endsAt.slice(0, 16) }
        : {}),
      ...(Number.isFinite(Number(slot?.setupBufferMinutes))
        ? { setupBufferMinutes: Number(slot.setupBufferMinutes) }
        : {}),
      ...(Number.isFinite(Number(slot?.cleanupBufferMinutes))
        ? { cleanupBufferMinutes: Number(slot.cleanupBufferMinutes) }
        : {}),
    }))
    .filter(slot => slot.id !== undefined);
  const occupancies = rows(payload?.occupancies)
    .map(row => ({
      ...(safeDate(row?.date ?? row?.eventDate)
        ? { date: safeDate(row.date ?? row.eventDate) }
        : {}),
      ...(safeId(row?.hallId ?? row?.hall_id) !== undefined
        ? { hallId: safeId(row.hallId ?? row.hall_id) }
        : {}),
      ...(safeId(row?.slotId ?? row?.slot_id) !== undefined
        ? { slotId: safeId(row.slotId ?? row.slot_id) }
        : {}),
      ...(typeof row?.kind === "string" ? { kind: row.kind.slice(0, 32) } : {}),
      ...(typeof row?.status === "string"
        ? { status: row.status.slice(0, 32) }
        : {}),
    }))
    .filter(
      row => row.date && row.hallId !== undefined && row.slotId !== undefined
    );
  const muhurthamDays = rows(payload?.muhurthamDays)
    .map(row => ({
      ...(safeDate(row?.date ?? row?.eventDate ?? row?.event_date)
        ? { date: safeDate(row.date ?? row.eventDate ?? row.event_date) }
        : {}),
      muhurtham: true,
    }))
    .filter(row => row.date);
  return {
    schema: "mantapa-calendar-offline-v2",
    capturedAt: new Date().toISOString(),
    halls,
    slots,
    occupancies,
    muhurthamDays,
    offline: true,
  };
}

async function clearCalendarPartition(partition) {
  if (isPartition(partition)) await caches.delete(calendarCacheName(partition));
}

async function clearLegacyCaches() {
  const names = await caches.keys();
  await Promise.all(
    names
      .filter(
        name =>
          LEGACY_CACHE_NAMES.has(name) ||
          name.startsWith("mantapa-calendar-v1-")
      )
      .map(name => caches.delete(name))
  );
}

async function saveCalendarSnapshot(request, response) {
  const partition = partitionFromRequest(request);
  if (!partition || !response.ok) return;
  const contentType = response.headers.get("Content-Type") || "";
  if (!contentType.includes("application/json")) return;
  try {
    const payload = await response.clone().json();
    const safe = sanitizeCalendarPayload(payload);
    const cache = await caches.open(calendarCacheName(partition));
    await cache.put(
      new Request(OFFLINE_CALENDAR_PATH),
      new Response(JSON.stringify(safe), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      })
    );
  } catch {
    // A malformed or non-JSON response is never written to the private cache.
  }
}

self.addEventListener("install", event => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then(cache => cache.addAll(["/", "/app/calendar", "/favicon.svg"]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(Promise.all([clearLegacyCaches(), self.clients.claim()]));
});

self.addEventListener("message", event => {
  const message = event.data || {};
  if (message.type === "CLEAR_SESSION")
    event.waitUntil(clearCalendarPartition(message.partition));
  if (message.type === "SET_SESSION" && isPartition(message.partition))
    event.waitUntil(clearLegacyCaches());
});

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname === OFFLINE_CALENDAR_PATH &&
    event.request.method === "GET"
  ) {
    event.respondWith(
      (async () => {
        const partition = partitionFromRequest(event.request);
        if (!partition) return emptyOfflineResponse();
        const cached = await caches.match(new Request(OFFLINE_CALENDAR_PATH), {
          cacheName: calendarCacheName(partition),
        });
        return cached || emptyOfflineResponse();
      })()
    );
    return;
  }

  if (event.request.method !== "GET") {
    if (
      url.pathname === "/api/v1/auth/logout" ||
      url.pathname === "/api/v1/auth/login"
    ) {
      const partition = partitionFromRequest(event.request);
      if (partition) event.waitUntil(clearCalendarPartition(partition));
    }
    return;
  }

  // Authentication, bootstrap, storage, PDFs, and every other private API response stay network-only.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/manus-storage/")
  ) {
    if (url.pathname === "/api/v1/bootstrap") {
      event.respondWith(
        fetch(event.request)
          .then(async response => {
            await saveCalendarSnapshot(event.request, response);
            return response;
          })
          .catch(() => emptyOfflineResponse())
      );
    }
    return;
  }

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(
        async () =>
          (await caches.match("/app/calendar")) || (await caches.match("/"))
      )
    );
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(event.request).then(
        cached =>
          cached ||
          fetch(event.request).then(async response => {
            if (response.ok) {
              const cache = await caches.open(SHELL);
              await cache.put(event.request, response.clone());
            }
            return response;
          })
      )
    );
  }
});
