/*!
 * Mantapa accounting · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import fs from "node:fs/promises";
import crypto from "node:crypto";
import fontkit from "@pdf-lib/fontkit";
import path from "node:path";
import {
  Router,
  Request,
  Response,
  NextFunction,
  RequestHandler,
} from "express";
import { PDFDocument, PDFFont, PDFPage, rgb } from "pdf-lib";
import { storageGetSignedUrl, storagePutPrivate } from "../storage";
import {
  assertNonNegativePaise,
  formatPaise,
  splitTax,
} from "../../shared/money";
import { APP_NAME, CREDIT } from "../../shared/credits";

type FontkitRegenerator = {
  mark: <T extends Function>(generator: T) => T;
  wrap: (
    body: (context: Record<string, any>) => unknown,
    generator?: Function
  ) => Iterator<unknown>;
};
const installFontkitRegenerator = (): void => {
  const root = globalThis as typeof globalThis & {
    regeneratorRuntime?: FontkitRegenerator;
  };
  if (root.regeneratorRuntime) return;
  const define = (object: object, property: PropertyKey, value: unknown) =>
    Object.defineProperty(object, property, {
      value,
      enumerable: false,
      configurable: true,
      writable: true,
    });
  let cached:
    | {
        w: (
          body: Function,
          generator: Function,
          self?: unknown,
          tryLocs?: unknown[]
        ) => Iterator<unknown>;
        m: <T extends Function>(generator: T) => T;
      }
    | undefined;
  const runtimeCore = () => {
    if (cached) return cached;
    let t: unknown;
    const iteratorKey =
      (typeof Symbol === "function" && Symbol.iterator) || "@@iterator";
    const toStringTag =
      (typeof Symbol === "function" && Symbol.toStringTag) || "@@toStringTag";
    const wrap = (
      body: Function,
      generator: Function,
      self?: unknown,
      tryLocs?: unknown[]
    ) => {
      const context = {
        prev: 0,
        next: 0,
        sent: undefined,
        done: false,
        stop() {
          this.done = true;
          return this.rval;
        },
        rval: undefined,
      } as Record<string, any>;
      let executing = false;
      const invoke = (method: string, arg: unknown) => {
        if (executing) throw new Error("Generator is already running");
        executing = true;
        context.method = method;
        context.arg = arg;
        try {
          while (true) {
            const value = body.call(self, context);
            if (context.done) return { value, done: true };
            return { value, done: false };
          }
        } finally {
          executing = false;
        }
      };
      const iterator = {
        next: (arg?: unknown) => invoke("next", arg),
        throw: (arg?: unknown) => invoke("throw", arg),
        return: (arg?: unknown) => invoke("return", arg),
        [iteratorKey]: function (this: Iterator<unknown>) {
          return this;
        },
      } as unknown as Iterator<unknown> & Iterable<unknown>;
      return iterator;
    };
    function mark<T extends Function>(generator: T): T {
      if (Object.setPrototypeOf)
        Object.setPrototypeOf(generator, GeneratorFunctionPrototype.prototype);
      define(generator, toStringTag, "GeneratorFunction");
      return generator;
    }
    function GeneratorFunctionPrototype() {}
    function Generator() {}
    const generatorPrototype = (Generator.prototype = Object.create(
      ([] as unknown[])[iteratorKey as keyof unknown[]]
        ? Object.getPrototypeOf(
            Object.getPrototypeOf(
              ([] as unknown[])[iteratorKey as keyof unknown[]] as Function
            )
          )
        : Object.prototype
    ));
    GeneratorFunctionPrototype.prototype = generatorPrototype;
    define(generatorPrototype, "constructor", GeneratorFunctionPrototype);
    define(generatorPrototype, toStringTag, "Generator");
    define(generatorPrototype, iteratorKey, function (this: unknown) {
      return this;
    });
    cached = { w: wrap, m: mark };
    return cached;
  };
  const core = runtimeCore();
  root.regeneratorRuntime = {
    mark: core.m,
    wrap: (body, generator) => core.w(body, generator ?? function () {}),
  };
};
installFontkitRegenerator();

export type AccountingRow = Record<string, unknown>;
export type AccountingAuth = {
  userId: number;
  email: string;
  name: string;
  role: string;
  venueId: number | null;
  venue?: AccountingRow | null;
};
export type AccountingResult = {
  insertId?: number | bigint;
  affectedRows?: number;
};
export type AccountingConnection = {
  query: (sql: string, params?: unknown[]) => Promise<[unknown, unknown]>;
};
export type AccountingDeps = {
  query: (sql: string, params?: unknown[]) => Promise<AccountingRow[]>;
  execute: (sql: string, params?: unknown[]) => Promise<AccountingResult>;
  tx: <T>(work: (connection: AccountingConnection) => Promise<T>) => Promise<T>;
  requireAuth: RequestHandler;
  role: (...roles: string[]) => RequestHandler;
  getAuth: (req: Request) => AccountingAuth;
  requireVenue: (req: Request, res: Response) => AccountingAuth | null;
  result: (res: Response, value: unknown, status?: number) => unknown;
  fail: (
    res: Response,
    status: number,
    code: string,
    message: string,
    fields?: unknown
  ) => unknown;
  cleanRow: (row: AccountingRow) => Record<string, unknown>;
  /** Optional host adapter for sensitive accounting writes. */
  requireStepUp?: (
    req: Request,
    venueId: number,
    action: string
  ) => Promise<void>;
  /** Marker set only by trusted server-side receipt services, never by a route. */
  trustedInternalService?: "verified-payment" | "seed-backfill";
};

export type DocumentType =
  | "receipt_voucher"
  | "tax_invoice"
  | "refund_voucher"
  | "credit_note"
  | "bill_of_supply";
type TaxInput = {
  description: string;
  amountPaise: number;
  gstRate?: number | null;
  sac?: string;
  quantity?: number;
};
type TaxOutput = TaxInput & {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
  totalPaise: number;
};

type IssueInput = {
  type: DocumentType;
  bookingId?: number;
  paymentId?: number;
  quoteId?: number;
  lines?: unknown;
  placeOfSupply?: string;
  idempotencyKey: string;
  reference?: string;
};

type DocumentBundle = {
  document: AccountingRow;
  lines: AccountingRow[];
  created: boolean;
};

export const ACCOUNTING_DOCUMENT_TYPES: readonly DocumentType[] = [
  "receipt_voucher",
  "tax_invoice",
  "refund_voucher",
  "credit_note",
  "bill_of_supply",
];
const DOCUMENT_TYPES = new Set<DocumentType>(ACCOUNTING_DOCUMENT_TYPES);
const FRONT_DESK_DOCUMENT_TYPES = new Set<DocumentType>([
  "receipt_voucher",
  "refund_voucher",
]);
export const ACCOUNTING_STEP_UP_ACTIONS = {
  issue: "documents.issue",
  export: "documents.export",
  reverse: "payments.reverse",
  cancel: "documents.cancel",
  refundsApprove: "refunds.approve",
} as const;
const DOCUMENT_NUMBER_PATTERN = /^[A-Z0-9]{1,5}\/\d{2}-\d{2}\/\d{4}$/u;
const FINANCIAL_YEAR_PATTERN = /^\d{4}-\d{2}$/u;
const DEFAULT_PREFIX: Record<DocumentType, string> = {
  receipt_voucher: "RV",
  tax_invoice: "INV",
  refund_voucher: "RFV",
  credit_note: "CN",
  bill_of_supply: "BOS",
};
const pdfText = (value: unknown): string => String(value ?? "");
const PDF_WIDTH = 595;
const PDF_HEIGHT = 842;
const PDF_LEFT = 48;
const PDF_RIGHT = 547;
const PDF_CONTENT_BOTTOM = 82;
const PDF_FOOTER_Y = 34;
const pdfCredit = `${APP_NAME} · Design & developed by ${CREDIT.name}`;

const asRows = (value: unknown): AccountingRow[] =>
  Array.isArray(value) ? (value as AccountingRow[]) : [];
const asObject = (value: unknown): AccountingRow => {
  if (typeof value === "string") {
    try {
      return asObject(JSON.parse(value));
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" ? (value as AccountingRow) : {};
};
const numberId = (value: unknown): number =>
  typeof value === "bigint" ? Number(value) : Number(value ?? 0);
const finiteInteger = (value: unknown, field: string): number => {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isSafeInteger(number))
    throw Object.assign(
      new Error(`${field} must be an integer number of paise`),
      { status: 400, code: "VALIDATION_ERROR" }
    );
  return number;
};
const positiveId = (value: unknown, field: string): number | undefined => {
  if (value === undefined || value === null || value === "") return undefined;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0)
    throw Object.assign(new Error(`${field} must be a positive integer`), {
      status: 400,
      code: "VALIDATION_ERROR",
    });
  return number;
};
const json = (value: unknown): string => JSON.stringify(value ?? {});
const parseJson = (value: unknown): unknown => {
  if (typeof value !== "string") return value ?? {};
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
};
const dayString = (value: unknown): string => {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? new Date().toISOString()).slice(0, 10);
};

/** Type-aware read permissions for the staff accounting surface. */
export function accountingDocumentTypesForRole(role: string): DocumentType[] {
  const normalized = role.trim().toLowerCase();
  if (normalized === "owner" || normalized === "accountant")
    return [...ACCOUNTING_DOCUMENT_TYPES];
  if (normalized === "manager") return [...ACCOUNTING_DOCUMENT_TYPES];
  if (normalized === "front desk")
    return ACCOUNTING_DOCUMENT_TYPES.filter(type =>
      FRONT_DESK_DOCUMENT_TYPES.has(type)
    );
  return [];
}

export function canReadAccountingDocument(
  role: string,
  type: unknown
): type is DocumentType {
  const normalizedType = String(type ?? "").trim() as DocumentType;
  return accountingDocumentTypesForRole(role).includes(normalizedType);
}

export function canIssueAccountingDocument(
  role: string,
  type: unknown
): type is DocumentType {
  const normalizedRole = role.trim().toLowerCase();
  const normalizedType = String(type ?? "").trim() as DocumentType;
  return (
    (normalizedRole === "owner" || normalizedRole === "accountant") &&
    DOCUMENT_TYPES.has(normalizedType)
  );
}

export function isMalformedIssuedDocument(document: AccountingRow): boolean {
  return (
    !DOCUMENT_NUMBER_PATTERN.test(String(document.number ?? "")) ||
    !FINANCIAL_YEAR_PATTERN.test(String(document.financial_year ?? ""))
  );
}

/** Financial years are Indian financial years, starting on 1 April. */
export function financialYearFor(value: string | Date = new Date()): string {
  let date: Date;
  if (value instanceof Date) {
    date = new Date(value.getTime());
  } else if (typeof value === "string") {
    const text = value.trim();
    const parts = /^(\d{4})-(\d{2})-(\d{2})/u.exec(text);
    if (parts) {
      const year = Number(parts[1]);
      const month = Number(parts[2]);
      const day = Number(parts[3]);
      const check = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
      if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day
      )
        throw Object.assign(new Error("Invalid accounting date"), {
          status: 400,
          code: "INVALID_DATE",
        });
      date = new Date(text.length === 10 ? `${text}T12:00:00Z` : text);
    } else {
      date = new Date(text);
    }
  } else {
    throw Object.assign(new Error("Invalid accounting date"), {
      status: 400,
      code: "INVALID_DATE",
    });
  }
  if (!Number.isFinite(date.getTime()))
    throw Object.assign(new Error("Invalid accounting date"), {
      status: 400,
      code: "INVALID_DATE",
    });
  const year = date.getUTCFullYear();
  const start = date.getUTCMonth() >= 3 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** Consecutive GST document numbers stay within the 16-character statutory limit. */
export function makeDocumentNumber(
  prefix: string,
  financialYear: string,
  sequence: number
): string {
  const cleanPrefix =
    prefix
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 5) || "DOC";
  const shortYear = financialYear.slice(2).replace(/[^0-9-]/g, "");
  const number = `${cleanPrefix}/${shortYear}/${String(sequence).padStart(4, "0")}`;
  if (number.length > 16)
    throw Object.assign(
      new Error(
        "Document series prefix produces a number longer than 16 characters"
      ),
      { status: 400, code: "SERIES_TOO_LONG" }
    );
  return number;
}

