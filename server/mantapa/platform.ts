/*!
 * Mantapa platform administration · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Platform routes deliberately expose aggregate operational metadata only. They do not
 * expose family, event, payment, or other venue-workspace records to the platform role.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { Router, Request, Response, NextFunction, RequestHandler } from "express";
import { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";

export type PlatformRow = RowDataPacket & Record<string, unknown>;
export type PlatformAuth = {
  userId: number;
  email: string;
  name: string;
  role: string;
  venueId: number | null;
  venue?: Record<string, unknown> | null;
};
export type PlatformResult = ResultSetHeader & Record<string, unknown>;
export type PlatformConnection = {
  query: (sql: string, params?: unknown[]) => Promise<[unknown, unknown]>;
};
export type PlatformDeps = {
  query: (sql: string, params?: unknown[]) => Promise<PlatformRow[]>;
  execute: (sql: string, params?: unknown[]) => Promise<PlatformResult>;
  tx: <T>(work: (connection: PlatformConnection) => Promise<T>) => Promise<T>;
  requireAuth: RequestHandler;
  role: (...roles: string[]) => RequestHandler;
  getAuth: (req: Request) => PlatformAuth;
  result: (res: Response, value: unknown, status?: number) => unknown;
  fail: (res: Response, status: number, code: string, message: string, fields?: unknown) => unknown;
};

type Quotas = {
  halls: number;
  activeBookings: number;
  monthlyEnquiries: number;
  teamMembers: number;
};
type DemoPlan = {
  key: "demo";
  label: "Demo plan, no billing";
  noBilling: true;
  quotas: Quotas;
  updatedAt?: string;
};

type AnyRow = Record<string, unknown>;

const DEFAULT_QUOTAS: Quotas = {
  halls: 12,
  activeBookings: 250,
  monthlyEnquiries: 500,
  teamMembers: 20,
};
const DEFAULT_PLAN: DemoPlan = {
  key: "demo",
  label: "Demo plan, no billing",
  noBilling: true,
  quotas: DEFAULT_QUOTAS,
};
const CREDIT = "Design & developed by mydesignnexus — https://www.mydesignnexus.in/";
const CONTACT = "WhatsApp Contact: +91 8861 241984";
const route = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { void fn(req, res, next).catch(next); };

const quotaSchema = z.object({
  halls: z.coerce.number().int().min(0).max(100000),
  activeBookings: z.coerce.number().int().min(0).max(1000000),
  monthlyEnquiries: z.coerce.number().int().min(0).max(1000000),
  teamMembers: z.coerce.number().int().min(0).max(100000),
}).partial().strict();
const planPatchSchema = z.object({
  plan: z.literal("demo").optional(),
  planKey: z.literal("demo").optional(),
  quotas: quotaSchema.optional(),
}).strict().refine(value => value.plan !== undefined || value.planKey !== undefined || value.quotas !== undefined, {
  message: "Provide demo plan or quota values",
  path: ["quotas"],
});
const venueParamsSchema = z.object({ id: z.coerce.number().int().positive() });

const numberValue = (value: unknown): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};
const dateValue = (value: unknown): string | null => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
};
const parseJson = (value: unknown): AnyRow => {
  if (value && typeof value === "object") return value as AnyRow;
  if (typeof value !== "string") return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed as AnyRow : {};
  } catch {
    return {};
  }
};
const normalizedPlan = (value: unknown): DemoPlan => {
  const source = parseJson(value);
  const sourceQuotas = parseJson(source.quotas);
  return {
    key: "demo",
    label: "Demo plan, no billing",
    noBilling: true,
    quotas: {
      halls: Math.max(0, numberValue(sourceQuotas.halls ?? DEFAULT_QUOTAS.halls)),
      activeBookings: Math.max(0, numberValue(sourceQuotas.activeBookings ?? DEFAULT_QUOTAS.activeBookings)),
      monthlyEnquiries: Math.max(0, numberValue(sourceQuotas.monthlyEnquiries ?? DEFAULT_QUOTAS.monthlyEnquiries)),
      teamMembers: Math.max(0, numberValue(sourceQuotas.teamMembers ?? DEFAULT_QUOTAS.teamMembers)),
    },
    ...(source.updatedAt ? { updatedAt: String(source.updatedAt) } : {}),
  };
};
const rowsFrom = (value: unknown): PlatformRow[] => {
  if (Array.isArray(value) && Array.isArray(value[0])) return value[0] as PlatformRow[];
  return Array.isArray(value) ? value as PlatformRow[] : [];
};
const connectionRows = async (connection: PlatformConnection, sql: string, params: unknown[] = []): Promise<PlatformRow[]> => {
  const [rows] = await connection.query(sql, params);
  return rowsFrom(rows);
};

/** Additive platform preparation. Existing venue/workspace rows are not rewritten. */
export async function preparePlatform(pool: Pool | { query: (sql: string, params?: unknown[]) => Promise<unknown> }): Promise<void> {
  const migrationPath = path.join(process.cwd(), "server", "mantapa", "004_platform.sql");
  try {
    const sql = await fs.readFile(migrationPath, "utf8");
    for (const statement of sql.replace(/^\s*--.*$/gm, "").split(";").map(value => value.trim()).filter(Boolean)) {
      await pool.query(statement);
    }
  } catch (error) {
    // The module can be copied into a host that has not yet copied its migration file.
    // Keep the preparation self-contained and additive in that case.
    if (!(error instanceof Error) || !String(error.message).includes("ENOENT")) throw error;
    await pool.query("ALTER TABLE mantapa_venues ADD COLUMN IF NOT EXISTS plan_json JSON NULL");
  }
  await pool.query(
    "UPDATE mantapa_venues SET plan_json=? WHERE plan_json IS NULL",
    [JSON.stringify(DEFAULT_PLAN)],
  );
}

