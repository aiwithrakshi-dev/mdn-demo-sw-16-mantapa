/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../client/public"
);
const partition = "a".repeat(64);
const fixture = {
  halls: [{ id: 7, name: "Main Hall", customerName: "SHOULD NOT BE STORED" }],
  slots: [
    {
      id: 3,
      name: "Morning",
      startsAt: "09:00:00",
      endsAt: "13:00:00",
      setupBufferMinutes: 30,
      cleanupBufferMinutes: 20,
    },
  ],
  occupancies: [
    {
      id: 11,
      date: "2099-02-14",
      hallId: 7,
      slotId: 3,
      kind: "hold",
      status: "active",
      customerName: "Family PII",
      phone: "+91 99999 99999",
      holderStage: "Private stage",
    },
  ],
  muhurthamDays: [{ id: 12, eventDate: "2099-02-14", holdHours: 48 }],
  enquiries: [{ id: 99, name: "Family PII", phone: "+91 88888 88888" }],
  documents: [{ id: 100, number: "PRIVATE-PDF" }],
};

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  if (url.pathname === "/api/v1/bootstrap") {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify(fixture));
    return;
  }
  if (url.pathname === "/api/v1/auth/me") {
    response.writeHead(401, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: { message: "Sign in required" } }));
    return;
  }
  if (url.pathname === "/app/calendar" || url.pathname === "/") {
    response.writeHead(200, { "Content-Type": "text/html" });
    response.end("<!doctype html><title>calendar</title>");
    return;
  }
  const file = url.pathname === "/sw.js" ? "sw.js" : url.pathname.slice(1);
  try {
    const body = await fs.readFile(path.join(root, file || "index.html"));
    response.writeHead(200, {
      "Content-Type": file.endsWith(".js")
        ? "application/javascript"
        : "text/plain",
    });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end("not found");
  }
});

await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
const origin = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${origin}/app/calendar`);
  await page.evaluate(() => {
    sessionStorage.setItem("mt-token", "test-session-token");
    return caches
      .open("mantapa-calendar-v1")
      .then(cache => cache.put("/legacy", new Response("legacy")))
      .then(() => navigator.serviceWorker.register("/sw.js"))
      .then(() => navigator.serviceWorker.ready);
  });
  await page.reload();
  await page.evaluate(
    partition =>
      fetch("/api/v1/bootstrap", {
        headers: { "X-Mantapa-Offline-Partition": partition },
      }),
    partition
  );
  await page.waitForTimeout(100);

  const snapshot = await page.evaluate(
    partition =>
      fetch(`/__mantapa_offline/calendar?partition=${partition}`).then(
        response => response.json()
      ),
    partition
  );
  assert.equal(snapshot.schema, "mantapa-calendar-offline-v2");
  assert.equal(snapshot.halls[0].name, "Main Hall");
  assert.equal(snapshot.occupancies[0].kind, "hold");
  assert.equal(snapshot.occupancies[0].customerName, undefined);
  assert.equal(snapshot.occupancies[0].phone, undefined);
  assert.equal(snapshot.muhurthamDays[0].holdHours, undefined);

  const cacheState = await page.evaluate(async () => {
    const names = await caches.keys();
    const entries = [];
    for (const name of names) {
      const cache = await caches.open(name);
      entries.push({
        name,
        urls: (await cache.keys()).map(request => request.url),
      });
    }
    return entries;
  });
  const calendarCache = cacheState.find(
    item => item.name === `mantapa-calendar-v2-${partition}`
  );
  assert.ok(calendarCache, "session-partitioned calendar cache exists");
  assert.deepEqual(calendarCache.urls, [
    `${origin}/__mantapa_offline/calendar`,
  ]);
  assert.equal(
    cacheState.some(item =>
      item.urls.some(
        url =>
          url.includes("/api/v1/bootstrap") || url.includes("/api/v1/auth/me")
      )
    ),
    false
  );

  await page.evaluate(async partition => {
    const registration = await navigator.serviceWorker.ready;
    registration.active.postMessage({ type: "CLEAR_SESSION", partition });
    await new Promise(resolve => setTimeout(resolve, 100));
  }, partition);
  const afterClear = await page.evaluate(() => caches.keys());
  assert.equal(
    afterClear.includes(`mantapa-calendar-v2-${partition}`),
    false,
    "logout/session clear deletes only this partition"
  );
  assert.equal(
    afterClear.includes("mantapa-calendar-v1"),
    false,
    "legacy shared cache is cleared"
  );
  console.log(
    "PWA worker audit passed: sanitized calendar-only snapshot, no auth/bootstrap cache, partition deletion, legacy cleanup."
  );
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
