/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { afterEach, describe, expect, it, vi } from "vitest";
import { attachOfflinePartition, readOfflineCalendarSnapshot } from "../client/src/lib/pwa";
const partition = "a".repeat(64);
afterEach(() => vi.unstubAllGlobals());
describe("private calendar client helper", () => {
  it("returns the same opaque partition it adds to request headers", async () => {
    vi.stubGlobal("window", { sessionStorage: { getItem: () => partition } });
    const headers = new Headers();
    expect(await attachOfflinePartition(headers)).toBe(partition);
    expect(headers.get("X-Mantapa-Offline-Partition")).toBe(partition);
  });
  it("requests only the current partitioned offline snapshot", async () => {
    vi.stubGlobal("window", { sessionStorage: { getItem: () => partition } });
    const fetcher = vi.fn(async () => ({ ok: true, json: async () => ({ offline: true, occupancies: [] }) }));
    vi.stubGlobal("fetch", fetcher);
    expect(await readOfflineCalendarSnapshot()).toEqual({ offline: true, occupancies: [] });
    expect(fetcher).toHaveBeenCalledWith(`/__mantapa_offline/calendar?partition=${partition}`, { cache: "no-store" });
  });
  it("does not request a snapshot without a signed-in partition", async () => {
    vi.stubGlobal("window", { sessionStorage: { getItem: () => null } });
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    await expect(readOfflineCalendarSnapshot()).rejects.toThrow("session is unavailable");
    expect(fetcher).not.toHaveBeenCalled();
  });
});
