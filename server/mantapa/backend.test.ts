/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { describe, expect, it } from "vitest";
import mysql from "mysql2/promise";
import { parseIndianDate } from "../../shared/dates";
import { formatPaise, percentageOfPaise, splitTax } from "../../shared/money";
import { bufferedIntervalsOverlap } from "./index";

describe("Mantapa shared business primitives", () => {
  it("parses day-first, named, and past-year Indian dates", () => {
    expect(parseIndianDate("14/2", new Date("2026-12-04T12:00:00Z"))?.date).toBe("2027-02-14");
    expect(parseIndianDate("14 Feb 2027")?.date).toBe("2027-02-14");
    expect(parseIndianDate("14 फरवरी 2027")?.date).toBe("2027-02-14");
  });
  it("keeps money as integer paise and reconciles split tax", () => {
    expect(percentageOfPaise(10001, 18)).toBe(1800);
    expect(splitTax(10001, 18)).toMatchObject({ cgst: 900, sgst: 900, totalTax: 1800 });
    expect(formatPaise(125000)).toContain("₹1,250.00");
  });
});

describe("Mantapa occupancy guard", () => {
  it("treats Full day and Morning as overlapping even though slot ids differ", () => {
    expect(bufferedIntervalsOverlap("06:00:00", "14:00:00", 0, 0, "06:00:00", "23:00:00", 0, 0)).toBe(true);
    expect(bufferedIntervalsOverlap("06:00:00", "23:00:00", 0, 0, "06:00:00", "14:00:00", 0, 0)).toBe(true);
  });

  it("counts configured setup and cleanup buffers in interval overlap", () => {
    expect(bufferedIntervalsOverlap("14:00:00", "15:00:00", 15, 15, "13:00:00", "13:45:00", 0, 0)).toBe(false);
    expect(bufferedIntervalsOverlap("14:00:00", "15:00:00", 15, 15, "13:00:00", "13:50:00", 0, 0)).toBe(true);
  });

  it("allows exactly one winner across 20 concurrent attempts on a temporary unique index", async () => {
    if (!process.env.DATABASE_URL) return;
    const pool = mysql.createPool({ uri: process.env.DATABASE_URL, connectionLimit: 20, maxIdle: 2, idleTimeout: 10_000 });
    const table = `mantapa_hold_race_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    try {
      await pool.query(`CREATE TEMPORARY TABLE ${table} (id INT AUTO_INCREMENT PRIMARY KEY, active_key VARCHAR(180) UNIQUE NOT NULL)`);
      const attempts = await Promise.allSettled(Array.from({ length: 20 }, () => pool.query(`INSERT INTO ${table}(active_key) VALUES(?)`, ["temporary:hall:slot:date"])));
      expect(attempts.filter(result => result.status === "fulfilled")).toHaveLength(1);
      expect(attempts.filter(result => result.status === "rejected")).toHaveLength(19);
    } finally {
      await pool.end();
    }
  }, 30_000);
});
