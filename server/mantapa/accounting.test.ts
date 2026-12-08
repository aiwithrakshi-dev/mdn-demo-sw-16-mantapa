/*!
 * Mantapa accounting tests · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { describe, expect, it } from "vitest";
import {
  accountingDocumentTypesForRole,
  accountingResultFromQueryTuple,
  amountInWordsIndian,
  calculateTaxLines,
  canIssueAccountingDocument,
  canReadAccountingDocument,
  financialYearFor,
  isMalformedIssuedDocument,
  makeDocumentNumber,
  reconcileAdvanceTaxableLines,
} from "./accounting";

describe("Mantapa accounting pure helpers", () => {
  it("uses the Indian financial year boundary", () => {
    expect(financialYearFor("2026-03-31")).toBe("2025-26");
    expect(financialYearFor("2026-04-01")).toBe("2026-27");
    expect(financialYearFor(new Date("2026-04-01T00:00:00.000Z"))).toBe(
      "2026-27"
    );
    expect(financialYearFor("2026-04-01T00:00:00.000Z")).toBe("2026-27");
    expect(financialYearFor("Thu Apr 02 2026 12:00:00 GMT+0000")).toBe(
      "2026-27"
    );
    expect(() => financialYearFor("2026-02-31")).toThrow(
      "Invalid accounting date"
    );
    expect(() => financialYearFor("not-a-date")).toThrow(
      "Invalid accounting date"
    );
    expect(() => financialYearFor(new Date("invalid"))).toThrow(
      "Invalid accounting date"
    );
  });

  it("creates consecutive-style numbers no longer than sixteen characters", () => {
    expect(makeDocumentNumber("invoice", "2026-27", 12)).toBe(
      "INVOI/26-27/0012"
    );
    expect(makeDocumentNumber("RV", "2026-27", 1).length).toBeLessThanOrEqual(
      16
    );
    expect(() =>
      makeDocumentNumber("TOOLONGPREFIX", "2026-27", 1)
    ).not.toThrow();
  });

  it("writes Indian rupees and paise without losing a sub-rupee amount", () => {
    expect(amountInWordsIndian(0)).toBe("zero rupees only");
    expect(amountInWordsIndian(10050)).toBe(
      "one hundred rupees and fifty paise only"
    );
    expect(amountInWordsIndian(1234567890)).toContain(
      "one crore twenty three lakh forty five thousand six hundred seventy eight rupees"
    );
  });

  it("reconciles intra-state tax split with integer paise rounding", () => {
    const tax = calculateTaxLines(
      [{ description: "Venue", amountPaise: 10001, gstRate: 18, sac: "9963" }],
      "KA",
      "KA"
    );
    expect(tax).toMatchObject({
      taxablePaise: 10001,
      taxPaise: 1800,
      cgstPaise: 900,
      sgstPaise: 900,
      igstPaise: 0,
      totalPaise: 11801,
      interstate: false,
    });
    expect(tax.lines[0]?.totalPaise).toBe(
      tax.lines[0]!.taxablePaise + tax.lines[0]!.taxPaise
    );
  });

  it("switches to IGST when the accountant enters another place of supply", () => {
    const tax = calculateTaxLines(
      [{ description: "Service", amountPaise: 10000, gstRate: 18 }],
      "MH",
      "KA"
    );
    expect(tax).toMatchObject({
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 1800,
      totalPaise: 11800,
      interstate: true,
    });
  });

  it("does not invent tax for a bill of supply", () => {
    const tax = calculateTaxLines(
      [{ description: "Package", amountPaise: 125000, gstRate: 18 }],
      "KA",
      "KA",
      true
    );
    expect(tax).toMatchObject({
      taxablePaise: 125000,
      taxPaise: 0,
      totalPaise: 125000,
    });
  });

  it("enforces document visibility by role and type", () => {
    expect(accountingDocumentTypesForRole("owner")).toHaveLength(5);
    expect(accountingDocumentTypesForRole("accountant")).toContain(
      "refund_voucher"
    );
    expect(canReadAccountingDocument("manager", "tax_invoice")).toBe(true);
    expect(canReadAccountingDocument("manager", "receipt_voucher")).toBe(true);
    expect(canReadAccountingDocument("front desk", "receipt_voucher")).toBe(
      true
    );
    expect(canReadAccountingDocument("front desk", "credit_note")).toBe(false);
    expect(canReadAccountingDocument("vendor", "tax_invoice")).toBe(false);
    expect(canIssueAccountingDocument("accountant", "tax_invoice")).toBe(true);
    expect(canIssueAccountingDocument("manager", "tax_invoice")).toBe(false);
  });

  it("classifies malformed issued documents without changing their stored values", () => {
    expect(
      isMalformedIssuedDocument({ number: "RV/-/0001", financial_year: "NaN-NaN" })
    ).toBe(true);
    expect(
      isMalformedIssuedDocument({ number: "RV/28-29/0001", financial_year: "2028-29" })
    ).toBe(false);
  });

  it("reads mysql2 insert ids from the result tuple member", () => {
    expect(
      accountingResultFromQueryTuple([], { insertId: 231, affectedRows: 1 })
    ).toMatchObject({ insertId: 231, affectedRows: 1 });
    expect(
      accountingResultFromQueryTuple([{ id: 1 }], { insertId: 999 })
    ).toEqual({ insertId: 999 });
  });

  it("allocates already-taxed advances without changing configured line rates", () => {
    const result = reconcileAdvanceTaxableLines(
      [
        { description: "Hall", amountPaise: 10000, gstRate: 18 },
        { description: "Catering", amountPaise: 5000, gstRate: 5 },
      ],
      3000
    );
    expect(result.adjustedTaxablePaise).toBe(3000);
    expect(result.lines.map(line => line.amountPaise)).toEqual([8000, 4000]);
    expect(result.lines.map(line => line.gstRate)).toEqual([18, 5]);
  });
});