/** Indian numbering words, used only to render the amount that was recorded. */
export function amountInWordsIndian(value: number): string {
  const negative = value < 0;
  let paiseValue = Math.abs(Math.trunc(value));
  const rupees = Math.floor(paiseValue / 100);
  const paisePart = paiseValue % 100;
  const wordsBelowThousand = (n: number): string => {
    const ones = [
      "zero",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine",
      "ten",
      "eleven",
      "twelve",
      "thirteen",
      "fourteen",
      "fifteen",
      "sixteen",
      "seventeen",
      "eighteen",
      "nineteen",
    ];
    const tens = [
      "",
      "",
      "twenty",
      "thirty",
      "forty",
      "fifty",
      "sixty",
      "seventy",
      "eighty",
      "ninety",
    ];
    if (n < 20) return ones[n];
    if (n < 100)
      return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ""}`;
    return `${ones[Math.floor(n / 100)]} hundred${n % 100 ? ` ${wordsBelowThousand(n % 100)}` : ""}`;
  };
  const groups: Array<[number, string]> = [
    [10000000, "crore"],
    [100000, "lakh"],
    [1000, "thousand"],
  ];
  let remaining = rupees;
  const parts: string[] = [];
  for (const [divisor, label] of groups) {
    const group = Math.floor(remaining / divisor);
    if (group) {
      parts.push(`${wordsBelowThousand(group)} ${label}`);
      remaining %= divisor;
    }
  }
  if (remaining || parts.length === 0)
    parts.push(wordsBelowThousand(remaining));
  const rupeeWords = `${negative ? "minus " : ""}${parts.join(" ")} rupee${rupees === 1 ? "" : "s"}`;
  return `${rupeeWords}${paisePart ? ` and ${wordsBelowThousand(paisePart)} paise` : ""} only`;
}

/** Shared GST arithmetic: integer paise, half-away-from-zero rounding, and reconciled splits. */
export function calculateTaxLines(
  lines: TaxInput[],
  placeOfSupply: string,
  venueState: string,
  forceNoTax = false
): {
  lines: TaxOutput[];
  taxablePaise: number;
  taxPaise: number;
  totalPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  interstate: boolean;
} {
  const interstate =
    placeOfSupply.trim().toUpperCase() !== venueState.trim().toUpperCase();
  const output = lines.map(line => {
    const taxablePaise = assertNonNegativePaise(
      finiteInteger(line.amountPaise, "amountPaise")
    );
    const rate = forceNoTax
      ? 0
      : line.gstRate === null || line.gstRate === undefined
        ? 0
        : Number(line.gstRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100)
      throw Object.assign(new Error("gstRate must be between 0 and 100"), {
        status: 400,
        code: "VALIDATION_ERROR",
      });
    const tax = splitTax(taxablePaise, rate, interstate);
    return {
      ...line,
      gstRate: line.gstRate ?? 0,
      taxablePaise,
      cgstPaise: tax.cgst,
      sgstPaise: tax.sgst,
      igstPaise: tax.igst,
      taxPaise: tax.totalTax,
      totalPaise: taxablePaise + tax.totalTax,
    };
  });
  return {
    lines: output,
    taxablePaise: output.reduce((sum, line) => sum + line.taxablePaise, 0),
    taxPaise: output.reduce((sum, line) => sum + line.taxPaise, 0),
    totalPaise: output.reduce((sum, line) => sum + line.totalPaise, 0),
    cgstPaise: output.reduce((sum, line) => sum + line.cgstPaise, 0),
    sgstPaise: output.reduce((sum, line) => sum + line.sgstPaise, 0),
    igstPaise: output.reduce((sum, line) => sum + line.igstPaise, 0),
    interstate,
  };
}

/**
 * Allocate previously taxed advance taxable value across final-invoice lines.
 * Allocation is deterministic, integer-only, and retains each line's configured
 * rate; the caller records the resulting advance as a visible document note.
 */
export function reconcileAdvanceTaxableLines(
  lines: TaxInput[],
  advanceTaxablePaise: number
): { lines: TaxInput[]; adjustedTaxablePaise: number } {
  const requested = assertNonNegativePaise(
    finiteInteger(advanceTaxablePaise, "advanceTaxablePaise")
  );
  const total = lines.reduce(
    (sum, line) =>
      sum +
      assertNonNegativePaise(finiteInteger(line.amountPaise, "amountPaise")),
    0
  );
  const target = Math.min(Number(requested), total);
  if (!target || !total)
    return { lines: lines.map(line => ({ ...line })), adjustedTaxablePaise: 0 };
  let allocated = 0;
  const adjusted = lines.map((line, index) => {
    const amount = assertNonNegativePaise(
      finiteInteger(line.amountPaise, "amountPaise")
    );
    const allocation =
      index === lines.length - 1
        ? target - allocated
        : Math.min(
            Number(amount),
            Math.floor((target * Number(amount)) / total)
          );
    allocated += allocation;
    return { ...line, amountPaise: Number(amount) - allocation };
  });
  return { lines: adjusted, adjustedTaxablePaise: allocated };
}

export function allocateTaxableLines(
  lines: TaxInput[],
  targetPaise: number
): { lines: TaxInput[]; allocatedPaise: number } {
  const target = assertNonNegativePaise(
    finiteInteger(targetPaise, "targetPaise")
  );
  const total = lines.reduce(
    (sum, line) =>
      sum +
      assertNonNegativePaise(finiteInteger(line.amountPaise, "amountPaise")),
    0
  );
  if (Number(target) > total)
    throw Object.assign(
      new Error("Allocated taxable amount exceeds configured quote lines"),
      { status: 409, code: "GST_CONFIGURATION_REQUIRED" }
    );
  if (!Number(target) || !total)
    return {
      lines: lines.map(line => ({ ...line, amountPaise: 0 })),
      allocatedPaise: 0,
    };
  let allocated = 0;
  const output = lines.map((line, index) => {
    const amount = assertNonNegativePaise(
      finiteInteger(line.amountPaise, "amountPaise")
    );
    const allocation =
      index === lines.length - 1
        ? Number(target) - allocated
        : Math.min(
            Number(amount),
            Math.floor((Number(target) * Number(amount)) / total)
          );
    allocated += allocation;
    return { ...line, amountPaise: allocation };
  });
  return { lines: output, allocatedPaise: allocated };
}

const route =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    void fn(req, res, next).catch(next);
  };
/** mysql2 returns [rows, ResultSetHeader] for writes; never read insertId from rows. */
export function accountingResultFromQueryTuple(
  rawRows: unknown,
  rawResult: unknown
): AccountingResult {
  return (
    !Array.isArray(rawRows) && rawRows && typeof rawRows === "object"
      ? rawRows
      : rawResult && typeof rawResult === "object"
        ? rawResult
        : {}
  ) as AccountingResult;
}
const connectionQuery = async (
  connection: AccountingConnection,
  sql: string,
  params: unknown[] = []
): Promise<{ rows: AccountingRow[]; result: AccountingResult }> => {
  const [rawRows, rawResult] = await connection.query(sql, params);
  return {
    rows: asRows(rawRows),
    result: accountingResultFromQueryTuple(rawRows, rawResult),
  };
};
const errorStatus = (
  error: unknown
): { status: number; code: string; message: string } => {
  const typed = error as { status?: number; code?: string; message?: string };
  return {
    status: typed.status ?? 500,
    code: typed.code ?? "ACCOUNTING_ERROR",
    message: typed.message ?? "The accounting operation could not be completed",
  };
};
const normalizeState = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toUpperCase()
    .slice(0, 2);
const documentLabel = (type: DocumentType): string =>
  ({
    receipt_voucher: "Receipt voucher",
    tax_invoice: "Tax invoice",
    refund_voucher: "Refund voucher",
    credit_note: "Credit note",
    bill_of_supply: "Bill of supply",
  })[type];

function documentType(value: unknown): DocumentType {
  const type = String(value ?? "").trim() as DocumentType;
  if (!DOCUMENT_TYPES.has(type))
    throw Object.assign(new Error("Unsupported accounting document type"), {
      status: 400,
      code: "VALIDATION_ERROR",
    });
  return type;
}

function issueInput(body: unknown, requestKey: unknown): IssueInput {
  const input = asObject(body);
  const key = String(requestKey ?? input.idempotencyKey ?? "").trim();
  if (!key || key.length > 180)
    throw Object.assign(new Error("An Idempotency-Key header is required"), {
      status: 400,
      code: "IDEMPOTENCY_REQUIRED",
    });
  return {
    type: documentType(input.type),
    bookingId: positiveId(input.bookingId, "bookingId"),
    paymentId: positiveId(input.paymentId, "paymentId"),
    quoteId: positiveId(input.quoteId, "quoteId"),
    lines: input.lines,
    placeOfSupply: input.placeOfSupply
      ? normalizeState(input.placeOfSupply)
      : undefined,
    idempotencyKey: key,
    reference: input.reference
      ? String(input.reference).slice(0, 180)
      : undefined,
  };
}

function configuredPrefix(settings: AccountingRow, type: DocumentType): string {
  const series = asObject(settings.documentSeries ?? settings.document_series);
  const configured =
    series[type] ??
    series[`${type}Prefix`] ??
    series[
      type.replace(/_([a-z])/g, (_, letter) => String(letter).toUpperCase())
    ];
  return typeof configured === "string" && configured.trim()
    ? configured.trim()
    : DEFAULT_PREFIX[type];
}

function normalizeTaxInputs(
  raw: unknown,
  fallbackDescription: string
): TaxInput[] {
  if (!Array.isArray(raw) || raw.length === 0)
    return [
      { description: fallbackDescription, amountPaise: 0, gstRate: null },
    ];
  return raw.map((entry, index) => {
    const line = asObject(entry);
    const amount =
      line.amountPaise ?? line.taxablePaise ?? line.amount ?? line.taxable;
    const amountPaise = finiteInteger(
      amount ?? 0,
      `lines[${index}].amountPaise`
    );
    if (amountPaise < 0)
      throw Object.assign(
        new Error("Document lines cannot have negative taxable amounts"),
        { status: 400, code: "VALIDATION_ERROR" }
      );
    const rateValue = line.gstRate ?? line.taxRate;
    const rate =
      rateValue === undefined || rateValue === null || rateValue === ""
        ? null
        : Number(rateValue);
    if (rate !== null && (!Number.isFinite(rate) || rate < 0 || rate > 100))
      throw Object.assign(new Error("gstRate must be between 0 and 100"), {
        status: 400,
        code: "VALIDATION_ERROR",
      });
    return {
      description: String(line.description ?? fallbackDescription).slice(
        0,
        255
      ),
      amountPaise,
      gstRate: rate,
      sac: line.sac ? String(line.sac).slice(0, 32) : undefined,
      quantity: line.quantity === undefined ? 1 : Number(line.quantity),
    };
  });
}

async function sourceRows(
  deps: AccountingDeps,
  venueId: number,
  input: IssueInput
): Promise<{
  venue: AccountingRow;
  payment?: AccountingRow;
  quote?: AccountingRow;
  booking?: AccountingRow;
}> {
  const venue = (
    await deps.query("SELECT * FROM mantapa_venues WHERE id=? LIMIT 1", [
      venueId,
    ])
  )[0];
  if (!venue)
    throw Object.assign(new Error("Venue not found"), {
      status: 404,
      code: "NOT_FOUND",
    });
  const result: {
    venue: AccountingRow;
    payment?: AccountingRow;
    quote?: AccountingRow;
    booking?: AccountingRow;
  } = { venue };
  if (input.bookingId)
    result.booking = (
      await deps.query(
        "SELECT * FROM mantapa_bookings WHERE id=? AND venue_id=? LIMIT 1",
        [input.bookingId, venueId]
      )
    )[0];
  if (input.paymentId)
    result.payment = (
      await deps.query(
        "SELECT * FROM mantapa_payments WHERE id=? AND venue_id=? LIMIT 1",
        [input.paymentId, venueId]
      )
    )[0];
  if (input.quoteId)
    result.quote = (
      await deps.query(
        "SELECT * FROM mantapa_quotes WHERE id=? AND venue_id=? LIMIT 1",
        [input.quoteId, venueId]
      )
    )[0];
  if (result.booking && !result.quote)
    result.quote = (
      await deps.query(
        "SELECT * FROM mantapa_quotes WHERE id=? AND venue_id=? LIMIT 1",
        [result.booking.quote_id, venueId]
      )
    )[0];
  if (result.payment && !result.booking && result.payment.booking_id)
    result.booking = (
      await deps.query(
        "SELECT * FROM mantapa_bookings WHERE id=? AND venue_id=? LIMIT 1",
        [result.payment.booking_id, venueId]
      )
    )[0];
  if (result.payment && !result.quote && result.payment.quote_id)
    result.quote = (
      await deps.query(
        "SELECT * FROM mantapa_quotes WHERE id=? AND venue_id=? LIMIT 1",
        [result.payment.quote_id, venueId]
      )
    )[0];
  if (
    (input.bookingId && !result.booking) ||
    (input.paymentId && !result.payment) ||
    (input.quoteId && !result.quote)
  )
    throw Object.assign(
      new Error("The accounting source was not found in this venue"),
      { status: 404, code: "NOT_FOUND" }
    );
  return result;
}

type AdvanceReconciliation = {
  receiptCount: number;
  advanceTotalPaise: number;
  advanceTaxablePaise: number;
  advanceTaxPaise: number;
  taxOnAdvances: boolean;
};

async function priorAdvanceTotals(
  deps: AccountingDeps,
  venueId: number,
  bookingId: number | undefined
): Promise<AdvanceReconciliation> {
  if (!bookingId)
    return {
      receiptCount: 0,
      advanceTotalPaise: 0,
      advanceTaxablePaise: 0,
      advanceTaxPaise: 0,
      taxOnAdvances: false,
    };
  const rows = await deps.query(
    "SELECT d.* FROM mantapa_documents d LEFT JOIN mantapa_payments p ON p.id=d.payment_id AND p.venue_id=d.venue_id WHERE d.venue_id=? AND d.type='receipt_voucher' AND (d.booking_id=? OR p.booking_id=?) ORDER BY d.id",
    [venueId, bookingId, bookingId]
  );
  let advanceTotalPaise = 0;
  let advanceTaxablePaise = 0;
  let advanceTaxPaise = 0;
  let taxedAdvance = false;
  for (const row of rows) {
    const data = asObject(parseJson(row.data));
    if (typeof data.taxOnAdvances !== "boolean")
      throw Object.assign(
        new Error(
          "A prior receipt is missing its configured tax-on-advances basis"
        ),
        { status: 409, code: "GST_CONFIGURATION_REQUIRED" }
      );
    const total = finiteInteger(row.total_paise ?? 0, "receipt.totalPaise");
    const taxable = finiteInteger(
      data.taxablePaise ?? 0,
      "receipt.taxablePaise"
    );
    const tax = finiteInteger(data.taxPaise ?? 0, "receipt.taxPaise");
    if (total < 0 || taxable < 0 || tax < 0 || taxable + tax !== total)
      throw Object.assign(
        new Error(
          "A prior receipt does not reconcile its configured taxable value and tax"
        ),
        { status: 409, code: "ACCOUNTING_INTEGRITY_ERROR" }
      );
    advanceTotalPaise += total;
    if (data.taxOnAdvances === true) {
      advanceTaxablePaise += taxable;
      advanceTaxPaise += tax;
      taxedAdvance = true;
    }
  }
  return {
    receiptCount: rows.length,
    advanceTotalPaise,
    advanceTaxablePaise,
    advanceTaxPaise,
    taxOnAdvances: taxedAdvance,
  };
}

async function loadDocument(
  deps: AccountingDeps,
  venueId: number,
  id: number
): Promise<DocumentBundle | null> {
  const document = (
    await deps.query(
      "SELECT d.* FROM mantapa_documents d WHERE d.id=? AND d.venue_id=? LIMIT 1",
      [id, venueId]
    )
  )[0];
  if (!document) return null;
  const lines = await deps.query(
    "SELECT * FROM mantapa_document_lines WHERE document_id=? ORDER BY line_number",
    [id]
  );
  return { document, lines, created: false };
}

type PdfFontSlot = { font: PDFFont; hasGlyph: (codePoint: number) => boolean };
type PdfFonts = {
  regular: PdfFontSlot;
  bold: PdfFontSlot;
  devanagari: PdfFontSlot;
  kannada: PdfFontSlot;
};
type PdfCursor = {
  pdf: PDFDocument;
  fonts: PdfFonts;
  page: PDFPage;
  y: number;
  pageNumber: number;
};

async function loadPdfFonts(pdf: PDFDocument): Promise<PdfFonts> {
  pdf.registerFontkit(fontkit);
  const readFont = async (filename: string): Promise<PdfFontSlot> => {
    const fontPath = filename.startsWith("/")
      ? filename
      : path.join(process.cwd(), "server/mantapa/fonts", filename);
    const data = await fs.readFile(fontPath);
    const parsed = fontkit.create(data);
    return {
      font: await pdf.embedFont(data),
      hasGlyph: (codePoint: number) => parsed.hasGlyphForCodePoint(codePoint),
    };
  };
  const [regular, bold, devanagari, kannada] = await Promise.all([
    readFont("manrope-400.ttf"),
    readFont("manrope-700.ttf"),
    readFont(
      path.join(process.cwd(), "server/mantapa/fonts/noto-devanagari.ttf")
    ),
    readFont(path.join(process.cwd(), "server/mantapa/fonts/noto-kannada.ttf")),
  ]);
  return { regular, bold, devanagari, kannada };
}

const graphemes = (value: string): string[] =>
  Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value),
    part => part.segment
  );
const slotSupports = (slot: PdfFontSlot, value: string): boolean =>
  [...value].every(character => slot.hasGlyph(character.codePointAt(0) ?? 0));
const fontForCluster = (
  cluster: string,
  fonts: PdfFonts,
  useBold = false
): PdfFontSlot => {
  const latin = useBold ? fonts.bold : fonts.regular;
  if (slotSupports(latin, cluster)) return latin;
  if (
    /[\u0900-\u097F]/u.test(cluster) &&
    slotSupports(fonts.devanagari, cluster)
  )
    return fonts.devanagari;
  if (/[\u0C80-\u0CFF]/u.test(cluster) && slotSupports(fonts.kannada, cluster))
    return fonts.kannada;
  if (slotSupports(fonts.devanagari, cluster)) return fonts.devanagari;
  if (slotSupports(fonts.kannada, cluster)) return fonts.kannada;
  return latin;
};
const measurePdfText = (
  value: string,
  size: number,
  fonts: PdfFonts,
  useBold = false
): number => {
  let width = 0;
  for (const cluster of graphemes(value))
    width += fontForCluster(cluster, fonts, useBold).font.widthOfTextAtSize(
      cluster,
      size
    );
  return width;
};
function drawPdfRuns(
  page: PDFPage,
  value: string,
  x: number,
  y: number,
  size: number,
  fonts: PdfFonts,
  useBold = false,
  color = rgb(0.12, 0.12, 0.12)
): void {
  let cursor = x;
  for (const cluster of graphemes(value)) {
    const font = fontForCluster(cluster, fonts, useBold).font;
    page.drawText(cluster, { x: cursor, y, size, font, color });
    cursor += font.widthOfTextAtSize(cluster, size);
  }
}
const wrapMeasuredText = (
  value: string,
  maxWidth: number,
  size: number,
  fonts: PdfFonts,
  useBold = false
): string[] => {
  const output: string[] = [];
  for (const rawLine of pdfText(value).split(/\r?\n/u)) {
    let line = "";
    for (const word of rawLine.trim().split(/\s+/u).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (measurePdfText(candidate, size, fonts, useBold) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) output.push(line);
      line = "";
      for (const cluster of graphemes(word)) {
        if (
          line &&
          measurePdfText(`${line}${cluster}`, size, fonts, useBold) > maxWidth
        ) {
          output.push(line);
          line = "";
        }
        line += cluster;
      }
    }
    if (line || !rawLine) output.push(line);
  }
  return output.length ? output : [""];
};
const rightAlignedX = (
  value: string,
  right: number,
  size: number,
  fonts: PdfFonts,
  useBold = false
): number =>
  Math.max(PDF_LEFT, right - measurePdfText(value, size, fonts, useBold));
const formatPdfDate = (value: unknown): string => {
  const date = value instanceof Date ? value : new Date(String(value ?? ""));
  if (!Number.isFinite(date.getTime())) return String(value ?? "");
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
};
const isFictionalDemoVenue = (venue: AccountingRow): boolean =>
  asObject(parseJson(venue.settings)).demo === true ||
  /\(demo\)/iu.test(String(venue.name ?? ""));
function drawToran(
  page: PDFPage,
  y: number,
  color: ReturnType<typeof rgb>
): void {
  page.drawLine({
    start: { x: PDF_LEFT, y },
    end: { x: PDF_RIGHT, y },
    thickness: 0.6,
    color,
  });
  for (let x = PDF_LEFT + 8; x < PDF_RIGHT; x += 18)
    page.drawCircle({ x, y: y - 3, size: 1.6, color });
}

function newPdfPage(cursor: PdfCursor): void {
  cursor.page = cursor.pdf.addPage([PDF_WIDTH, PDF_HEIGHT]);
  cursor.pageNumber += 1;
  cursor.y = 790;
}
function footerPdfPage(cursor: PdfCursor): void {
  drawPdfRuns(
    cursor.page,
    pdfCredit,
    PDF_LEFT,
    PDF_FOOTER_Y,
    7.5,
    cursor.fonts,
    false,
    rgb(0.28, 0.28, 0.28)
  );
  const pageLabel = `Page ${cursor.pageNumber}`;
  cursor.page.drawText(pageLabel, {
    x: rightAlignedX(pageLabel, PDF_RIGHT, 7.5, cursor.fonts),
    y: PDF_FOOTER_Y,
    size: 7.5,
    font: cursor.fonts.regular.font,
    color: rgb(0.28, 0.28, 0.28),
  });
}
function finishPdf(cursor: PdfCursor): void {
  footerPdfPage(cursor);
}
function ensurePdfSpace(cursor: PdfCursor, height: number): void {
  if (cursor.y - height < PDF_CONTENT_BOTTOM) {
    footerPdfPage(cursor);
    newPdfPage(cursor);
  }
}
function drawWrappedPdf(
  cursor: PdfCursor,
  value: string,
  size: number,
  maxWidth: number,
  useBold = false,
  lineGap = 4,
  color = rgb(0.12, 0.12, 0.12)
): void {
  const lineHeight = size + lineGap;
  for (const line of wrapMeasuredText(
    value,
    maxWidth,
    size,
    cursor.fonts,
    useBold
  )) {
    ensurePdfSpace(cursor, lineHeight);
    drawPdfRuns(
      cursor.page,
      line,
      PDF_LEFT,
      cursor.y,
      size,
      cursor.fonts,
      useBold,
      color
    );
    cursor.y -= lineHeight;
  }
}
function drawRightPdf(
  cursor: PdfCursor,
  value: string,
  right: number,
  size: number,
  useBold = false
): void {
  const x = rightAlignedX(value, right, size, cursor.fonts, useBold);
  drawPdfRuns(cursor.page, value, x, cursor.y, size, cursor.fonts, useBold);
}

export async function renderDocumentPdf(
  venue: AccountingRow,
  document: AccountingRow,
  lines: AccountingRow[]
): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const fonts = await loadPdfFonts(pdf);
  const cursor: PdfCursor = {
    pdf,
    fonts,
    page: pdf.addPage([PDF_WIDTH, PDF_HEIGHT]),
    y: 790,
    pageNumber: 1,
  };
  const titleColor = rgb(0.55, 0.11, 0.18);
  drawPdfRuns(
    cursor.page,
    APP_NAME,
    PDF_LEFT,
    cursor.y,
    22,
    fonts,
    true,
    titleColor
  );
  const label = documentLabel(String(document.type) as DocumentType);
  cursor.page.drawText(label, {
    x: rightAlignedX(label, PDF_RIGHT, 14, fonts, true),
    y: cursor.y + 1,
    size: 14,
    font: fonts.bold.font,
    color: titleColor,
  });
  cursor.y -= 34;
  drawToran(cursor.page, cursor.y + 10, titleColor);
  if (isFictionalDemoVenue(venue))
    drawWrappedPdf(
      cursor,
      "DEMO · Fictional sample document",
      8,
      500,
      true,
      3,
      titleColor
    );
  drawWrappedPdf(cursor, String(venue.name ?? "Venue"), 12, 320, true);
  drawWrappedPdf(
    cursor,
    String(venue.address ?? `${venue.city ?? ""}, India`),
    9,
    500
  );
  if (
    venue.gstin !== undefined &&
    venue.gstin !== null &&
    String(venue.gstin).trim()
  )
    drawWrappedPdf(cursor, `GSTIN: ${String(venue.gstin)}`, 9, 500);
  drawWrappedPdf(
    cursor,
    `Document no: ${String(document.number ?? "")}`,
    10,
    500,
    true
  );
  drawWrappedPdf(
    cursor,
    `Financial year: ${String(document.financial_year ?? "")}`,
    9,
    500
  );
  const documentData = asObject(parseJson(document.data));
  drawWrappedPdf(
    cursor,
    `Place of supply: ${String(documentData.placeOfSupply ?? venue.state_code ?? "")}`,
    9,
    500
  );
  const source = asObject(documentData.source);
  const customerGstin =
    source.customerGstin ?? source.customerGSTIN ?? source.customer_gstin;
  const customerAddress = source.customerAddress ?? source.customer_address;
  if (
    customerGstin !== undefined &&
    customerGstin !== null &&
    String(customerGstin).trim()
  )
    drawWrappedPdf(cursor, `Customer GSTIN: ${String(customerGstin)}`, 9, 500);
  if (
    customerAddress !== undefined &&
    customerAddress !== null &&
    String(customerAddress).trim()
  )
    drawWrappedPdf(
      cursor,
      `Customer address: ${String(customerAddress)}`,
      9,
      500
    );
  cursor.y -= 6;
  const drawTableHeader = () => {
    cursor.page.drawLine({
      start: { x: PDF_LEFT, y: cursor.y },
      end: { x: PDF_RIGHT, y: cursor.y },
      thickness: 0.7,
      color: titleColor,
    });
    cursor.y -= 18;
    drawPdfRuns(cursor.page, "Description", PDF_LEFT, cursor.y, 9, fonts, true);
    drawPdfRuns(
      cursor.page,
      "Taxable",
      rightAlignedX("Taxable", 370, 9, fonts, true),
      cursor.y,
      9,
      fonts,
      true
    );
    drawPdfRuns(
      cursor.page,
      "Tax",
      rightAlignedX("Tax", 450, 9, fonts, true),
      cursor.y,
      9,
      fonts,
      true
    );
    drawPdfRuns(
      cursor.page,
      "Total",
      rightAlignedX("Total", PDF_RIGHT, 9, fonts, true),
      cursor.y,
      9,
      fonts,
      true
    );
    cursor.y -= 18;
  };
  drawTableHeader();
  for (const line of lines) {
    const descriptionLines = wrapMeasuredText(
      String(line.description ?? ""),
      220,
      8.5,
      fonts
    );
    const rowHeight = Math.max(16, descriptionLines.length * 12 + 4);
    if (cursor.y - rowHeight < PDF_CONTENT_BOTTOM) {
      footerPdfPage(cursor);
      newPdfPage(cursor);
      drawTableHeader();
    }
    descriptionLines.forEach((part, index) =>
      drawPdfRuns(
        cursor.page,
        part,
        PDF_LEFT,
        cursor.y - index * 12,
        8.5,
        fonts
      )
    );
    drawRightPdfAt(
      cursor.page,
      formatPaise(Number(line.taxable_paise ?? 0)),
      370,
      cursor.y,
      8.5,
      fonts
    );
    drawRightPdfAt(
      cursor.page,
      formatPaise(Number(line.tax_paise ?? 0)),
      450,
      cursor.y,
      8.5,
      fonts
    );
    drawRightPdfAt(
      cursor.page,
      formatPaise(Number(line.total_paise ?? 0)),
      PDF_RIGHT,
      cursor.y,
      8.5,
      fonts
    );
    cursor.y -= rowHeight;
  }
  cursor.y -= 8;
  const totals = [
    ["Taxable value", "taxablePaise"],
    ["CGST", "cgstPaise"],
    ["SGST", "sgstPaise"],
    ["IGST", "igstPaise"],
    ["Rounding / total tax", "taxPaise"],
  ] as const;
  for (const [labelText, key] of totals) {
    const amount = Number(documentData[key] ?? 0);
    if (amount || key === "taxablePaise") {
      ensurePdfSpace(cursor, 16);
      drawPdfRuns(cursor.page, labelText, 330, cursor.y, 9, fonts);
      drawRightPdf(cursor, formatPaise(amount), PDF_RIGHT, 9);
      cursor.y -= 15;
    }
  }
  ensurePdfSpace(cursor, 22);
  drawPdfRuns(cursor.page, "Total", 330, cursor.y, 11, fonts, true);
  drawRightPdf(
    cursor,
    formatPaise(Number(document.total_paise ?? 0)),
    PDF_RIGHT,
    11,
    true
  );
  cursor.y -= 24;
  const advanceAdjustment = asObject(documentData.advanceAdjustment);
  if (Number(advanceAdjustment.advanceTotalPaise ?? 0) > 0) {
    ensurePdfSpace(cursor, 52);
    drawPdfRuns(
      cursor.page,
      "Advance already receipted",
      330,
      cursor.y,
      9,
      fonts
    );
    drawRightPdf(
      cursor,
      formatPaise(Number(advanceAdjustment.advanceTotalPaise ?? 0)),
      PDF_RIGHT,
      9
    );
    cursor.y -= 15;
    if (advanceAdjustment.appliedToTaxInvoice === true) {
      drawPdfRuns(
        cursor.page,
        "Taxable advance adjusted",
        330,
        cursor.y,
        9,
        fonts
      );
      drawRightPdf(
        cursor,
        formatPaise(Number(advanceAdjustment.appliedTaxablePaise ?? 0)),
        PDF_RIGHT,
        9
      );
      cursor.y -= 15;
    }
    drawPdfRuns(
      cursor.page,
      "Balance due after advance",
      330,
      cursor.y,
      10,
      fonts,
      true
    );
    drawRightPdf(
      cursor,
      formatPaise(
        Number(
          advanceAdjustment.amountDueAfterAdvancePaise ??
            document.total_paise ??
            0
        )
      ),
      PDF_RIGHT,
      10,
      true
    );
    cursor.y -= 20;
  }
  drawWrappedPdf(
    cursor,
    `Amount in words: ${String(documentData.amountInWords ?? amountInWordsIndian(Number(document.total_paise ?? 0)))}`,
    9,
    500,
    true
  );
  if (documentData.irnRequired)
    drawWrappedPdf(
      cursor,
      "IRN required — record the IRN obtained by the venue's accountant; Mantapa does not file e-invoices.",
      8,
      500
    );
  drawWrappedPdf(
    cursor,
    "Prepared from venue settings. Confirm tax treatment with your accountant.",
    8,
    500
  );
  ensurePdfSpace(cursor, 74);
  cursor.page.drawLine({
    start: { x: 392, y: cursor.y - 8 },
    end: { x: PDF_RIGHT, y: cursor.y - 8 },
    thickness: 0.7,
    color: rgb(0.35, 0.35, 0.35),
  });
  cursor.page.drawText("Authorised signatory", {
    x: rightAlignedX("Authorised signatory", PDF_RIGHT, 9, fonts),
    y: cursor.y - 24,
    size: 9,
    font: fonts.regular.font,
  });
  finishPdf(cursor);
  return Buffer.from(await pdf.save());
}

function drawRightPdfAt(
  page: PDFPage,
  value: string,
  right: number,
  y: number,
  size: number,
  fonts: PdfFonts,
  useBold = false
): void {
  drawPdfRuns(
    page,
    value,
    rightAlignedX(value, right, size, fonts, useBold),
    y,
    size,
    fonts,
    useBold
  );
}

export async function renderVendorStatementPdf(
  venue: AccountingRow,
  vendor: AccountingRow,
  rows: AccountingRow[]
): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const fonts = await loadPdfFonts(pdf);
  const cursor: PdfCursor = {
    pdf,
    fonts,
    page: pdf.addPage([PDF_WIDTH, PDF_HEIGHT]),
    y: 790,
    pageNumber: 1,
  };
  const titleColor = rgb(0.55, 0.11, 0.18);
  const drawHeader = () => {
    drawPdfRuns(
      cursor.page,
      `${APP_NAME} · Vendor statement`,
      PDF_LEFT,
      790,
      18,
      fonts,
      true,
      titleColor
    );
    cursor.y = 758;
    drawWrappedPdf(
      cursor,
      `${String(vendor.name ?? "Vendor")} · ${String(venue.name ?? "Venue")}`,
      11,
      500
    );
    drawWrappedPdf(
      cursor,
      "No payment collected by Mantapa. Entries reflect the venue's outside-ledger records.",
      8,
      500
    );
    cursor.y -= 18;
  };
  drawHeader();
  for (const row of rows) {
    const entry = `${String(row.entry_type ?? "entry")} · ${String(row.note ?? row.reference ?? "")}`;
    const entryLines = wrapMeasuredText(entry, 370, 8, fonts);
    const rowHeight = Math.max(14, entryLines.length * 11 + 3);
    if (cursor.y - rowHeight < PDF_CONTENT_BOTTOM) {
      footerPdfPage(cursor);
      newPdfPage(cursor);
      drawHeader();
    }
    entryLines.forEach((part, index) =>
      drawPdfRuns(cursor.page, part, PDF_LEFT, cursor.y - index * 11, 8, fonts)
    );
    drawRightPdfAt(
      cursor.page,
      formatPaise(Number(row.amount_paise ?? 0)),
      PDF_RIGHT,
      cursor.y,
      8,
      fonts
    );
    cursor.y -= rowHeight;
  }
  finishPdf(cursor);
  return Buffer.from(await pdf.save());
}

export async function renderQuotePdf(
  venue: AccountingRow,
  quote: AccountingRow
): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const fonts = await loadPdfFonts(pdf);
  const cursor: PdfCursor = {
    pdf,
    fonts,
    page: pdf.addPage([PDF_WIDTH, PDF_HEIGHT]),
    y: 790,
    pageNumber: 1,
  };
  const titleColor = rgb(0.55, 0.11, 0.18);
  const drawHeader = () => {
    drawPdfRuns(
      cursor.page,
      `${APP_NAME} · Quote`,
      PDF_LEFT,
      790,
      20,
      fonts,
      true,
      titleColor
    );
    cursor.y = 758;
    drawToran(cursor.page, cursor.y + 10, titleColor);
    if (isFictionalDemoVenue(venue))
      drawWrappedPdf(
        cursor,
        "DEMO · Fictional sample quote",
        8,
        500,
        true,
        3,
        titleColor
      );
    drawWrappedPdf(cursor, String(venue.name ?? "Venue"), 12, 500, true);
    drawWrappedPdf(
      cursor,
      `Quote ${String(quote.id ?? "")} · Valid until ${quote.valid_until ? formatPdfDate(quote.valid_until) : "venue confirmation"}`,
      9,
      500
    );
    drawWrappedPdf(
      cursor,
      `Customer: ${String(quote.customer_name ?? "Family")}`,
      10,
      500
    );
    cursor.y -= 18;
  };
  drawHeader();
  const lines = parseJson(quote.line_items);
  if (Array.isArray(lines))
    for (const entry of lines) {
      const line = asObject(entry);
      const descriptionLines = wrapMeasuredText(
        String(line.description ?? "Venue service"),
        350,
        9,
        fonts
      );
      const rowHeight = Math.max(16, descriptionLines.length * 12 + 4);
      if (cursor.y - rowHeight < PDF_CONTENT_BOTTOM) {
        footerPdfPage(cursor);
        newPdfPage(cursor);
        drawHeader();
      }
      descriptionLines.forEach((part, index) =>
        drawPdfRuns(
          cursor.page,
          part,
          PDF_LEFT,
          cursor.y - index * 12,
          9,
          fonts
        )
      );
      drawRightPdfAt(
        cursor.page,
        formatPaise(Number(line.amountPaise ?? line.amount ?? 0)),
        PDF_RIGHT,
        cursor.y,
        9,
        fonts
      );
      cursor.y -= rowHeight;
    }
  ensurePdfSpace(cursor, 88);
  cursor.y -= 8;
  for (const [label, value] of [
    ["Subtotal", quote.subtotal_paise],
    ["Tax", quote.tax_paise],
  ] as const) {
    drawPdfRuns(cursor.page, `${label}:`, 360, cursor.y, 9, fonts);
    drawRightPdf(cursor, formatPaise(Number(value ?? 0)), PDF_RIGHT, 9);
    cursor.y -= 17;
  }
  drawPdfRuns(cursor.page, "Total:", 360, cursor.y, 11, fonts, true);
  drawRightPdf(
    cursor,
    formatPaise(Number(quote.total_paise ?? 0)),
    PDF_RIGHT,
    11,
    true
  );
  cursor.y -= 34;
  drawWrappedPdf(
    cursor,
    "Prepared from venue settings. Confirm tax treatment with your accountant.",
    8,
    500
  );
  ensurePdfSpace(cursor, 68);
  cursor.page.drawLine({
    start: { x: 392, y: cursor.y - 8 },
    end: { x: PDF_RIGHT, y: cursor.y - 8 },
    thickness: 0.7,
    color: rgb(0.35, 0.35, 0.35),
  });
  if (quote.acceptance_name && quote.accepted_at) {
    drawWrappedPdf(
      cursor,
      `Accepted by: ${String(quote.acceptance_name)}`,
      9,
      500,
      true,
      3
    );
    drawWrappedPdf(
      cursor,
      `Accepted on: ${formatPdfDate(quote.accepted_at)}`,
      8,
      500
    );
  } else {
    drawWrappedPdf(
      cursor,
      "Acceptance: Pending family acceptance",
      9,
      500,
      true,
      3
    );
  }
  drawPdfRuns(
    cursor.page,
    "Authorised signatory",
    rightAlignedX("Authorised signatory", PDF_RIGHT, 9, fonts),
    cursor.y - 4,
    9,
    fonts
  );
  cursor.y -= 34;
  finishPdf(cursor);
  return Buffer.from(await pdf.save());
}

async function streamPrivatePdf(res: Response, key: string): Promise<void> {
  if (!key)
    throw Object.assign(new Error("This document has no stored PDF"), {
      status: 503,
      code: "PDF_NOT_READY",
    });
  const signedUrl = await storageGetSignedUrl(key, 300);
  const response = await fetch(signedUrl);
  if (!response.ok)
    throw Object.assign(new Error("Stored PDF could not be retrieved"), {
      status: 502,
      code: "STORAGE_UNAVAILABLE",
    });
  const data = Buffer.from(await response.arrayBuffer());
  res
    .set({
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
    })
    .send(data);
}

async function issueDocument(
  deps: AccountingDeps,
  venueId: number,
  userId: number,
  input: IssueInput
): Promise<DocumentBundle> {
  const source = await sourceRows(deps, venueId, input);
  const settings = asObject(source.venue.settings);
  const placeOfSupply =
    input.placeOfSupply ?? normalizeState(source.venue.state_code);
  const venueState = normalizeState(source.venue.state_code);
  if (!placeOfSupply)
    throw Object.assign(
      new Error("Venue state is required before issuing a GST document"),
      { status: 400, code: "GST_CONFIGURATION_REQUIRED" }
    );
  if (
    input.type === "receipt_voucher" &&
    input.paymentId &&
    String(source.payment?.status) !== "verified"
  )
    throw Object.assign(
      new Error("Only verified payments receive a receipt voucher"),
      { status: 409, code: "PAYMENT_NOT_VERIFIED" }
    );
  const quoteLines = source.quote ? parseJson(source.quote.line_items) : [];
  const paymentAmount = source.payment
    ? Math.abs(Number(source.payment.amount_paise ?? 0))
    : 0;
  let rawLines: unknown = input.lines;
  if (!Array.isArray(rawLines) || rawLines.length === 0) {
    if (
      (input.type === "receipt_voucher" || input.type === "refund_voucher") &&
      source.payment
    ) {
      const description =
        input.type === "refund_voucher"
          ? "Advance refunded"
          : "Advance received";
      if (
        settings.taxOnAdvances === true &&
        Array.isArray(quoteLines) &&
        quoteLines.length
      ) {
        const quoteTaxLines = normalizeTaxInputs(quoteLines, description);
        rawLines = allocateTaxableLines(quoteTaxLines, paymentAmount).lines.map(
          line => ({
            ...line,
            description: `${description} · ${line.description}`,
          })
        );
      } else {
        const configuredRate =
          asObject(Array.isArray(quoteLines) ? quoteLines[0] : undefined)
            .gstRate ?? settings.gstRate;
        rawLines = [
          {
            description,
            amountPaise: paymentAmount,
            gstRate:
              settings.taxOnAdvances === true ? (configuredRate ?? null) : null,
          },
        ];
      }
    } else if (Array.isArray(quoteLines) && quoteLines.length)
      rawLines = quoteLines;
  }
  let normalized = normalizeTaxInputs(rawLines, documentLabel(input.type));
  if (normalized.every(line => line.amountPaise === 0) && paymentAmount)
    normalized[0]!.amountPaise = paymentAmount;
  if (
    (input.type === "tax_invoice" || input.type === "credit_note") &&
    normalized.some(line => line.gstRate === null)
  )
    throw Object.assign(
      new Error(
        "Enter a GST rate on every line; Mantapa never guesses tax rates"
      ),
      { status: 400, code: "GST_CONFIGURATION_REQUIRED" }
    );
  if (
    input.type === "receipt_voucher" &&
    settings.taxOnAdvances === true &&
    normalized.some(line => line.gstRate === null)
  )
    throw Object.assign(
      new Error(
        "Tax on advances is enabled but the payment has no configured GST rate"
      ),
      { status: 400, code: "GST_CONFIGURATION_REQUIRED" }
    );
  const advances =
    input.type === "tax_invoice"
      ? await priorAdvanceTotals(
          deps,
          venueId,
          source.booking ? numberId(source.booking.id) : undefined
        )
      : {
          receiptCount: 0,
          advanceTotalPaise: 0,
          advanceTaxablePaise: 0,
          advanceTaxPaise: 0,
          taxOnAdvances: false,
        };
  if (
    advances.taxOnAdvances &&
    advances.advanceTaxablePaise >
      normalized.reduce((sum, line) => sum + line.amountPaise, 0)
  )
    throw Object.assign(
      new Error("Taxed advances exceed the final invoice taxable value"),
      { status: 409, code: "ACCOUNTING_INTEGRITY_ERROR" }
    );
  const advanceAllocation = advances.taxOnAdvances
    ? reconcileAdvanceTaxableLines(normalized, advances.advanceTaxablePaise)
    : { lines: normalized, adjustedTaxablePaise: 0 };
  normalized = advanceAllocation.lines;
  const tax = calculateTaxLines(
    normalized,
    placeOfSupply,
    venueState,
    input.type === "bill_of_supply"
  );
  // Statutory series follow the document issue date, never a future event date.
  const issuedOn = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const financialYear = financialYearFor(issuedOn);
  const storedData = {
    issuedOn,
    type: input.type,
    venueId,
    bookingId: source.booking
      ? numberId(source.booking.id)
      : (input.bookingId ?? null),
    paymentId: source.payment
      ? numberId(source.payment.id)
      : (input.paymentId ?? null),
    quoteId: source.quote ? numberId(source.quote.id) : (input.quoteId ?? null),
    placeOfSupply,
    venueState,
    taxablePaise: tax.taxablePaise,
    taxPaise: tax.taxPaise,
    cgstPaise: tax.cgstPaise,
    sgstPaise: tax.sgstPaise,
    igstPaise: tax.igstPaise,
    interstate: tax.interstate,
    amountInWords: amountInWordsIndian(tax.totalPaise),
    taxOnAdvances: settings.taxOnAdvances === true,
    advanceAdjustment: advances.receiptCount
      ? {
          receiptCount: advances.receiptCount,
          advanceTotalPaise: advances.advanceTotalPaise,
          advanceTaxablePaise: advances.advanceTaxablePaise,
          advanceTaxPaise: advances.advanceTaxPaise,
          appliedTaxablePaise: advanceAllocation.adjustedTaxablePaise,
          appliedToTaxInvoice:
            input.type === "tax_invoice" &&
            advanceAllocation.adjustedTaxablePaise > 0,
          amountDueAfterAdvancePaise: advances.taxOnAdvances
            ? tax.totalPaise
            : Math.max(0, tax.totalPaise - advances.advanceTotalPaise),
        }
      : null,
    irnRequired:
      settings.eInvoicing === true || settings.eInvoicingApplicable === true,
    accountantNote:
      "Mantapa prepares documents from the codes and rates you set. Confirm them with your accountant.",
    reference: input.reference ?? null,
    source: {
      customerName:
        source.booking?.customer_name ?? source.quote?.customer_name ?? null,
      eventDate: source.booking?.event_date ?? source.quote?.event_date ?? null,
      customerGstin:
        source.booking?.customer_gstin ??
        source.booking?.customerGSTIN ??
        source.quote?.customer_gstin ??
        source.quote?.customerGSTIN ??
        null,
      customerAddress:
        source.booking?.customer_address ??
        source.booking?.customerAddress ??
        source.quote?.customer_address ??
        source.quote?.customerAddress ??
        null,
    },
  };
  const lineRows = tax.lines.map((line, index) => ({
    ...line,
    lineNumber: index + 1,
  }));
  const created = await deps.tx(async connection => {
    const existing = await connectionQuery(
      connection,
      "SELECT response_json FROM mantapa_accounting_idempotency WHERE venue_id=? AND idempotency_key=? AND operation=? LIMIT 1 FOR UPDATE",
      [venueId, input.idempotencyKey, "document_issue"]
    );
    if (existing.rows[0]) {
      const response = asObject(parseJson(existing.rows[0].response_json));
      const existingDocument = await connectionQuery(
        connection,
        "SELECT * FROM mantapa_documents WHERE id=? AND venue_id=? LIMIT 1",
        [response.documentId, venueId]
      );
      if (!existingDocument.rows[0])
        throw Object.assign(
          new Error("Idempotency record points to a missing document"),
          { status: 500, code: "ACCOUNTING_INTEGRITY_ERROR" }
        );
      const existingLines = await connectionQuery(
        connection,
        "SELECT * FROM mantapa_document_lines WHERE document_id=? ORDER BY line_number",
        [response.documentId]
      );
      return {
        document: existingDocument.rows[0],
        lines: existingLines.rows,
        created: false,
      };
    }
    const series = configuredPrefix(settings, input.type);
    await connection.query(
      "INSERT INTO mantapa_document_series(venue_id,document_type,financial_year,prefix,next_number) VALUES(?,?,?,?,1) ON DUPLICATE KEY UPDATE prefix=VALUES(prefix)",
      [venueId, input.type, financialYear, series]
    );
    const locked = await connectionQuery(
      connection,
      "SELECT id,prefix,next_number FROM mantapa_document_series WHERE venue_id=? AND document_type=? AND financial_year=? FOR UPDATE",
      [venueId, input.type, financialYear]
    );
    const seriesRow = locked.rows[0];
    const sequence = numberId(seriesRow?.next_number);
    const number = makeDocumentNumber(
      String(seriesRow?.prefix ?? series),
      financialYear,
      sequence
    );
    await connection.query(
      "UPDATE mantapa_document_series SET next_number=next_number+1 WHERE id=?",
      [seriesRow?.id]
    );
    const inserted = await connectionQuery(
      connection,
      "INSERT INTO mantapa_documents(venue_id,booking_id,payment_id,type,number,financial_year,total_paise,pdf_key,data) VALUES(?,?,?,?,?,?,?,?,?)",
      [
        venueId,
        storedData.bookingId,
        storedData.paymentId,
        input.type,
        number,
        financialYear,
        tax.totalPaise,
        null,
        json(storedData),
      ]
    );
    const documentId = numberId(inserted.result.insertId);
    for (const line of lineRows)
      await connection.query(
        "INSERT INTO mantapa_document_lines(document_id,line_number,description,sac,quantity,taxable_paise,gst_rate,cgst_paise,sgst_paise,igst_paise,tax_paise,total_paise) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
        [
          documentId,
          line.lineNumber,
          line.description,
          line.sac ?? null,
          line.quantity ?? 1,
          line.taxablePaise,
          line.gstRate,
          line.cgstPaise,
          line.sgstPaise,
          line.igstPaise,
          line.taxPaise,
          line.totalPaise,
        ]
      );
    await connection.query(
      "INSERT INTO mantapa_accounting_idempotency(venue_id,idempotency_key,operation,response_json) VALUES(?,?,?,?)",
      [venueId, input.idempotencyKey, "document_issue", json({ documentId })]
    );
    await connection.query(
      "INSERT INTO mantapa_accounting_audit(venue_id,user_id,action,entity_type,entity_id,metadata) VALUES(?,?,?,?,?,?)",
      [
        venueId,
        userId,
        "document_issued",
        "document",
        documentId,
        json({ type: input.type, number, financialYear }),
      ]
    );
    const document = (
      await connectionQuery(
        connection,
        "SELECT * FROM mantapa_documents WHERE id=?",
        [documentId]
      )
    ).rows[0];
    const lines = (
      await connectionQuery(
        connection,
        "SELECT * FROM mantapa_document_lines WHERE document_id=? ORDER BY line_number",
        [documentId]
      )
    ).rows;
    return { document, lines, created: true };
  });
  if (!created.created && created.document.pdf_key) return created;
  const pdf = await renderDocumentPdf(
    source.venue,
    created.document,
    created.lines
  );
  let key: string;
  try {
    key = (
      await storagePutPrivate(
        `accounting/${venueId}/${String(created.document.number)}.pdf`,
        pdf,
        "application/pdf"
      )
    ).key;
  } catch (error) {
    throw Object.assign(
      new Error(
        `Document ${String(created.document.number)} was recorded but its private PDF could not be stored`
      ),
      { status: 503, code: "STORAGE_UNAVAILABLE", cause: error }
    );
  }
  await deps.execute(
    "UPDATE mantapa_documents SET pdf_key=? WHERE id=? AND venue_id=? AND pdf_key IS NULL",
    [key, created.document.id, venueId]
  );
  const stored = await loadDocument(
    deps,
    venueId,
    numberId(created.document.id)
  );
  if (!stored)
    throw Object.assign(new Error("Issued document disappeared"), {
      status: 500,
      code: "ACCOUNTING_INTEGRITY_ERROR",
    });
  return stored;
}

/** Parent integration point for the existing payment verification callback. */
export async function issueReceiptVoucher(
  deps: AccountingDeps,
  venueId: number,
  paymentId: number,
  userId: number,
  idempotencyKey = `payment-verify-receipt-${paymentId}`
): Promise<DocumentBundle> {
  if (
    deps.trustedInternalService !== "verified-payment" &&
    deps.trustedInternalService !== "seed-backfill"
  )
    throw Object.assign(
      new Error("Receipt issuance is restricted to a trusted internal service"),
      { status: 403, code: "INTERNAL_SERVICE_REQUIRED" }
    );
  return issueDocument(deps, venueId, userId, {
    type: "receipt_voucher",
    paymentId,
    idempotencyKey,
  });
}

async function idempotentJson(
  deps: AccountingDeps,
  venueId: number,
  key: string,
  operation: string
): Promise<AccountingRow | null> {
  const row = (
    await deps.query(
      "SELECT response_json FROM mantapa_accounting_idempotency WHERE venue_id=? AND idempotency_key=? AND operation=? LIMIT 1",
      [venueId, key, operation]
    )
  )[0];
  return row ? asObject(parseJson(row.response_json)) : null;
}

async function requireAccountingStepUp(
  deps: AccountingDeps,
  req: Request,
  venueId: number,
  action: string
): Promise<void> {
  if (!deps.requireStepUp)
    throw Object.assign(
      new Error("Password confirmation is unavailable for this accounting action"),
      { status: 503, code: "STEP_UP_UNAVAILABLE" }
    );
  await deps.requireStepUp(req, venueId, action);
}

const csvCell = (value: unknown): string => {
  const text = String(value ?? "");
  return /[",\n\r]/u.test(text) ? `"${text.replace(/"/gu, '""')}"` : text;
};

