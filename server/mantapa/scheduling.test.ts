/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { describe, expect, it } from "vitest";
import {
  activeOccupancyMatchesHold,
  bufferedIntervalsOverlap,
  calculateHoldExpiry,
  compareWaitlistOrder,
  expireVenueHolds,
  reminderIdempotencyKey,
  waitlistOfferDeadline,
} from "./scheduling";

describe("Mantapa scheduling pure rules", () => {
  it("uses the configured 24-hour muhurtham hold duration without changing the start instant", () => {
    const start = new Date("2026-02-14T08:15:00.000Z");
    expect(calculateHoldExpiry(start, 24).toISOString()).toBe(
      "2026-02-15T08:15:00.000Z"
    );
    expect(start.toISOString()).toBe("2026-02-14T08:15:00.000Z");
  });

  it("rejects non-positive hold durations", () => {
    expect(() => calculateHoldExpiry(new Date(), 0)).toThrow(
      "holdHours must be positive"
    );
    expect(() => calculateHoldExpiry(new Date(), -24)).toThrow(
      "holdHours must be positive"
    );
  });

  it("gives every waitlist offer exactly a 12-hour first-refusal window", () => {
    const offeredAt = new Date("2026-02-14T08:15:00.000Z");
    expect(waitlistOfferDeadline(offeredAt).toISOString()).toBe(
      "2026-02-14T20:15:00.000Z"
    );
  });

  it("orders waitlist positions before ids, making a tie deterministic", () => {
    const entries = [
      { position: 2, id: 9 },
      { position: 1, id: 20 },
      { position: 1, id: 3 },
    ];
    expect([...entries].sort(compareWaitlistOrder)).toEqual([
      { position: 1, id: 3 },
      { position: 1, id: 20 },
      { position: 2, id: 9 },
    ]);
  });

  it("matches an expiring occupancy only when venue, holder and active key all match", () => {
    const hold = { venueId: 7, holdId: 31, activeKey: "7:4:2:2026-02-14" };
    const exact = {
      venue_id: 7,
      holder_id: 31,
      active_key: hold.activeKey,
      kind: "hold",
      status: "active",
    };
    expect(activeOccupancyMatchesHold(exact, hold)).toBe(true);
    expect(activeOccupancyMatchesHold({ ...exact, venue_id: 8 }, hold)).toBe(
      false
    );
    expect(activeOccupancyMatchesHold({ ...exact, holder_id: 32 }, hold)).toBe(
      false
    );
    expect(
      activeOccupancyMatchesHold(
        { ...exact, active_key: "7:4:2:2027-02-14" },
        hold
      )
    ).toBe(false);
    expect(
      activeOccupancyMatchesHold({ ...exact, kind: "booking" }, hold)
    ).toBe(false);
  });

  it("uses stable reminder keys so overlapping workers cannot duplicate simulator reminders", () => {
    expect(reminderIdempotencyKey(31, 24)).toBe("hold:31:reminder:24h");
    expect(reminderIdempotencyKey(31, 1)).toBe("hold:31:reminder:1h");
    expect(reminderIdempotencyKey(31, 24)).toBe(reminderIdempotencyKey(31, 24));
  });

  it("applies setup and cleanup buffers when deciding whether waitlist slots overlap", () => {
    expect(
      bufferedIntervalsOverlap(
        "14:00:00",
        "15:00:00",
        15,
        15,
        "13:00:00",
        "13:45:00",
        0,
        0
      )
    ).toBe(false);
    expect(
      bufferedIntervalsOverlap(
        "14:00:00",
        "15:00:00",
        15,
        15,
        "13:00:00",
        "13:50:00",
        0,
        0
      )
    ).toBe(true);
  });

  it("expires every component row using mysql2 result contracts and exact holder predicates", async () => {
    const hold = {
      id: 44,
      venue_id: 7,
      hall_id: 10,
      slot_id: 3,
      event_date: "2026-02-14",
      expires_at: "2026-02-13 00:00:00",
    };
    const calls: Array<{ sql: string; params: unknown[] }> = [];
    let initialHoldRead = true;
    let lockedHoldRead = true;
    const connection = {
      query: async (sql: string, params: unknown[] = []) => {
        calls.push({ sql, params });
        if (
          sql.includes(
            "SELECT h.* FROM mantapa_holds h WHERE h.status='active'"
          )
        ) {
          if (!initialHoldRead) return [[], []];
          initialHoldRead = false;
          return [[hold], []];
        }
        if (sql.includes("SELECT o.hall_id FROM mantapa_occupancies"))
          return [[{ hall_id: 10 }, { hall_id: 11 }], []];
        if (sql.includes("FROM mantapa_combination_halls")) return [[], []];
        if (sql.includes("FROM mantapa_halls WHERE venue_id"))
          return [params.slice(1).map(id => ({ id })), []];
        if (
          sql.includes("WHERE h.id=? AND h.venue_id=?") &&
          sql.includes("FOR UPDATE SKIP LOCKED")
        ) {
          if (!lockedHoldRead) return [[], []];
          lockedHoldRead = false;
          return [[hold], []];
        }
        if (sql.includes("SELECT o.id,o.hall_id,o.active_key"))
          return [
            [
              { id: 501, hall_id: 10, active_key: "7:10:3:2026-02-14" },
              { id: 502, hall_id: 11, active_key: "7:11:3:2026-02-14" },
            ],
            [],
          ];
        if (sql.includes("FROM mantapa_slots")) return [[], []];
        if (sql.startsWith("UPDATE mantapa_holds SET status='expired'"))
          return [{ affectedRows: 1 }, []];
        if (sql.startsWith("UPDATE mantapa_occupancies SET status='expired'"))
          return [{ affectedRows: 1 }, []];
        return [[], []];
      },
    };
    const deps = {
      query: async () => [],
      execute: async () => ({ affectedRows: 0 }) as any,
      tx: async <T>(work: (txConnection: any) => Promise<T>) =>
        work(connection as any),
    };

    await expect(expireVenueHolds(deps, 7)).resolves.toBe(1);
    const releases = calls.filter(call =>
      call.sql.startsWith("UPDATE mantapa_occupancies SET status='expired'")
    );
    expect(releases).toHaveLength(2);
    expect(releases.map(call => call.params.slice(0, 4))).toEqual([
      [501, 7, 44, "7:10:3:2026-02-14"],
      [502, 7, 44, "7:11:3:2026-02-14"],
    ]);
    expect(
      releases.every(call =>
        call.sql.includes(
          "id=? AND venue_id=? AND holder_id=? AND active_key <=> ?"
        )
      )
    ).toBe(true);
  });
});
