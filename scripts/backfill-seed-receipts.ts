/*!
 * Mantapa accounting seed reconciliation · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Additive only. This script never resets seed data, changes payment/booking/quote
 * rows, or fabricates tax settings. It delegates receipt creation to the same
 * issueReceiptVoucher service used by payment verification.
 */

import {
  createPool,
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from "mysql2/promise";
import {
  issueReceiptVoucher,
  type AccountingDeps,
  type AccountingResult,
  type AccountingRow,
} from "../server/mantapa/accounting";
import { performance } from "node:perf_hooks";
import fs from "node:fs/promises";
import path from "node:path";

const ALLOWED_SEED_SLUGS = [
  "kaveri-convention-centre-demo",
  "gokula-kalyana-mantapa-demo",
] as const;
const MAX_PAYMENTS = 231;
const CONCURRENCY = 2;
const DEFAULT_REPORT = path.join(
  process.cwd(),
  "docs",
  "accounting-reconciliation-report.json"
);

type SeedPayment = AccountingRow & {
  payment_id: number;
  venue_id: number;
  venue_slug: string;
  state_code: string;
  settings: unknown;
  line_items: unknown;
  quote_id: number | null;
};
type ReportRow = {
  paymentId: number;
  venueSlug: string;
  outcome: "issued" | "already_present" | "blocked" | "failed";
  code?: string;
  latencyMs?: number;
};
type ReconciliationReport = {
  generatedAt: string;
  dryRun: boolean;
  allowedVenueSlugs: readonly string[];
  cap: number;
  concurrency: number;
  selected: number;
  blockers: string[];
  counts: {
    issued: number;
    alreadyPresent: number;
    blocked: number;
    failed: number;
    unresolved: number;
  };
  latencyMs: { total: number; average: number; max: number };
  rows: ReportRow[];
};

const parseJson = (value: unknown): unknown => {
  if (typeof value !== "string") return value ?? {};
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
};
const asObject = (value: unknown): Record<string, unknown> => {
  const parsed = parseJson(value);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
};
const asRows = (value: unknown): AccountingRow[] =>
  Array.isArray(value) ? (value as AccountingRow[]) : [];
const numberId = (value: unknown): number => Number(value ?? 0);
const json = (value: unknown): string => JSON.stringify(value ?? {});
const errorCode = (error: unknown): string =>
  String((error as { code?: unknown })?.code ?? "BACKFILL_FAILED");

function parseArgs(argv: string[]): {
  dryRun: boolean;
  reportPath: string;
  limit: number;
} {
  const dryRun = argv.includes("--dry-run");
  const reportArg = argv.find(value => value.startsWith("--report="));
  const limitArg = argv.find(value => value.startsWith("--limit="));
  const requestedLimit = limitArg
    ? Number(limitArg.slice("--limit=".length))
    : MAX_PAYMENTS;
  const limit =
    Number.isSafeInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(MAX_PAYMENTS, requestedLimit)
      : MAX_PAYMENTS;
  return {
    dryRun,
    reportPath: reportArg
      ? path.resolve(reportArg.slice("--report=".length))
      : DEFAULT_REPORT,
    limit,
  };
}

function validateSeedBasis(row: SeedPayment): string | null {
  if (
    !ALLOWED_SEED_SLUGS.includes(
      row.venue_slug as (typeof ALLOWED_SEED_SLUGS)[number]
    )
  )
    return "VENUE_NOT_ALLOWLISTED";
  if (!asObject(row.settings).demo) return "VENUE_NOT_MARKED_FICTIONAL_DEMO";
  if (!String(row.state_code ?? "").trim()) return "MISSING_VENUE_STATE";
  const amount = Number(row.amount_paise ?? 0);
  if (!Number.isSafeInteger(amount) || amount <= 0)
    return "PAYMENT_AMOUNT_NOT_POSITIVE_INTEGER";
  const lines = parseJson(row.line_items);
  if (!Array.isArray(lines) || lines.length === 0) return "MISSING_QUOTE_LINES";
  const settings = asObject(row.settings);
  const lineRates = lines
    .map(line => asObject(line).gstRate ?? asObject(line).taxRate)
    .filter(value => value !== undefined && value !== null && value !== "");
  const configuredRate = settings.gstRate;
  const hasConfiguredRate =
    lineRates.length === lines.length ||
    (typeof configuredRate === "number" &&
      Number.isFinite(configuredRate) &&
      configuredRate >= 0 &&
      configuredRate <= 100);
  if (settings.taxOnAdvances === true && !hasConfiguredRate)
    return "MISSING_CONFIGURED_ADVANCE_TAX_BASIS";
  if (
    settings.taxOnAdvances !== true &&
    settings.taxOnAdvances !== false &&
    !hasConfiguredRate
  )
    return "MISSING_CONFIGURED_TAX_BASIS";
  return null;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const started = performance.now();
  const reportRows: ReportRow[] = [];
  const blockers: string[] = [];
  let pool: Pool | undefined;
  const writeReport = async () => {
    const durations = reportRows
      .map(row => row.latencyMs ?? 0)
      .filter(value => value > 0);
    const counts = {
      issued: reportRows.filter(row => row.outcome === "issued").length,
      alreadyPresent: reportRows.filter(
        row => row.outcome === "already_present"
      ).length,
      blocked: reportRows.filter(row => row.outcome === "blocked").length,
      failed: reportRows.filter(row => row.outcome === "failed").length,
      unresolved: reportRows.filter(
        row => row.outcome === "blocked" || row.outcome === "failed"
      ).length,
    };
    const report: ReconciliationReport = {
      generatedAt: new Date().toISOString(),
      dryRun: args.dryRun,
      allowedVenueSlugs: [...ALLOWED_SEED_SLUGS],
      cap: args.limit,
      concurrency: CONCURRENCY,
      selected: reportRows.length,
      blockers: [...blockers],
      counts,
      latencyMs: {
        total: Math.round(performance.now() - started),
        average: durations.length
          ? Math.round(
              durations.reduce((sum, value) => sum + value, 0) /
                durations.length
            )
          : 0,
        max: durations.length ? Math.max(...durations) : 0,
      },
      rows: reportRows,
    };
    await fs.mkdir(path.dirname(args.reportPath), { recursive: true });
    await fs.writeFile(
      args.reportPath,
      `${JSON.stringify(report, null, 2)}\n`,
      "utf8"
    );
    process.stdout.write(`Backfill report: ${args.reportPath}\n`);
    process.stdout.write(
      `Selected ${report.selected}; issued ${counts.issued}; already present ${counts.alreadyPresent}; blocked ${counts.blocked}; failed ${counts.failed}; unresolved ${counts.unresolved}.\n`
    );
  };

  try {
    if (!process.env.DATABASE_URL)
      throw new Error("DATABASE_URL is required; no database was touched");
    if (
      !args.dryRun &&
      (!process.env.MANUS_API_URL || !process.env.MANUS_API_KEY)
    )
      throw new Error(
        "MANUS_API_URL and MANUS_API_KEY are required before receipt PDFs can be stored; no database was touched"
      );
    pool = createPool({
      uri: process.env.DATABASE_URL,
      connectionLimit: CONCURRENCY,
      maxIdle: CONCURRENCY,
      idleTimeout: 240_000,
    });
    const query = async (
      sql: string,
      params: unknown[] = []
    ): Promise<AccountingRow[]> => {
      const [rows] = await pool!.query<RowDataPacket[]>(sql, params as any);
      return asRows(rows);
    };
    const execute = async (
      sql: string,
      params: unknown[] = []
    ): Promise<AccountingResult> => {
      const [result] = await pool!.query<ResultSetHeader>(sql, params as any);
      return result;
    };
    const tx = async <T>(
      work: (connection: {
        query: (sql: string, params?: unknown[]) => Promise<[unknown, unknown]>;
      }) => Promise<T>
    ): Promise<T> => {
      const connection = await pool!.getConnection();
      try {
        await connection.beginTransaction();
        const value = await work(connection as unknown as PoolConnection);
        await connection.commit();
        return value;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    };
    const venues = ALLOWED_SEED_SLUGS.map(() => "?").join(",");
    const malformed = await query(
      `SELECT d.id FROM mantapa_documents d JOIN mantapa_venues v ON v.id=d.venue_id WHERE v.slug IN (${venues}) AND (d.number LIKE '%NaN%' OR d.financial_year LIKE '%NaN%' OR d.number NOT REGEXP '^[A-Z0-9]{1,5}/[0-9]{2}-[0-9]{2}/[0-9]{4}$' OR d.financial_year NOT REGEXP '^[0-9]{4}-[0-9]{2}$') AND NOT EXISTS (SELECT 1 FROM mantapa_accounting_audit a WHERE a.venue_id=d.venue_id AND a.entity_type='document' AND a.entity_id=d.id AND a.action IN ('document_cancelled','document_cancelled_reissued')) LIMIT 10`,
      [...ALLOWED_SEED_SLUGS]
    );
    if (malformed.length) {
      blockers.push("MALFORMED_EXISTING_DOCUMENTS");
      throw new Error(
        "MALFORMED_EXISTING_DOCUMENTS: supported cancel/reissue is required before seed receipt backfill"
      );
    }
    const candidates = (await query(
      `SELECT p.id payment_id,p.venue_id,p.amount_paise,p.status,p.booking_id,p.quote_id,v.slug venue_slug,v.state_code,v.settings,q.line_items,q.id quote_id FROM mantapa_payments p JOIN mantapa_venues v ON v.id=p.venue_id LEFT JOIN mantapa_quotes q ON q.id=p.quote_id AND q.venue_id=p.venue_id WHERE v.slug IN (${venues}) AND p.status='verified' AND NOT EXISTS (SELECT 1 FROM mantapa_documents d WHERE d.venue_id=p.venue_id AND d.payment_id=p.id AND d.type='receipt_voucher' AND NOT EXISTS (SELECT 1 FROM mantapa_accounting_audit a WHERE a.venue_id=d.venue_id AND a.entity_type='document' AND a.entity_id=d.id AND a.action IN ('document_cancelled','document_cancelled_reissued'))) ORDER BY p.id LIMIT ?`,
      [...ALLOWED_SEED_SLUGS, args.limit]
    )) as SeedPayment[];
    let next = 0;
    const processOne = async (row: SeedPayment): Promise<void> => {
      const basisError = validateSeedBasis(row);
      if (basisError) {
        reportRows.push({
          paymentId: numberId(row.payment_id),
          venueSlug: row.venue_slug,
          outcome: "blocked",
          code: basisError,
        });
        return;
      }
      if (args.dryRun) {
        reportRows.push({
          paymentId: numberId(row.payment_id),
          venueSlug: row.venue_slug,
          outcome: "issued",
        });
        return;
      }
      const rowStarted = performance.now();
      try {
        const actor = (
          await query(
            "SELECT m.user_id FROM mantapa_memberships m JOIN users u ON u.id=m.user_id WHERE m.venue_id=? AND m.role IN ('accountant','owner') ORDER BY (m.role='accountant') DESC,m.user_id LIMIT 1",
            [row.venue_id]
          )
        )[0];
        if (!actor) {
          reportRows.push({
            paymentId: numberId(row.payment_id),
            venueSlug: row.venue_slug,
            outcome: "blocked",
            code: "NO_FICTIONAL_ACCOUNTING_ACTOR",
          });
          return;
        }
        await issueReceiptVoucher(
          {
            query,
            execute,
            tx,
            requireAuth: (() => undefined) as never,
            role: (() => undefined) as never,
            getAuth: (() => ({})) as never,
            requireVenue: (() => null) as never,
            result: (() => undefined) as never,
            fail: (() => undefined) as never,
            cleanRow: row => row,
            trustedInternalService: "seed-backfill",
          } as AccountingDeps,
          numberId(row.venue_id),
          numberId(row.payment_id),
          numberId(actor.user_id),
          `seed-receipt-backfill-${numberId(row.payment_id)}`
        );
        reportRows.push({
          paymentId: numberId(row.payment_id),
          venueSlug: row.venue_slug,
          outcome: "issued",
          latencyMs: Math.round(performance.now() - rowStarted),
        });
      } catch (error) {
        const code = errorCode(error);
        reportRows.push({
          paymentId: numberId(row.payment_id),
          venueSlug: row.venue_slug,
          outcome:
            code === "IDEMPOTENCY_IN_PROGRESS" ? "already_present" : "failed",
          code,
          latencyMs: Math.round(performance.now() - rowStarted),
        });
      }
    };
    const worker = async (): Promise<void> => {
      while (true) {
        const index = next++;
        if (index >= candidates.length) return;
        await processOne(candidates[index]!);
        if (reportRows.length % 10 === 0)
          process.stdout.write(
            `Processed ${reportRows.length}/${candidates.length}\n`
          );
      }
    };
    await Promise.all(
      Array.from(
        { length: Math.min(CONCURRENCY, Math.max(1, candidates.length)) },
        () => worker()
      )
    );
    reportRows.sort((left, right) => left.paymentId - right.paymentId);
    await writeReport();
    if (
      reportRows.some(
        row => row.outcome === "blocked" || row.outcome === "failed"
      )
    )
      process.exitCode = 2;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Backfill preflight failed";
    if (
      message.startsWith("MALFORMED_EXISTING_DOCUMENTS") &&
      !blockers.includes("MALFORMED_EXISTING_DOCUMENTS")
    )
      blockers.push("MALFORMED_EXISTING_DOCUMENTS");
    process.stderr.write(`${message}\n`);
    await writeReport();
    process.exitCode = 2;
  } finally {
    await pool?.end();
  }
}

void main();