async function safeQuery(deps: PlatformDeps, sql: string, params: unknown[] = []): Promise<{ rows: PlatformRow[]; available: boolean }> {
  try {
    return { rows: await deps.query(sql, params), available: true };
  } catch {
    return { rows: [], available: false };
  }
}

function quotaUsage(row: PlatformRow): AnyRow {
  return {
    halls: numberValue(row.hall_count),
    activeBookings: numberValue(row.active_booking_count),
    monthlyEnquiries: numberValue(row.monthly_enquiry_count),
    teamMembers: numberValue(row.team_member_count),
    activeHolds: numberValue(row.active_hold_count),
  };
}

async function bootstrap(deps: PlatformDeps): Promise<AnyRow> {
  const venueResult = await deps.query(`
    SELECT
      v.id, v.name, v.slug, v.city, v.state_code, v.created_at, v.updated_at, v.plan_json,
      (SELECT COUNT(*) FROM mantapa_halls h WHERE h.venue_id=v.id AND h.active=1) AS hall_count,
      (SELECT COUNT(*) FROM mantapa_bookings b WHERE b.venue_id=v.id AND b.status='confirmed') AS active_booking_count,
      (SELECT COUNT(*) FROM mantapa_enquiries e WHERE e.venue_id=v.id AND e.created_at>=DATE_FORMAT(CURRENT_DATE,'%Y-%m-01')) AS monthly_enquiry_count,
      (SELECT COUNT(*) FROM mantapa_memberships m WHERE m.venue_id=v.id) AS team_member_count,
      (SELECT COUNT(*) FROM mantapa_holds h WHERE h.venue_id=v.id AND h.status='active' AND h.expires_at>NOW()) AS active_hold_count
    FROM mantapa_venues v
    ORDER BY v.name
  `);

  const venues = venueResult.map(row => ({
    id: numberValue(row.id),
    name: String(row.name ?? "Unnamed venue"),
    slug: String(row.slug ?? ""),
    city: String(row.city ?? ""),
    stateCode: String(row.state_code ?? ""),
    createdAt: dateValue(row.created_at),
    updatedAt: dateValue(row.updated_at),
    plan: normalizedPlan(row.plan_json),
    usage: quotaUsage(row),
  }));

  const planMap = new Map<string, AnyRow>();
  for (const venue of venues) {
    const existing = planMap.get(venue.plan.key) as AnyRow | undefined;
    if (existing) existing.venueCount = numberValue(existing.venueCount) + 1;
    else planMap.set(venue.plan.key, { ...venue.plan, venueCount: 1 });
  }
  if (planMap.size === 0) planMap.set(DEFAULT_PLAN.key, { ...DEFAULT_PLAN, venueCount: 0 });

  const jobsResult = await safeQuery(deps, `
    SELECT r.id, r.job_type, r.status, r.started_at, r.finished_at, r.venue_id,
           v.name AS venue_name, (r.error IS NOT NULL AND r.error <> '') AS has_error
    FROM mantapa_job_runs r
    LEFT JOIN mantapa_venues v ON v.id=r.venue_id
    ORDER BY r.id DESC
    LIMIT 40
  `);
  const queueResult = await safeQuery(deps, "SELECT status, COUNT(*) AS count FROM mantapa_jobs GROUP BY status");
  const healthResult = await safeQuery(deps, "SELECT 1 AS ok");
  const queueCounts = Object.fromEntries(queueResult.rows.map(row => [String(row.status ?? "unknown"), numberValue(row.count)]));
  const latestJob = jobsResult.rows[0];
  const failedJobs = numberValue(queueCounts.failed);
  const queueState = !jobsResult.available || !queueResult.available ? "unavailable" : failedJobs > 0 ? "attention" : "healthy";

  return {
    generatedAt: new Date().toISOString(),
    venues,
    plans: Array.from(planMap.values()),
    watermark: {
      label: "mydesignnexus",
      sublabel: "mydesignnexus.in",
      credit: CREDIT,
      contact: CONTACT,
      enforced: true,
      editable: false,
      reason: "The shared credit is required on Mantapa surfaces and cannot be disabled from the admin console.",
    },
    jobs: jobsResult.rows.map(row => ({
      id: numberValue(row.id),
      type: String(row.job_type ?? "unknown"),
      status: String(row.status ?? "unknown"),
      venueName: row.venue_name ? String(row.venue_name) : null,
      startedAt: dateValue(row.started_at),
      finishedAt: dateValue(row.finished_at),
      hasError: Boolean(row.has_error),
    })),
    systemHealth: {
      application: {
        name: "Mantapa",
        environment: process.env.NODE_ENV === "production" ? "production" : "development",
        demoMode: process.env.DEMO_MODE !== "false",
      },
      database: { status: healthResult.available && healthResult.rows[0]?.ok ? "healthy" : "unavailable" },
      queue: {
        status: queueState,
        counts: queueCounts,
        lastRunAt: dateValue(latestJob?.finished_at ?? latestJob?.started_at),
      },
      schema: { platformPlanMetadata: venues.length > 0 ? "ready" : "empty" },
    },
  };
}

