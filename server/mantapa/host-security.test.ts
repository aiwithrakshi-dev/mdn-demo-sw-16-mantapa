/*!
 * Mantapa host security tests · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 */

import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  allocateIntegerPaise,
  allocateQuoteLines,
  isResetPasswordAcceptable,
} from "./index";

describe("host security pure policies", () => {
  it("requires a ten-character reset password with a letter and number and rejects common values", () => {
    expect(isResetPasswordAcceptable("short1")).toBe(false);
    expect(isResetPasswordAcceptable("1234567890")).toBe(false);
    expect(isResetPasswordAcceptable("abcdefghij")).toBe(false);
    expect(isResetPasswordAcceptable("Demo@12345")).toBe(false);
    expect(isResetPasswordAcceptable("VenueReset9")).toBe(true);
  });

  it("allocates integer paise proportionally and reconciles the remainder", () => {
    const allocation = allocateIntegerPaise(2, [2, 1]);
    expect(allocation).toEqual([1, 1]);
    expect(allocation.reduce((sum, value) => sum + value, 0)).toBe(2);
  });

  it("weights discount and tax by extended quantity, not unit amount", () => {
    const quote = allocateQuoteLines(
      [
        { description: "Hall", amount: 100, quantity: 1, gstRate: 18 },
        { description: "Catering", amount: 100, quantity: 3, gstRate: 5 },
      ],
      100,
      0
    );
    expect(quote.subtotal).toBe(400);
    expect(quote.discount).toBe(100);
    expect(quote.taxable).toBe(300);
    expect(quote.tax).toBe(25);
    expect(
      quote.lines.map(line => ({
        discount: line.discountPaise,
        taxable: line.taxablePaise,
        tax: line.taxPaise,
      }))
    ).toEqual([
      { discount: 25, taxable: 75, tax: 14 },
      { discount: 75, taxable: 225, tax: 11 },
    ]);
  });
});

describe("host security route contracts", () => {
  it("uses the transactional scheduling expiry export, redacts bootstrap, and removes legacy settings writes", async () => {
    const source = await readFile(
      new URL("./index.ts", import.meta.url),
      "utf8"
    );
    expect(source).toContain("expireVenueHolds(");
    expect(source).toContain("execute: execute as any");
    expect(source).toContain(
      'identity.role === "front desk" ? {} : safeSettings'
    );
    expect(source).toContain(
      'if (name === "documents" && !bootstrapDocumentsAllowed(identity.role)'
    );
    expect(source).not.toContain('router.patch("/settings"');
  });

  it("binds both money endpoints to unique idempotency claims and payload mismatch conflicts", async () => {
    const source = await readFile(
      new URL("./index.ts", import.meta.url),
      "utf8"
    );
    const migration = await readFile(
      new URL("./006_host_security.sql", import.meta.url),
      "utf8"
    );
    expect(source).toContain("IDEMPOTENCY_REQUIRED");
    expect(source).toContain("IDEMPOTENCY_KEY_REUSED");
    expect(source).toContain("staff_payment");
    expect(source).toContain("portal_payment");
    expect(migration).toContain(
      "UNIQUE KEY uq_payment_idempotency (venue_id, operation, idempotency_key)"
    );
    expect(migration).toContain("response_json JSON NOT NULL");
  });

  it("keeps accepted quote acceptance immutable and does not expose unexpected 5xx details", async () => {
    const source = await readFile(
      new URL("./index.ts", import.meta.url),
      "utf8"
    );
    expect(source).toContain("QUOTE_ACCEPTANCE_IMMUTABLE");
    expect(source).toContain("QUOTE_LOCKED");
    expect(source).toContain('"INTERNAL_ERROR"');
    expect(source).toContain('"The request could not be completed"');
  });
});