export async function prepareAccounting(pool: {
  query: (sql: string) => Promise<unknown> | unknown;
}): Promise<void> {
  const sql = await fs.readFile(
    path.join(process.cwd(), "server", "mantapa", "002_accounting.sql"),
    "utf8"
  );
  for (const statement of sql
    .replace(/^\s*--.*$/gm, "")
    .split(";")
    .map(part => part.trim())
    .filter(Boolean))
    await pool.query(statement);
}

export function registerAccountingRoutes(
  router: Router,
  deps: AccountingDeps
): Router {
  router.get(
    "/documents",
    deps.requireAuth,
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const allowedTypes = accountingDocumentTypesForRole(identity.role);
      if (!allowedTypes.length)
        return deps.fail(
          res,
          403,
          "FORBIDDEN",
          "Your role cannot view accounting documents"
        );
      const requested =
        req.query.type === undefined
          ? undefined
          : String(req.query.type).trim();
      if (
        requested !== undefined &&
        !canReadAccountingDocument(identity.role, requested)
      )
        return deps.fail(
          res,
          403,
          "FORBIDDEN",
          "Your role cannot view this document type"
        );
      const types = requested ? [requested] : allowedTypes;
      const placeholders = types.map(() => "?").join(",");
      const rows = await deps.query(
        `SELECT * FROM mantapa_documents WHERE venue_id=? AND type IN (${placeholders}) ORDER BY created_at DESC,id DESC`,
        [identity.venueId, ...types]
      );
      return deps.result(
        res,
        rows.map(row => ({
          ...deps.cleanRow(row),
          pdf: `/documents/${row.id}/pdf`,
        }))
      );
    })
  );

  router.get(
    "/documents/export",
    deps.requireAuth,
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      if (identity.role !== "owner" && identity.role !== "accountant")
        return deps.fail(
          res,
          403,
          "FORBIDDEN",
          "Only the owner or accountant can export accounting documents"
        );
      await requireAccountingStepUp(
        deps,
        req,
        identity.venueId!,
        ACCOUNTING_STEP_UP_ACTIONS.export
      );
      const requested =
        req.query.type === undefined
          ? undefined
          : String(req.query.type).trim();
      if (
        requested !== undefined &&
        !DOCUMENT_TYPES.has(requested as DocumentType)
      )
        return deps.fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Unsupported accounting document type"
        );
      const from =
        req.query.from === undefined
          ? undefined
          : String(req.query.from).trim();
      const to =
        req.query.to === undefined ? undefined : String(req.query.to).trim();
      const clauses = ["venue_id=?"];
      const params: unknown[] = [identity.venueId];
      if (requested) {
        clauses.push("type=?");
        params.push(requested);
      }
      if (from) {
        clauses.push("created_at>=?");
        params.push(from);
      }
      if (to) {
        clauses.push("created_at<?");
        params.push(to);
      }
      const rows = await deps.query(
        `SELECT id,type,number,financial_year,booking_id,payment_id,total_paise,created_at FROM mantapa_documents WHERE ${clauses.join(" AND ")} ORDER BY created_at,id`,
        params
      );
      const header = [
        "id",
        "type",
        "number",
        "financial_year",
        "booking_id",
        "payment_id",
        "total_paise",
        "created_at",
      ];
      const csv = [
        header,
        ...rows.map(row => header.map(key => csvCell(row[key]))),
      ]
        .map(line => line.join(","))
        .join("\n");
      res
        .set({
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            "attachment; filename=mantapa-accounting-documents.csv",
          "Cache-Control": "private, no-store",
        })
        .send(`${csv}\n`);
    })
  );

  router.post(
    "/documents/issue",
    deps.requireAuth,
    deps.role("owner", "accountant"),
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      let input: IssueInput;
      try {
        input = issueInput(req.body, req.header("Idempotency-Key"));
      } catch (error) {
        const failure = errorStatus(error);
        return deps.fail(res, failure.status, failure.code, failure.message);
      }
      try {
        if (!canIssueAccountingDocument(identity.role, input.type))
          return deps.fail(
            res,
            403,
            "FORBIDDEN",
            "Only the owner or accountant can issue this document type"
          );
        await requireAccountingStepUp(
          deps,
          req,
          identity.venueId!,
          ACCOUNTING_STEP_UP_ACTIONS.issue
        );
        const bundle = await issueDocument(
          deps,
          identity.venueId!,
          identity.userId,
          input
        );
        return deps.result(
          res,
          {
            document: deps.cleanRow(bundle.document),
            lines: bundle.lines.map(deps.cleanRow),
            pdf: `/documents/${bundle.document.id}/pdf`,
          },
          bundle.created ? 201 : 200
        );
      } catch (error) {
        const failure = errorStatus(error);
        return deps.fail(res, failure.status, failure.code, failure.message);
      }
    })
  );

  router.post(
    "/documents/:id/cancel-reissue",
    deps.requireAuth,
    deps.role("owner", "accountant"),
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const documentId = Number(req.params.id);
      const body = asObject(req.body);
      const key = String(
        req.header("Idempotency-Key") ?? body.idempotencyKey ?? ""
      ).trim();
      const reason = String(body.reason ?? "Malformed fictional document")
        .trim()
        .slice(0, 500);
      if (!Number.isSafeInteger(documentId) || documentId <= 0)
        return deps.fail(res, 400, "VALIDATION_ERROR", "Document id is invalid");
      if (!key)
        return deps.fail(
          res,
          400,
          "IDEMPOTENCY_REQUIRED",
          "An Idempotency-Key header is required"
        );
      try {
        await requireAccountingStepUp(
          deps,
          req,
          identity.venueId!,
          ACCOUNTING_STEP_UP_ACTIONS.cancel
        );
        const existing = await idempotentJson(
          deps,
          identity.venueId!,
          key,
          "document_cancel_reissue"
        );
        if (existing) return deps.result(res, existing);
        const oldDocument = (
          await deps.query(
            "SELECT * FROM mantapa_documents WHERE id=? AND venue_id=? LIMIT 1",
            [documentId, identity.venueId]
          )
        )[0];
        if (!oldDocument)
          return deps.fail(res, 404, "NOT_FOUND", "Document not found");
        const venue =
          identity.venue ??
          (
            await deps.query("SELECT * FROM mantapa_venues WHERE id=? LIMIT 1", [
              identity.venueId,
            ])
          )[0] ??
          {};
        if (!isFictionalDemoVenue(venue))
          return deps.fail(
            res,
            403,
            "FICTIONAL_DOCUMENTS_ONLY",
            "This narrow repair workflow is limited to fictional demo documents"
          );
        if (
          oldDocument.type !== "receipt_voucher" ||
          !isMalformedIssuedDocument(oldDocument)
        )
          return deps.fail(
            res,
            409,
            "DOCUMENT_NOT_ELIGIBLE",
            "Only malformed fictional receipt vouchers can use this workflow"
          );
        const canceled = (
          await deps.query(
            "SELECT id FROM mantapa_accounting_audit WHERE venue_id=? AND entity_type='document' AND entity_id=? AND action IN ('document_cancelled','document_cancelled_reissued') LIMIT 1",
            [identity.venueId, documentId]
          )
        )[0];
        if (canceled)
          return deps.fail(
            res,
            409,
            "DOCUMENT_ALREADY_CANCELLED",
            "This document has already been cancelled"
          );
        const paymentId = positiveId(oldDocument.payment_id, "paymentId");
        if (!paymentId)
          return deps.fail(
            res,
            409,
            "REISSUE_SOURCE_REQUIRED",
            "The malformed receipt has no payment source"
          );
        const payment = (
          await deps.query(
            "SELECT id,status,amount_paise FROM mantapa_payments WHERE id=? AND venue_id=? LIMIT 1",
            [paymentId, identity.venueId]
          )
        )[0];
        if (
          !payment ||
          String(payment.status) !== "verified" ||
          Number(payment.amount_paise ?? 0) <= 0
        )
          return deps.fail(
            res,
            409,
            "REISSUE_SOURCE_NOT_VERIFIED",
            "Only a positive verified payment can be used to reissue a receipt"
          );
        const replacement = await issueDocument(
          deps,
          identity.venueId!,
          identity.userId,
          {
            type: "receipt_voucher",
            paymentId,
            bookingId: positiveId(oldDocument.booking_id, "bookingId"),
            reference: `reissue-of-${String(oldDocument.number ?? documentId)}`,
            idempotencyKey: `${key}:replacement`,
          }
        );
        const response = {
          canceledDocument: {
            id: documentId,
            number: oldDocument.number,
            financialYear: oldDocument.financial_year,
          },
          replacementDocument: deps.cleanRow(replacement.document),
          pdf: `/documents/${replacement.document.id}/pdf`,
        };
        await deps.tx(async connection => {
          await connection.query(
            "INSERT INTO mantapa_accounting_audit(venue_id,user_id,action,entity_type,entity_id,metadata) VALUES(?,?,?,?,?,?)",
            [
              identity.venueId,
              identity.userId,
              "document_cancelled_reissued",
              "document",
              documentId,
              json({
                reason,
                originalNumber: oldDocument.number,
                originalFinancialYear: oldDocument.financial_year,
                replacementDocumentId: replacement.document.id,
                replacementNumber: replacement.document.number,
                replacementFinancialYear: replacement.document.financial_year,
              }),
            ]
          );
          await connection.query(
            "INSERT INTO mantapa_accounting_idempotency(venue_id,idempotency_key,operation,response_json) VALUES(?,?,?,?)",
            [identity.venueId, key, "document_cancel_reissue", json(response)]
          );
        });
        return deps.result(res, response, 201);
      } catch (error) {
        const failure = errorStatus(error);
        return deps.fail(res, failure.status, failure.code, failure.message);
      }
    })
  );

  router.get(
    "/documents/:id",
    deps.requireAuth,
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id <= 0)
        return deps.fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Document id is invalid"
        );
      const bundle = await loadDocument(deps, identity.venueId!, id);
      if (!bundle)
        return deps.fail(res, 404, "NOT_FOUND", "Document not found");
      if (!canReadAccountingDocument(identity.role, bundle.document.type))
        return deps.fail(
          res,
          403,
          "FORBIDDEN",
          "Your role cannot view this document type"
        );
      return deps.result(res, {
        document: deps.cleanRow(bundle.document),
        lines: bundle.lines.map(deps.cleanRow),
        pdf: `/documents/${id}/pdf`,
      });
    })
  );

  router.get(
    "/documents/:id/pdf",
    deps.requireAuth,
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const rawId = String(req.params.id).replace(/^payment-/, "");
      const id = Number(rawId);
      if (!Number.isSafeInteger(id) || id <= 0)
        return deps.fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Document id is invalid"
        );
      const bundle = await loadDocument(deps, identity.venueId!, id);
      if (!bundle)
        return deps.fail(res, 404, "NOT_FOUND", "Document not found");
      if (!canReadAccountingDocument(identity.role, bundle.document.type))
        return deps.fail(
          res,
          403,
          "FORBIDDEN",
          "Your role cannot view this document type"
        );
      try {
        await streamPrivatePdf(res, String(bundle.document.pdf_key ?? ""));
      } catch (error) {
        const failure = errorStatus(error);
        return deps.fail(res, failure.status, failure.code, failure.message);
      }
    })
  );

  router.get(
    "/quotes/:id/pdf",
    deps.requireAuth,
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const quoteId = Number(req.params.id);
      if (!Number.isSafeInteger(quoteId) || quoteId <= 0)
        return deps.fail(res, 400, "VALIDATION_ERROR", "Quote id is invalid");
      const quote = (
        await deps.query(
          "SELECT q.*,e.name customer_name,v.name venue_name FROM mantapa_quotes q JOIN mantapa_enquiries e ON e.id=q.enquiry_id JOIN mantapa_venues v ON v.id=q.venue_id WHERE q.id=? AND q.venue_id=? LIMIT 1",
          [quoteId, identity.venueId]
        )
      )[0];
      if (!quote) return deps.fail(res, 404, "NOT_FOUND", "Quote not found");
      const venue =
        identity.venue ??
        (
          await deps.query("SELECT * FROM mantapa_venues WHERE id=?", [
            identity.venueId,
          ])
        )[0] ??
        {};
      const pdf = await renderQuotePdf(venue, quote);
      res
        .set({
          "Content-Type": "application/pdf",
          "Content-Disposition": "inline",
          "Cache-Control": "private, no-store",
        })
        .send(pdf);
    })
  );

  router.get(
    "/portal/:token/quote/pdf",
    route(async (req, res) => {
      const tokenHash = crypto
        .createHash("sha256")
        .update(String(req.params.token))
        .digest("hex");
      const quote = (
        await deps.query(
          "SELECT q.*,e.name customer_name,v.name venue_name FROM mantapa_quotes q JOIN mantapa_enquiries e ON e.id=q.enquiry_id JOIN mantapa_venues v ON v.id=q.venue_id WHERE q.portal_token_hash=? LIMIT 1",
          [tokenHash]
        )
      )[0];
      if (!quote)
        return deps.fail(
          res,
          404,
          "NOT_FOUND",
          "Quote not found for this family portal"
        );
      const venue =
        (
          await deps.query("SELECT * FROM mantapa_venues WHERE id=? LIMIT 1", [
            quote.venue_id,
          ])
        )[0] ?? {};
      const pdf = await renderQuotePdf(venue, quote);
      res
        .set({
          "Content-Type": "application/pdf",
          "Content-Disposition": "inline",
          "Cache-Control": "private, no-store",
        })
        .send(pdf);
    })
  );

  router.get(
    "/portal/:token/documents/:id/pdf",
    route(async (req, res) => {
      const token = String(req.params.token);
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id <= 0)
        return deps.fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Document id is invalid"
        );
      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
      const allowed = await deps.query(
        "SELECT d.pdf_key FROM mantapa_documents d LEFT JOIN mantapa_bookings b ON b.id=d.booking_id AND b.venue_id=d.venue_id LEFT JOIN mantapa_quotes booking_quote ON booking_quote.id=b.quote_id AND booking_quote.venue_id=d.venue_id LEFT JOIN mantapa_payments p ON p.id=d.payment_id AND p.venue_id=d.venue_id LEFT JOIN mantapa_quotes payment_quote ON payment_quote.id=p.quote_id AND payment_quote.venue_id=d.venue_id WHERE d.id=? AND (booking_quote.portal_token_hash=? OR payment_quote.portal_token_hash=?) LIMIT 1",
        [id, tokenHash, tokenHash]
      );
      if (!allowed[0])
        return deps.fail(
          res,
          404,
          "NOT_FOUND",
          "Document not found for this family portal"
        );
      try {
        await streamPrivatePdf(res, String(allowed[0].pdf_key ?? ""));
      } catch (error) {
        const failure = errorStatus(error);
        return deps.fail(res, failure.status, failure.code, failure.message);
      }
    })
  );

  router.post(
    "/payments/:id/reverse",
    deps.requireAuth,
    deps.role("owner", "accountant"),
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const paymentId = Number(req.params.id);
      const body = asObject(req.body);
      const key = String(
        req.header("Idempotency-Key") ?? body.idempotencyKey ?? ""
      ).trim();
      const reason = String(body.reason ?? "Payment reversed")
        .trim()
        .slice(0, 500);
      if (!key)
        return deps.fail(
          res,
          400,
          "IDEMPOTENCY_REQUIRED",
          "An Idempotency-Key header is required"
        );
      try {
        await requireAccountingStepUp(
          deps,
          req,
          identity.venueId!,
          ACCOUNTING_STEP_UP_ACTIONS.reverse
        );
        const existing = await idempotentJson(
          deps,
          identity.venueId!,
          key,
          "payment_reverse"
        );
        if (existing) return deps.result(res, existing);
        const reversal = await deps.tx(async connection => {
          const claim = await connectionQuery(
            connection,
            "INSERT IGNORE INTO mantapa_accounting_idempotency(venue_id,idempotency_key,operation,response_json) VALUES(?,?,?,?)",
            [
              identity.venueId,
              key,
              "payment_reverse",
              json({ state: "pending" }),
            ]
          );
          const claimedRow = await connectionQuery(
            connection,
            "SELECT response_json FROM mantapa_accounting_idempotency WHERE venue_id=? AND idempotency_key=? AND operation=? LIMIT 1 FOR UPDATE",
            [identity.venueId, key, "payment_reverse"]
          );
          const claimedResponse = claimedRow.rows[0]
            ? asObject(parseJson(claimedRow.rows[0].response_json))
            : {};
          if (claim.result.affectedRows === 0) {
            if (claimedResponse.state === "pending")
              throw Object.assign(
                new Error(
                  "A reversal with this idempotency key is already in progress"
                ),
                { status: 409, code: "IDEMPOTENCY_IN_PROGRESS" }
              );
            return { existing: claimedResponse };
          }
          const locked = await connectionQuery(
            connection,
            "SELECT * FROM mantapa_payments WHERE id=? AND venue_id=? FOR UPDATE",
            [paymentId, identity.venueId]
          );
          const payment = locked.rows[0];
          if (!payment || String(payment.status) !== "verified")
            throw Object.assign(
              new Error("Only a verified payment can be reversed"),
              { status: 409, code: "PAYMENT_NOT_VERIFIED" }
            );
          const originalAmount = Math.abs(Number(payment.amount_paise ?? 0));
          if (
            !Number.isSafeInteger(originalAmount) ||
            originalAmount <= 0 ||
            Number(payment.amount_paise ?? 0) <= 0
          )
            throw Object.assign(
              new Error("Only a positive verified payment can be reversed"),
              { status: 409, code: "PAYMENT_NOT_REVERSIBLE" }
            );
          const already = await connectionQuery(
            connection,
            "SELECT id FROM mantapa_payment_reversals WHERE original_payment_id=? LIMIT 1",
            [paymentId]
          );
          if (already.rows[0])
            throw Object.assign(
              new Error("This payment has already been reversed"),
              { status: 409, code: "ALREADY_REVERSED" }
            );
          const mode =
            String(body.mode ?? payment.mode ?? "refund")
              .trim()
              .slice(0, 32) || "refund";
          const reference = String(body.reference ?? `REV-${paymentId}`)
            .trim()
            .slice(0, 120);
          const inserted = await connectionQuery(
            connection,
            "INSERT INTO mantapa_payments(venue_id,booking_id,quote_id,amount_paise,mode,reference,status,received_on,recorded_by,verified_by) VALUES(?,?,?,?,?,?,'verified',CURDATE(),?,?)",
            [
              identity.venueId,
              payment.booking_id ?? null,
              payment.quote_id ?? null,
              -originalAmount,
              mode,
              reference,
              identity.userId,
              identity.userId,
            ]
          );
          const reversalId = numberId(inserted.result.insertId);
          await connection.query(
            "INSERT INTO mantapa_payment_reversals(venue_id,original_payment_id,reversal_payment_id,reason,created_by) VALUES(?,?,?,?,?)",
            [identity.venueId, paymentId, reversalId, reason, identity.userId]
          );
          await connection.query(
            "INSERT INTO mantapa_accounting_audit(venue_id,user_id,action,entity_type,entity_id,metadata) VALUES(?,?,?,?,?,?)",
            [
              identity.venueId,
              identity.userId,
              "payment_reversed",
              "payment",
              paymentId,
              json({ reversalPaymentId: reversalId, reason }),
            ]
          );
          return {
            reversal: {
              paymentId,
              reversalPaymentId: reversalId,
              bookingId: payment.booking_id
                ? numberId(payment.booking_id)
                : undefined,
              quoteId: payment.quote_id
                ? numberId(payment.quote_id)
                : undefined,
              amountPaise: -originalAmount,
              mode,
              reference,
              reason,
            },
          };
        });
        if (reversal.existing) return deps.result(res, reversal.existing);
        const reversalResult = reversal.reversal!;
        const refund = await issueDocument(
          deps,
          identity.venueId!,
          identity.userId,
          {
            type: "refund_voucher",
            paymentId: reversalResult.reversalPaymentId,
            bookingId: reversalResult.bookingId,
            quoteId: reversalResult.quoteId,
            reference: reversalResult.reference,
            idempotencyKey: `${key}:refund`,
          }
        );
        const response = {
          reversal: reversalResult,
          refundVoucher: deps.cleanRow(refund.document),
          pdf: `/documents/${refund.document.id}/pdf`,
        };
        await deps.execute(
          "UPDATE mantapa_accounting_idempotency SET response_json=? WHERE venue_id=? AND idempotency_key=? AND operation=?",
          [json(response), identity.venueId, key, "payment_reverse"]
        );
        return deps.result(res, response, 201);
      } catch (error) {
        const failure = errorStatus(error);
        return deps.fail(res, failure.status, failure.code, failure.message);
      }
    })
  );

  const vendorRows = async (venueId: number, vendorId: number) => {
    const vendor = (
      await deps.query(
        "SELECT * FROM mantapa_vendors WHERE id=? AND venue_id=? LIMIT 1",
        [vendorId, venueId]
      )
    )[0];
    if (!vendor) return null;
    const rows = await deps.query(
      "SELECT l.*,b.event_date,b.customer_name FROM mantapa_vendor_ledger l LEFT JOIN mantapa_bookings b ON b.id=l.booking_id WHERE l.vendor_id=? AND l.venue_id=? ORDER BY l.created_at DESC,l.id DESC",
      [vendorId, venueId]
    );
    return { vendor, rows };
  };
  router.get(
    "/vendors/:id/ledger",
    deps.requireAuth,
    deps.role("owner", "accountant"),
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const value = await vendorRows(identity.venueId!, Number(req.params.id));
      if (!value) return deps.fail(res, 404, "NOT_FOUND", "Vendor not found");
      return deps.result(res, {
        vendor: deps.cleanRow(value.vendor),
        ledger: value.rows.map(deps.cleanRow),
        note: "No payment collected by Mantapa.",
      });
    })
  );
  router.post(
    "/vendors/:id/ledger",
    deps.requireAuth,
    deps.role("owner", "accountant"),
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const vendorId = Number(req.params.id);
      const body = asObject(req.body);
      const amount = finiteInteger(
        body.amountPaise ?? body.amount ?? 0,
        "amountPaise"
      );
      if (!amount)
        return deps.fail(
          res,
          400,
          "VALIDATION_ERROR",
          "amountPaise is required"
        );
      const vendor = (
        await deps.query(
          "SELECT id FROM mantapa_vendors WHERE id=? AND venue_id=? LIMIT 1",
          [vendorId, identity.venueId]
        )
      )[0];
      if (!vendor) return deps.fail(res, 404, "NOT_FOUND", "Vendor not found");
      const bookingId = positiveId(body.bookingId, "bookingId");
      if (
        bookingId &&
        !(
          await deps.query(
            "SELECT id FROM mantapa_bookings WHERE id=? AND venue_id=? LIMIT 1",
            [bookingId, identity.venueId]
          )
        )[0]
      )
        return deps.fail(res, 404, "NOT_FOUND", "Booking not found");
      const entry = await deps.execute(
        "INSERT INTO mantapa_vendor_ledger(venue_id,vendor_id,booking_id,entry_type,amount_paise,reference,note,created_by) VALUES(?,?,?,?,?,?,?,?)",
        [
          identity.venueId,
          vendorId,
          bookingId ?? null,
          String(body.entryType ?? "share").slice(0, 32),
          amount,
          body.reference ? String(body.reference).slice(0, 180) : null,
          body.note ? String(body.note).slice(0, 500) : null,
          identity.userId,
        ]
      );
      return deps.result(
        res,
        deps.cleanRow(
          (
            await deps.query("SELECT * FROM mantapa_vendor_ledger WHERE id=?", [
              entry.insertId,
            ])
          )[0]
        ),
        201
      );
    })
  );

  router.get(
    "/vendors/:id/statement",
    deps.requireAuth,
    deps.role("owner", "accountant"),
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const value = await vendorRows(identity.venueId!, Number(req.params.id));
      if (!value) return deps.fail(res, 404, "NOT_FOUND", "Vendor not found");
      const pdf = await renderVendorStatementPdf(
        identity.venue ??
          (
            await deps.query("SELECT * FROM mantapa_venues WHERE id=?", [
              identity.venueId,
            ])
          )[0] ??
          {},
        value.vendor,
        value.rows
      );
      res
        .set({
          "Content-Type": "application/pdf",
          "Content-Disposition": "inline",
          "Cache-Control": "private, no-store",
        })
        .send(pdf);
    })
  );
  router.get(
    "/vendor/statement",
    deps.requireAuth,
    deps.role("vendor"),
    route(async (req, res) => {
      const identity = deps.getAuth(req);
      const vendor = (
        await deps.query(
          "SELECT * FROM mantapa_vendors WHERE user_id=? AND venue_id=? LIMIT 1",
          [identity.userId, identity.venueId]
        )
      )[0];
      if (!vendor)
        return deps.fail(
          res,
          404,
          "NOT_FOUND",
          "Vendor identity is not mapped to a venue vendor"
        );
      const rows = await deps.query(
        "SELECT * FROM mantapa_vendor_ledger WHERE vendor_id=? AND venue_id=? ORDER BY created_at DESC,id DESC",
        [vendor.id, identity.venueId]
      );
      const venue =
        identity.venue ??
        (
          await deps.query("SELECT * FROM mantapa_venues WHERE id=?", [
            identity.venueId,
          ])
        )[0] ??
        {};
      const pdf = await renderVendorStatementPdf(venue, vendor, rows);
      res
        .set({
          "Content-Type": "application/pdf",
          "Content-Disposition": "inline",
          "Cache-Control": "private, no-store",
        })
        .send(pdf);
    })
  );

  router.post(
    "/accounting/bookings/:id/settle",
    deps.requireAuth,
    deps.role("owner", "accountant"),
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const bookingId = Number(req.params.id);
      const body = asObject(req.body);
      const key = String(
        req.header("Idempotency-Key") ?? body.idempotencyKey ?? ""
      ).trim();
      if (!key)
        return deps.fail(
          res,
          400,
          "IDEMPOTENCY_REQUIRED",
          "An Idempotency-Key header is required"
        );
      try {
        const existing = await idempotentJson(
          deps,
          identity.venueId!,
          key,
          "booking_settle"
        );
        if (existing) return deps.result(res, existing);
        const settlement = await deps.tx(async connection => {
          const found = (
            await connectionQuery(
              connection,
              "SELECT * FROM mantapa_bookings WHERE id=? AND venue_id=? FOR UPDATE",
              [bookingId, identity.venueId]
            )
          ).rows[0];
          if (!found || String(found.status) !== "confirmed")
            throw Object.assign(new Error("Confirmed booking not found"), {
              status: 404,
              code: "NOT_FOUND",
            });
          const collectedRow = (
            await connectionQuery(
              connection,
              "SELECT COALESCE(SUM(amount_paise),0) collected_paise FROM mantapa_payments WHERE venue_id=? AND status='verified' AND (booking_id=? OR (booking_id IS NULL AND quote_id=?))",
              [identity.venueId, bookingId, found.quote_id]
            )
          ).rows[0];
          const collected = Math.max(
            0,
            Number(collectedRow?.collected_paise ?? 0)
          );
          const deposit = Math.max(
            0,
            finiteInteger(body.depositPaise ?? 0, "depositPaise")
          );
          const deductions = Math.max(
            0,
            finiteInteger(body.deductionsPaise ?? 0, "deductionsPaise")
          );
          const refund = Math.max(
            0,
            finiteInteger(
              body.refundPaise ?? Math.max(0, deposit - deductions),
              "refundPaise"
            )
          );
          if (collected <= 0 || deposit <= 0 || deposit > collected)
            throw Object.assign(
              new Error(
                "Settlement deposit must be backed by verified payments for this booking"
              ),
              { status: 409, code: "SETTLEMENT_SOURCE_REQUIRED" }
            );
          if (deductions > deposit)
            throw Object.assign(
              new Error(
                "Settlement deductions cannot exceed the verified deposit"
              ),
              { status: 400, code: "SETTLEMENT_LIMIT_EXCEEDED" }
            );
          if (refund > deposit - deductions)
            throw Object.assign(
              new Error(
                "Settlement refund cannot exceed the remaining verified deposit"
              ),
              { status: 400, code: "SETTLEMENT_LIMIT_EXCEEDED" }
            );
          const inserted = await connectionQuery(
            connection,
            "INSERT INTO mantapa_booking_settlements(venue_id,booking_id,deposit_paise,deductions_paise,refund_paise,family_acknowledged,data,created_by) VALUES(?,?,?,?,?,?,?,?)",
            [
              identity.venueId,
              bookingId,
              deposit,
              deductions,
              refund,
              body.familyAcknowledged === true ? 1 : 0,
              json({ lines: body.lines ?? [], note: body.note ?? null }),
              identity.userId,
            ]
          );
          await connection.query(
            "UPDATE mantapa_bookings SET status='completed' WHERE id=? AND venue_id=? AND status='confirmed'",
            [bookingId, identity.venueId]
          );
          await connection.query(
            "INSERT INTO mantapa_accounting_audit(venue_id,user_id,action,entity_type,entity_id,metadata) VALUES(?,?,?,?,?,?)",
            [
              identity.venueId,
              identity.userId,
              "booking_settled",
              "booking",
              bookingId,
              json({ settlementId: inserted.result.insertId, refund }),
            ]
          );
          return {
            settlementId: numberId(inserted.result.insertId),
            bookingId,
            depositPaise: deposit,
            deductionsPaise: deductions,
            refundPaise: refund,
          };
        });
        let invoice: DocumentBundle | undefined;
        try {
          invoice = await issueDocument(
            deps,
            identity.venueId!,
            identity.userId,
            {
              type: "tax_invoice",
              bookingId,
              lines: body.lines,
              idempotencyKey: `${key}:invoice`,
            }
          );
        } catch (error) {
          if (errorStatus(error).code !== "GST_CONFIGURATION_REQUIRED")
            throw error;
        }
        const response = {
          settlement,
          invoice: invoice ? deps.cleanRow(invoice.document) : null,
          pdf: invoice ? `/documents/${invoice.document.id}/pdf` : null,
        };
        await deps.execute(
          "INSERT INTO mantapa_accounting_idempotency(venue_id,idempotency_key,operation,response_json) VALUES(?,?,?,?)",
          [identity.venueId, key, "booking_settle", json(response)]
        );
        return deps.result(res, response, 201);
      } catch (error) {
        const failure = errorStatus(error);
        return deps.fail(res, failure.status, failure.code, failure.message);
      }
    })
  );

  router.post(
    "/accounting/bookings/:id/cancel",
    deps.requireAuth,
    deps.role("owner"),
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const bookingId = Number(req.params.id);
      const body = asObject(req.body);
      const key = String(
        req.header("Idempotency-Key") ?? body.idempotencyKey ?? ""
      ).trim();
      if (!key)
        return deps.fail(
          res,
          400,
          "IDEMPOTENCY_REQUIRED",
          "An Idempotency-Key header is required"
        );
      try {
        await requireAccountingStepUp(
          deps,
          req,
          identity.venueId!,
          ACCOUNTING_STEP_UP_ACTIONS.cancel
        );
        const existing = await idempotentJson(
          deps,
          identity.venueId!,
          key,
          "booking_cancel"
        );
        if (existing) return deps.result(res, existing);
        const cancellation = await deps.tx(async connection => {
          const found = (
            await connectionQuery(
              connection,
              "SELECT id,status FROM mantapa_bookings WHERE id=? AND venue_id=? FOR UPDATE",
              [bookingId, identity.venueId]
            )
          ).rows[0];
          if (!found || String(found.status) !== "confirmed")
            throw Object.assign(new Error("Confirmed booking not found"), {
              status: 404,
              code: "NOT_FOUND",
            });
          const refund = Math.max(
            0,
            finiteInteger(body.refundPaise ?? 0, "refundPaise")
          );
          const collectedRow = (
            await connectionQuery(
              connection,
              "SELECT COALESCE(SUM(amount_paise),0) collected_paise FROM mantapa_payments WHERE venue_id=? AND status='verified' AND (booking_id=? OR (booking_id IS NULL AND quote_id=(SELECT quote_id FROM mantapa_bookings WHERE id=? AND venue_id=?)))",
              [identity.venueId, bookingId, bookingId, identity.venueId]
            )
          ).rows[0];
          const collected = Math.max(
            0,
            Number(collectedRow?.collected_paise ?? 0)
          );
          if (refund > collected)
            throw Object.assign(
              new Error(
                "Cancellation refund cannot exceed verified payments for this booking"
              ),
              { status: 400, code: "REFUND_LIMIT_EXCEEDED" }
            );
          const inserted = await connectionQuery(
            connection,
            "INSERT INTO mantapa_booking_cancellations(venue_id,booking_id,reason,refund_paise,approved_by) VALUES(?,?,?,?,?)",
            [
              identity.venueId,
              bookingId,
              String(body.reason ?? "Booking cancelled").slice(0, 500),
              refund,
              identity.userId,
            ]
          );
          await connection.query(
            "UPDATE mantapa_bookings SET status='cancelled' WHERE id=? AND venue_id=? AND status='confirmed'",
            [bookingId, identity.venueId]
          );
          await connection.query(
            "UPDATE mantapa_occupancies SET status='released',active_key=NULL WHERE holder_id=? AND kind='booking' AND venue_id=?",
            [bookingId, identity.venueId]
          );
          await connection.query(
            "INSERT INTO mantapa_accounting_audit(venue_id,user_id,action,entity_type,entity_id,metadata) VALUES(?,?,?,?,?,?)",
            [
              identity.venueId,
              identity.userId,
              "booking_cancelled",
              "booking",
              bookingId,
              json({ cancellationId: inserted.result.insertId, refund }),
            ]
          );
          return {
            cancellationId: numberId(inserted.result.insertId),
            bookingId,
            refundPaise: refund,
          };
        });
        const response = {
          cancellation,
          message:
            "Booking cancelled. Record a refund voucher against the verified payment after the outside refund is made.",
        };
        await deps.execute(
          "INSERT INTO mantapa_accounting_idempotency(venue_id,idempotency_key,operation,response_json) VALUES(?,?,?,?)",
          [identity.venueId, key, "booking_cancel", json(response)]
        );
        return deps.result(res, response, 201);
      } catch (error) {
        const failure = errorStatus(error);
        return deps.fail(res, failure.status, failure.code, failure.message);
      }
    })
  );

  router.post(
    "/accounting/bookings/:id/events",
    deps.requireAuth,
    deps.role("owner", "accountant", "manager", "front desk"),
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const bookingId = Number(req.params.id);
      const body = asObject(req.body);
      const kind = String(body.kind ?? "event_note")
        .trim()
        .slice(0, 40);
      if (
        !(
          await deps.query(
            "SELECT id FROM mantapa_bookings WHERE id=? AND venue_id=? LIMIT 1",
            [bookingId, identity.venueId]
          )
        )[0]
      )
        return deps.fail(res, 404, "NOT_FOUND", "Booking not found");
      const created = await deps.execute(
        "INSERT INTO mantapa_event_records(venue_id,booking_id,kind,data,created_by) VALUES(?,?,?,?,?)",
        [
          identity.venueId,
          bookingId,
          kind,
          json(body.data ?? body),
          identity.userId,
        ]
      );
      return deps.result(
        res,
        deps.cleanRow(
          (
            await deps.query("SELECT * FROM mantapa_event_records WHERE id=?", [
              created.insertId,
            ])
          )[0]
        ),
        201
      );
    })
  );
  router.get(
    "/accounting/bookings/:id/events",
    deps.requireAuth,
    route(async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity) return;
      const bookingId = Number(req.params.id);
      if (
        !(
          await deps.query(
            "SELECT id FROM mantapa_bookings WHERE id=? AND venue_id=? LIMIT 1",
            [bookingId, identity.venueId]
          )
        )[0]
      )
        return deps.fail(res, 404, "NOT_FOUND", "Booking not found");
      return deps.result(
        res,
        (
          await deps.query(
            "SELECT * FROM mantapa_event_records WHERE booking_id=? AND venue_id=? ORDER BY created_at DESC,id DESC",
            [bookingId, identity.venueId]
          )
        ).map(deps.cleanRow)
      );
    })
  );

  return router;
}