/** Registers only platform-admin resources on the caller-provided router. */
export function registerPlatformRoutes(router: Router, deps: PlatformDeps): Router {
  router.get("/admin/bootstrap", deps.requireAuth, deps.role("admin"), route(async (_req, res) => {
    try {
      return deps.result(res, await bootstrap(deps));
    } catch (error) {
      return deps.fail(res, 503, "PLATFORM_NOT_READY", error instanceof Error ? error.message : "Platform metadata is not ready");
    }
  }));

  router.patch("/admin/venues/:id/plan", deps.requireAuth, deps.role("admin"), route(async (req, res) => {
    const parsedParams = venueParamsSchema.safeParse(req.params);
    if (!parsedParams.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Venue id is invalid", parsedParams.error.flatten().fieldErrors);
    const parsedBody = planPatchSchema.safeParse(req.body);
    if (!parsedBody.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the demo plan and quota fields", parsedBody.error.flatten().fieldErrors);
    const venueId = parsedParams.data.id;
    try {
      const updated = await deps.tx(async connection => {
        const rows = await connectionRows(connection, "SELECT id,plan_json FROM mantapa_venues WHERE id=? LIMIT 1 FOR UPDATE", [venueId]);
        if (!rows[0]) throw Object.assign(new Error("Venue not found"), { status: 404, code: "NOT_FOUND" });
        const current = normalizedPlan(rows[0].plan_json);
        const body = parsedBody.data;
        const next: DemoPlan = {
          key: "demo",
          label: "Demo plan, no billing",
          noBilling: true,
          quotas: { ...current.quotas, ...(body.quotas ?? {}) },
          updatedAt: new Date().toISOString(),
        };
        await connection.query("UPDATE mantapa_venues SET plan_json=? WHERE id=?", [JSON.stringify(next), venueId]);
        return next;
      });
      return deps.result(res, { venueId, plan: updated });
    } catch (error) {
      const typed = error as { status?: number; code?: string; message?: string };
      return deps.fail(res, typed.status ?? 500, typed.code ?? "PLATFORM_UPDATE_FAILED", typed.message ?? "The demo quota could not be saved");
    }
  }));

  return router;
}
