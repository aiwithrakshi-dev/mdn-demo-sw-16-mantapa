/*!
 * Mantapa management tests · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { deriveConfiguredQuoteLines, validateManagementPassword } from "./management";

describe("Mantapa management password policy", () => {
  it("requires ten characters plus a letter and a number", () => {
    expect(validateManagementPassword("short1Pass")).toBeNull();
    expect(validateManagementPassword("1234567890")).toContain("letter");
    expect(validateManagementPassword("abcdefghij")).toContain("number");
    expect(validateManagementPassword("short1")).toContain("10");
  });

  it("rejects common passwords except the fictional demo account password in demo mode", () => {
    expect(validateManagementPassword("Demo@12345", { demoMode: false, fictionalEmail: true })).toContain("common");
    expect(validateManagementPassword("Demo@12345", { demoMode: true, fictionalEmail: false })).toContain("common");
    expect(validateManagementPassword("Demo@12345", { demoMode: true, fictionalEmail: true })).toBeNull();
  });
});

describe("configured quote line derivation", () => {
  const input = { enquiryId: 10, guestCount: 250, hallId: 2, slotId: 3, date: "2027-02-14", rateCardIds: [7], packageIds: [9] };

  it("uses configured prices and multiplies per-guest packages", () => {
    const lines = deriveConfiguredQuoteLines(input, [
      { id: 7, label: "Main Hall · muhurtham", price_paise: 150000, gst_rate: null },
    ], [
      { id: 9, name: "Veg catering", price_paise: 12500, pricing_model: "per_guest", gst_rate: 5, sac: "9963" },
    ]);
    expect(lines).toEqual([
      { description: "Main Hall · muhurtham", amount: 150000, quantity: 1 },
      { description: "Veg catering", amount: 12500, quantity: 250, gstRate: 5, sac: "9963" },
    ]);
  });

  it("allows explicit ad-hoc lines without inventing a default line", () => {
    const lines = deriveConfiguredQuoteLines({ ...input, rateCardIds: [], packageIds: [], lines: [{ description: "Family-requested add-on", amount: 4000, quantity: 2 }] }, [], []);
    expect(lines).toEqual([{ description: "Family-requested add-on", amount: 4000, quantity: 2 }]);
    expect(() => deriveConfiguredQuoteLines({ ...input, rateCardIds: [], packageIds: [] }, [], [])).toThrow("explicit quote lines");
  });
});

describe("management migration", () => {
  it("is additive and does not seed guessed rates or prices", async () => {
    const migration = await readFile(new URL("./005_management.sql", import.meta.url), "utf8");
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS mantapa_rate_cards");
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS mantapa_packages");
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS mantapa_invites");
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS mantapa_step_up_authorizations");
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS mantapa_privacy_requests");
    expect(migration).not.toMatch(/INSERT\s+INTO\s+mantapa_rate_cards/i);
    expect(migration).not.toMatch(/DEFAULT\s+18/i);
  });
});
