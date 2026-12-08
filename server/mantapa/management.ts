/*!
 * Mantapa management domain · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Additive management routes. The host intentionally wires this router before the
 * legacy quote routes; quote middleware calls next() so the existing quote writer
 * remains the owner of quote persistence.
 */

import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { Router, Request, Response, NextFunction, RequestHandler, ErrorRequestHandler } from "express";
import { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import bcrypt from "bcryptjs";
import { z } from "zod";

export type ManagementRow = RowDataPacket & Record<string, unknown>;
export type ManagementResult = ResultSetHeader & Record<string, unknown>;
export type ManagementAuth = {
  userId: number;
  email: string;
  name: string;
  role: string;
  venueId: number | null;
  venue?: ManagementRow | Record<string, unknown> | null;
};
export type ManagementConnection = {
  query: (sql: string, params?: unknown[]) => Promise<[unknown, unknown]>;
};

export type ManagementDeps = {
  query: (sql: string, params?: unknown[]) => Promise<ManagementRow[]>;
  execute: (sql: string, params?: unknown[]) => Promise<ManagementResult>;
  tx: <T>(work: (connection: ManagementConnection) => Promise<T>) => Promise<T>;
  requireAuth: RequestHandler;
  auth?: (req: Request) => Promise<ManagementAuth | null>;
  role: (...roles: string[]) => RequestHandler;
  getAuth: (req: Request) => ManagementAuth;
  requireVenue: (req: Request, res: Response) => ManagementAuth | null;
  result: (res: Response, value: unknown, status?: number) => unknown;
  fail: (res: Response, status: number, code: string, message: string, fields?: unknown) => unknown;
  cleanRow: (row: ManagementRow | Record<string, unknown>) => Record<string, unknown>;
};

type AnyRow = Record<string, unknown>;
type InputLine = { description: string; amount: number; quantity?: number; gstRate?: number; sac?: string };
type QuoteInput = {
  enquiryId: number;
  guestCount: number;
  hallId: number;
  slotId: number;
  date: string;
  discount?: number;
  lines?: InputLine[];
  rateCardIds?: number[];
  packageIds?: number[];
};

const managementMigrationPath = path.join(process.cwd(), "server", "mantapa", "005_management.sql");
const json = (value: unknown): string => JSON.stringify(value ?? {});
const numberId = (value: unknown): number => Number(value ?? 0);
const insertedId = (value: ManagementResult): number => numberId(value.insertId);
const affectedRows = (value: ManagementResult): number => numberId(value.affectedRows);
const parseJson = (value: unknown): AnyRow => {
  if (value && typeof value === "object") return value as AnyRow;
  if (typeof value !== "string") return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as AnyRow : {};
  } catch {
    return {};
  }
};
const arrayJson = (value: unknown): unknown[] => {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return [];
  try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch { return []; }
};
const route = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { void fn(req, res, next).catch(next); };
const validationError = (message: string, fields?: unknown) => Object.assign(new Error(message), { status: 400, code: "VALIDATION_ERROR", fields });
const notFound = (message: string) => Object.assign(new Error(message), { status: 404, code: "NOT_FOUND" });
const conflict = (code: string, message: string) => Object.assign(new Error(message), { status: 409, code });

const PASSWORD_COMMON = new Set([
  "password", "password123", "password@123", "qwerty", "qwerty123", "letmein", "welcome123",
  "admin123", "changeme", "demo@12345", "demo12345", "1234567890",
]);

/** The common password rule used by step-up and invitation acceptance. */
export function validateManagementPassword(password: string, options: { demoMode?: boolean; fictionalEmail?: boolean } = {}): string | null {
  const value = password.trim();
  if (value.length < 10 || value.length > 200) return "Password must be between 10 and 200 characters";
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return "Password must include a letter and a number";
  if (PASSWORD_COMMON.has(value.toLowerCase())) {
    const demoAllowed = options.demoMode === true && options.fictionalEmail === true && value === "Demo@12345";
    if (!demoAllowed) return "Choose a less common password";
  }
  return null;
}

const idSchema = z.object({ id: z.coerce.number().int().positive() }).strict();
const hallSchema = z.object({
  name: z.string().trim().min(1).max(140),
  seatedCapacity: z.coerce.number().int().positive().max(100000),
  floatingCapacity: z.coerce.number().int().positive().max(100000),
  combinationIds: z.array(z.coerce.number().int().positive()).max(50).optional(),
}).strict();
const hallPatchSchema = hallSchema.partial().strict();
const combinationSchema = z.object({ name: z.string().trim().min(1).max(140), hallIds: z.array(z.coerce.number().int().positive()).min(2).max(50) }).strict();
const slotSchema = z.object({
  name: z.string().trim().min(1).max(100),
  startsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/),
  endsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/),
  bufferMinutes: z.coerce.number().int().min(0).max(1440).optional(),
  setupBufferMinutes: z.coerce.number().int().min(0).max(1440).optional(),
  cleanupBufferMinutes: z.coerce.number().int().min(0).max(1440).optional(),
}).strict();
const slotPatchSchema = slotSchema.partial().strict();
const rateCardBaseSchema = z.object({
  label: z.string().trim().max(180).optional(),
  hallId: z.coerce.number().int().positive().optional(),
  combinationId: z.coerce.number().int().positive().optional(),
  slotId: z.coerce.number().int().positive().optional(),
  season: z.enum(["muhurtham", "peak", "regular", "off-season weekday", "custom"]),
  pricePaise: z.coerce.number().int().nonnegative().max(2_000_000_000),
  gstRate: z.coerce.number().min(0).max(100).nullable().optional(),
  sourceKey: z.string().trim().max(180).optional(),
}).strict();
const rateCardSchema = rateCardBaseSchema.refine(value => !(value.hallId && value.combinationId), { message: "Choose a hall or a hall combination, not both", path: ["hallId"] });
const rateCardPatchSchema = rateCardBaseSchema.partial().strict().refine(value => !(value.hallId && value.combinationId), { message: "Choose a hall or a hall combination, not both", path: ["hallId"] });
const packageSchema = z.object({
  name: z.string().trim().min(1).max(180),
  description: z.string().trim().max(1000).optional(),
  items: z.array(z.unknown()).max(100).optional(),
  sac: z.string().trim().max(32).optional(),
  gstRate: z.coerce.number().min(0).max(100).nullable().optional(),
  pricePaise: z.coerce.number().int().nonnegative().max(2_000_000_000),
  pricingModel: z.enum(["flat", "per_guest"]).default("flat"),
}).strict();
const packagePatchSchema = packageSchema.partial().strict();
const muhurthamSchema = z.object({
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  label: z.string().trim().min(1).max(180),
  source: z.enum(["manual", "import", "demo"]).default("manual"),
  holdHours: z.coerce.number().int().positive().max(168).default(24),
  active: z.coerce.boolean().default(true),
}).strict();
const muhurthamPatchSchema = muhurthamSchema.partial().strict();
const policySchema = z.object({
  name: z.string().trim().min(1).max(140),
  description: z.string().trim().max(1000).optional(),
  rules: z.record(z.string(), z.unknown()).default({}),
  active: z.coerce.boolean().default(true),
}).strict();
const policyPatchSchema = policySchema.partial().strict();
const settingsSchema = z.object({
  holdHours: z.coerce.number().int().positive().max(168).optional(),
  discountLimitPercent: z.coerce.number().min(0).max(100).optional(),
  refundApprovalThresholdPaise: z.coerce.number().int().nonnegative().max(2_000_000_000).optional(),
  gstin: z.string().trim().max(20).nullable().optional(),
  gstRegistered: z.coerce.boolean().optional(),
  composition: z.coerce.boolean().optional(),
  eInvoicing: z.coerce.boolean().optional(),
  taxOnAdvances: z.coerce.boolean().optional(),
  gstRate: z.coerce.number().min(0).max(100).nullable().optional(),
  gstNote: z.string().trim().max(500).optional(),
  stateCode: z.string().trim().length(2).optional(),
}).strict();
const inviteSchema = z.object({
  email: z.string().email().max(320),
  name: z.string().trim().min(1).max(180),
  role: z.enum(["manager", "front desk", "accountant"]),
}).strict();
const acceptInviteSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), password: z.string().min(1).max(200), name: z.string().trim().min(1).max(180).optional() }).strict();
const stepUpSchema = z.object({ currentPassword: z.string().min(1).max(200), action: z.string().trim().min(1).max(80).optional() }).strict();
const privacySchema = z.object({ consent: z.literal(true), reason: z.string().trim().max(500).optional() }).strict();
const quoteInputSchema = z.object({
  enquiryId: z.coerce.number().int().positive(), guestCount: z.coerce.number().int().positive(), hallId: z.coerce.number().int().positive(), slotId: z.coerce.number().int().positive(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  discount: z.coerce.number().int().nonnegative().optional(),
  lines: z.array(z.object({ description: z.string().trim().min(1).max(180), amount: z.coerce.number().int().nonnegative(), quantity: z.coerce.number().int().positive().optional(), gstRate: z.coerce.number().min(0).max(100).optional(), sac: z.string().trim().max(20).optional() }).strict()).max(100).optional(),
  rateCardIds: z.array(z.coerce.number().int().positive()).max(100).optional(),
  packageIds: z.array(z.coerce.number().int().positive()).max(100).optional(),
}).strict();

const sensitiveSettingsKeys = new Set(["gstin", "gstRegistered", "composition", "eInvoicing", "taxOnAdvances", "gstRate", "gstNote"]);
const managementRoles = ["owner", "manager", "front desk", "accountant"] as const;

function cookieToken(req: Request): string | null {
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies ?? {};
  const cookie = cookies.mt_session;
  if (cookie) return cookie;
  const header = req.header("authorization");
  return header?.startsWith("Bearer ") ? header.slice(7) : null;
}

function isCookieMutation(req: Request): boolean {
  if (!/^(POST|PUT|PATCH|DELETE)$/i.test(req.method)) return false;
  const raw = req.header("cookie") ?? "";
  return /(?:^|;\s*)mt_session=/.test(raw) && !req.header("authorization")?.startsWith("Bearer ");
}

function sameOrigin(req: Request): boolean {
  const origin = req.header("origin");
  if (!origin) return true;
  try {
    const protocol = String(req.header("x-forwarded-proto") ?? req.protocol).split(",")[0].trim();
    return new URL(origin).origin === `${protocol}://${req.get("host")}`;
  } catch {
    return false;
  }
}

function securityMiddleware(req: Request, res: Response, next: NextFunction): void {
  const requestId = req.header("x-request-id")?.trim() || crypto.randomUUID();
  res.set("X-Request-Id", requestId);
  res.set("X-Built-By", "mydesignnexus");
  if (isCookieMutation(req) && !sameOrigin(req)) {
    res.status(403).set("X-Built-By", "mydesignnexus").json({ error: { code: "CROSS_ORIGIN_REJECTED", message: "Cookie-authenticated mutations must use the same-origin API" } });
    return;
  }
  next();
}

function venueIdOf(auth: ManagementAuth): number {
  if (!auth.venueId) throw Object.assign(new Error("A venue workspace is required"), { status: 403, code: "VENUE_REQUIRED" });
  return Number(auth.venueId);
}

function safeSettings(value: unknown, role: string): AnyRow {
  const settings = parseJson(value);
  if (role === "owner" || role === "accountant" || role === "admin") return settings;
  return Object.fromEntries(Object.entries(settings).filter(([key]) => !sensitiveSettingsKeys.has(key)));
}

function cleanManagementRows(deps: ManagementDeps, rows: ManagementRow[]): Record<string, unknown>[] {
  return rows.map(row => {
    const cleaned = deps.cleanRow(row);
    for (const key of ["items", "rules"]) if (typeof cleaned[key] === "string") cleaned[key] = parseJson(cleaned[key]);
    return cleaned;
  });
}

async function rowsFromConnection(connection: ManagementConnection, sql: string, params: unknown[] = []): Promise<ManagementRow[]> {
  const [rows] = await connection.query(sql, params);
  return Array.isArray(rows) ? rows as ManagementRow[] : [];
}

async function ensureVenueReference(deps: ManagementDeps, venueId: number, table: string, id: number): Promise<void> {
  const rows = await deps.query(`SELECT id FROM ${table} WHERE id=? AND venue_id=? LIMIT 1`, [id, venueId]);
  if (!rows[0]) throw notFound(`${table.replace("mantapa_", "")} not found in this venue`);
}

async function ensureHallMappings(deps: ManagementDeps, venueId: number, combinationIds: number[] | undefined, hallId?: number): Promise<void> {
  if (hallId) await ensureVenueReference(deps, venueId, "mantapa_halls", hallId);
  if (!combinationIds?.length) return;
  const placeholders = combinationIds.map(() => "?").join(",");
  const rows = await deps.query(`SELECT id FROM mantapa_hall_combinations WHERE venue_id=? AND id IN (${placeholders})`, [venueId, ...combinationIds]);
  if (rows.length !== new Set(combinationIds).size) throw notFound("One or more hall combinations are outside this venue");
}

async function attachHallCombinations(deps: ManagementDeps, venueId: number, hallId: number, combinationIds: number[] | undefined, connection?: ManagementConnection): Promise<void> {
  if (!combinationIds) return;
  const execute = async (sql: string, params: unknown[]) => connection ? connection.query(sql, params) : deps.execute(sql, params).then(value => [value, {}] as [unknown, unknown]);
  await execute("DELETE FROM mantapa_combination_halls WHERE hall_id=? AND combination_id IN (SELECT id FROM mantapa_hall_combinations WHERE venue_id=?)", [hallId, venueId]);
  for (const combinationId of [...new Set(combinationIds)]) await execute("INSERT INTO mantapa_combination_halls(combination_id,hall_id) VALUES(?,?)", [combinationId, hallId]);
}

async function listHallRows(deps: ManagementDeps, venueId: number): Promise<Record<string, unknown>[]> {
  const halls = await deps.query("SELECT * FROM mantapa_halls WHERE venue_id=? ORDER BY id", [venueId]);
  const combinations = await deps.query("SELECT c.*,ch.hall_id FROM mantapa_hall_combinations c LEFT JOIN mantapa_combination_halls ch ON ch.combination_id=c.id WHERE c.venue_id=? ORDER BY c.id", [venueId]);
  const byHall = new Map<number, Record<string, unknown>[]>();
  for (const row of combinations) {
    const key = numberId(row.hall_id);
    if (!byHall.has(key)) byHall.set(key, []);
    byHall.get(key)!.push(deps.cleanRow(row));
  }
  return halls.map(row => ({ ...deps.cleanRow(row), combinations: byHall.get(numberId(row.id)) ?? [] }));
}

async function listSettings(deps: ManagementDeps, auth: ManagementAuth): Promise<Record<string, unknown>> {
  const venueId = venueIdOf(auth);
  const venue = (await deps.query("SELECT * FROM mantapa_venues WHERE id=? LIMIT 1", [venueId]))[0];
  if (!venue) throw notFound("Venue not found");
  const [halls, slots, muhurtham, rateCards, packages, policies, team, combinations] = await Promise.all([
    listHallRows(deps, venueId),
    deps.query("SELECT * FROM mantapa_slots WHERE venue_id=? ORDER BY id", [venueId]),
    deps.query("SELECT * FROM mantapa_muhurtham_days WHERE venue_id=? ORDER BY event_date", [venueId]),
    deps.query("SELECT * FROM mantapa_rate_cards WHERE venue_id=? AND active=1 ORDER BY id", [venueId]),
    deps.query("SELECT * FROM mantapa_packages WHERE venue_id=? AND active=1 ORDER BY id", [venueId]),
    deps.query("SELECT * FROM mantapa_policies WHERE venue_id=? AND active=1 ORDER BY id", [venueId]),
    deps.query("SELECT m.id,m.user_id,m.venue_id,m.role,m.created_at,u.name,u.email FROM mantapa_memberships m JOIN users u ON u.id=m.user_id WHERE m.venue_id=? ORDER BY m.id", [venueId]),
    deps.query("SELECT c.id,c.name,c.active,c.created_at,GROUP_CONCAT(ch.hall_id ORDER BY ch.hall_id) hall_ids FROM mantapa_hall_combinations c LEFT JOIN mantapa_combination_halls ch ON ch.combination_id=c.id WHERE c.venue_id=? GROUP BY c.id,c.name,c.active,c.created_at ORDER BY c.id", [venueId]),
  ]);
  const venuePayload = deps.cleanRow(venue);
  venuePayload.settings = safeSettings(venuePayload.settings, auth.role);
  if (!(auth.role === "owner" || auth.role === "accountant" || auth.role === "admin")) delete venuePayload.gstin;
  return {
    venue: venuePayload,
    settings: safeSettings(venue.settings, auth.role),
    halls,
    slots: cleanManagementRows(deps, slots),
    muhurtham: cleanManagementRows(deps, muhurtham),
    rateCards: cleanManagementRows(deps, rateCards),
    packages: cleanManagementRows(deps, packages),
    policies: cleanManagementRows(deps, policies),
    team: auth.role === "owner" || auth.role === "manager" ? cleanManagementRows(deps, team) : [],
    combinations: combinations.map(row => ({ ...deps.cleanRow(row), hallIds: String(row.hall_ids ?? "").split(",").filter(Boolean).map(Number) })),
    gst: auth.role === "owner" || auth.role === "accountant" || auth.role === "admin" ? {
      gstin: venue.gstin ?? null,
      ...Object.fromEntries(Object.entries(parseJson(venue.settings)).filter(([key]) => sensitiveSettingsKeys.has(key))),
    } : undefined,
  };
}

function quoteLinesFromRows(rateCards: Array<Record<string, unknown>>, packages: Array<Record<string, unknown>>, guestCount: number): InputLine[] {
  const rateLines: InputLine[] = rateCards.map(row => ({
    description: String(row.label ?? `${row.season ?? "Configured"} rate card`),
    amount: numberId(row.price_paise),
    quantity: 1,
    ...(row.gst_rate == null ? {} : { gstRate: Number(row.gst_rate) }),
  }));
  const packageLines: InputLine[] = packages.map(row => ({
    description: String(row.name ?? "Configured package"),
    amount: numberId(row.price_paise),
    quantity: String(row.pricing_model) === "per_guest" ? guestCount : 1,
    ...(row.gst_rate == null ? {} : { gstRate: Number(row.gst_rate) }),
    ...(row.sac ? { sac: String(row.sac) } : {}),
  }));
  return [...rateLines, ...packageLines];
}

/** Pure quote derivation helper: only configured records become price lines. */
export function deriveConfiguredQuoteLines(input: QuoteInput, rateCards: Array<Record<string, unknown>>, packages: Array<Record<string, unknown>>): InputLine[] {
  const lines = quoteLinesFromRows(rateCards, packages, input.guestCount);
  if (input.lines?.length) lines.push(...input.lines);
  if (!lines.length) throw validationError("Provide rateCardIds, packageIds, or explicit quote lines", { lines: ["A quote cannot use an invented default line"] });
  return lines;
}

export async function assertStepUp(deps: ManagementDeps, req: Request, venueId: number, action: string): Promise<void> {
  const token = req.header("x-step-up-token");
  const auth = deps.getAuth(req);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw Object.assign(new Error("Password confirmation is required"), { status: 428, code: "STEP_UP_REQUIRED" });
  const session = cookieToken(req);
  if (!session) throw Object.assign(new Error("Password confirmation is required"), { status: 428, code: "STEP_UP_REQUIRED" });
  const rows = await deps.query("SELECT id FROM mantapa_step_up_authorizations WHERE token_hash=? AND session_token_hash=? AND user_id=? AND venue_id=? AND action=? AND expires_at>NOW() LIMIT 1", [crypto.createHash("sha256").update(token).digest("hex"), crypto.createHash("sha256").update(session).digest("hex"), auth.userId, venueId, action]);
  if (!rows[0]) throw Object.assign(new Error("Password confirmation is required or expired"), { status: 428, code: "STEP_UP_REQUIRED" });
}

async function configuredRateCards(deps: ManagementDeps, venueId: number, ids: number[]): Promise<ManagementRow[]> {
  const unique = [...new Set(ids)];
  const placeholders = unique.map(() => "?").join(",");
  const rows = unique.length ? await deps.query(`SELECT * FROM mantapa_rate_cards WHERE venue_id=? AND active=1 AND id IN (${placeholders})`, [venueId, ...unique]) : [];
  if (rows.length !== unique.length) throw notFound("One or more rate cards are outside this venue");
  return rows;
}
async function configuredPackages(deps: ManagementDeps, venueId: number, ids: number[]): Promise<ManagementRow[]> {
  const unique = [...new Set(ids)];
  const placeholders = unique.map(() => "?").join(",");
  const rows = unique.length ? await deps.query(`SELECT * FROM mantapa_packages WHERE venue_id=? AND active=1 AND id IN (${placeholders})`, [venueId, ...unique]) : [];
  if (rows.length !== unique.length) throw notFound("One or more packages are outside this venue");
  return rows;
}

function parseManagementError(error: unknown): { status: number; code: string; message: string; fields?: unknown } {
  const typed = error as { status?: number; code?: string; message?: string; fields?: unknown };
  return { status: typed.status ?? 500, code: typed.code ?? "MANAGEMENT_ERROR", message: typed.message ?? "The management operation could not be completed", fields: typed.fields };
}

/** Applies only additive management tables and imports explicitly configured rate cards/packages. */
export async function prepareManagement(pool: Pool | { query: (sql: string, params?: unknown[]) => Promise<unknown> }): Promise<void> {
  const sql = await fs.readFile(managementMigrationPath, "utf8");
  for (const statement of sql.replace(/^\s*--.*$/gm, "").split(";").map(value => value.trim()).filter(Boolean)) await pool.query(statement);
  const query = async (statement: string, params: unknown[] = []): Promise<ManagementRow[]> => {
    const raw = await pool.query(statement, params);
    if (Array.isArray(raw) && Array.isArray(raw[0])) return raw[0] as ManagementRow[];
    return Array.isArray(raw) ? raw as ManagementRow[] : [];
  };
  const execute = async (statement: string, params: unknown[] = []) => { await pool.query(statement, params); };
  const venues = await query("SELECT id,settings FROM mantapa_venues");
  for (const venue of venues) {
    const settings = parseJson(venue.settings);
    const configured = arrayJson(settings.rateCards ?? settings.rate_cards);
    for (const value of configured) {
      if (!value || typeof value !== "object") continue;
      const item = value as AnyRow;
      const pricePaise = Number(item.pricePaise ?? item.price_paise);
      const venueId = numberId(venue.id);
      const sourceKey = String(item.sourceKey ?? item.source_key ?? `settings:${crypto.createHash("sha256").update(JSON.stringify(item)).digest("hex").slice(0, 32)}`);
      if (!Number.isSafeInteger(pricePaise) || pricePaise < 0 || sourceKey.length > 180) continue;
      const hallId = item.hallId == null ? item.hall_id : item.hallId;
      const combinationId = item.combinationId == null ? item.combination_id : item.combinationId;
      const slotId = item.slotId == null ? item.slot_id : item.slotId;
      const season = String(item.season ?? "custom");
      if (hallId != null && !(await query("SELECT id FROM mantapa_halls WHERE id=? AND venue_id=?", [hallId, venueId])).length) continue;
      if (combinationId != null && !(await query("SELECT id FROM mantapa_hall_combinations WHERE id=? AND venue_id=?", [combinationId, venueId])).length) continue;
      if (slotId != null && !(await query("SELECT id FROM mantapa_slots WHERE id=? AND venue_id=?", [slotId, venueId])).length) continue;
      await execute("INSERT INTO mantapa_rate_cards(venue_id,label,hall_id,combination_id,slot_id,season,price_paise,gst_rate,source_key) VALUES(?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=id", [venueId, item.label == null ? null : String(item.label).slice(0, 180), hallId ?? null, combinationId ?? null, slotId ?? null, season.slice(0, 32), pricePaise, item.gstRate ?? item.gst_rate ?? null, sourceKey]);
    }
  }
}

function registerCrudRoutes(router: Router, deps: ManagementDeps): void {
  const configRole = deps.role("owner", "manager");
  const venueRoute = route(async (req, res) => {
    const auth = deps.requireVenue(req, res); if (!auth) return;
    return deps.result(res, await listSettings(deps, auth));
  });

  router.get("/management/settings", deps.requireAuth, deps.role(...managementRoles), venueRoute);
  router.patch("/management/settings", deps.requireAuth, deps.role("owner", "manager", "accountant"), route(async (req, res) => {
    const auth = deps.requireVenue(req, res); if (!auth) return;
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the settings fields", parsed.error.flatten().fieldErrors);
    const input = parsed.data;
    const keys = Object.keys(input);
    const hasGst = keys.some(key => sensitiveSettingsKeys.has(key) || key === "gstin" || key === "stateCode");
    if (hasGst && !["owner", "accountant"].includes(auth.role)) return deps.fail(res, 403, "FORBIDDEN", "Only the owner or accountant can change GST settings");
    if (hasGst) await assertStepUp(deps, req, venueIdOf(auth), "settings.gst");
    const venueId = venueIdOf(auth);
    const venue = (await deps.query("SELECT settings FROM mantapa_venues WHERE id=?", [venueId]))[0];
    const merged = { ...parseJson(venue?.settings), ...input };
    await deps.execute("UPDATE mantapa_venues SET settings=?,gstin=COALESCE(?,gstin),state_code=COALESCE(?,state_code) WHERE id=?", [json(merged), input.gstin === undefined ? null : input.gstin, input.stateCode ?? null, venueId]);
    return deps.result(res, { settings: safeSettings(merged, auth.role), ...(hasGst ? { gst: Object.fromEntries(Object.entries(merged).filter(([key]) => sensitiveSettingsKeys.has(key))) } : {}) });
  }));

  router.get("/management/halls", deps.requireAuth, deps.role(...managementRoles), route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; return deps.result(res, await listHallRows(deps, venueIdOf(auth))); }));
  router.post("/management/halls", deps.requireAuth, configRole, route(async (req, res) => {
    const auth = deps.requireVenue(req, res); if (!auth) return;
    const parsed = hallSchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the hall fields", parsed.error.flatten().fieldErrors);
    const venueId = venueIdOf(auth); await ensureHallMappings(deps, venueId, parsed.data.combinationIds);
    const created = await deps.execute("INSERT INTO mantapa_halls(venue_id,name,seated_capacity,floating_capacity) VALUES(?,?,?,?)", [venueId, parsed.data.name, parsed.data.seatedCapacity, parsed.data.floatingCapacity]);
    await attachHallCombinations(deps, venueId, insertedId(created), parsed.data.combinationIds);
    return deps.result(res, (await listHallRows(deps, venueId)).find(row => numberId(row.id) === insertedId(created)), 201);
  }));
  router.patch("/management/halls/:id", deps.requireAuth, configRole, route(async (req, res) => {
    const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); const parsed = hallPatchSchema.safeParse(req.body);
    if (!params.success || !parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the hall fields", { ...(params.success ? {} : params.error.flatten().fieldErrors), ...(parsed.success ? {} : parsed.error.flatten().fieldErrors) });
    const venueId = venueIdOf(auth); await ensureVenueReference(deps, venueId, "mantapa_halls", params.data.id); await ensureHallMappings(deps, venueId, parsed.data.combinationIds);
    const values: unknown[] = []; const assignments: string[] = [];
    for (const [key, column] of [["name", "name"], ["seatedCapacity", "seated_capacity"], ["floatingCapacity", "floating_capacity"]] as const) if (parsed.data[key] !== undefined) { assignments.push(`${column}=?`); values.push(parsed.data[key]); }
    if (assignments.length) { values.push(params.data.id, venueId); await deps.execute(`UPDATE mantapa_halls SET ${assignments.join(",")} WHERE id=? AND venue_id=?`, values); }
    await attachHallCombinations(deps, venueId, params.data.id, parsed.data.combinationIds);
    return deps.result(res, (await listHallRows(deps, venueId)).find(row => numberId(row.id) === params.data.id));
  }));
  router.delete("/management/halls/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); if (!params.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Invalid hall id", params.error.flatten().fieldErrors); const changed = await deps.execute("UPDATE mantapa_halls SET active=0 WHERE id=? AND venue_id=?", [params.data.id, venueIdOf(auth)]); if (!affectedRows(changed)) return deps.fail(res, 404, "NOT_FOUND", "Hall not found"); return deps.result(res, { ok: true }); }));

  router.get("/management/hall-combinations", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const rows = await deps.query("SELECT c.*,GROUP_CONCAT(ch.hall_id ORDER BY ch.hall_id) hall_ids FROM mantapa_hall_combinations c LEFT JOIN mantapa_combination_halls ch ON ch.combination_id=c.id WHERE c.venue_id=? GROUP BY c.id ORDER BY c.id", [venueIdOf(auth)]); return deps.result(res, rows.map(row => ({ ...deps.cleanRow(row), hallIds: String(row.hall_ids ?? "").split(",").filter(Boolean).map(Number) }))); }));
  router.post("/management/hall-combinations", deps.requireAuth, configRole, route(async (req, res) => {
    const auth = deps.requireVenue(req, res); if (!auth) return; const parsed = combinationSchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the combination fields", parsed.error.flatten().fieldErrors); const venueId = venueIdOf(auth); const placeholders = parsed.data.hallIds.map(() => "?").join(","); const halls = await deps.query(`SELECT id FROM mantapa_halls WHERE venue_id=? AND active=1 AND id IN (${placeholders})`, [venueId, ...parsed.data.hallIds]); if (halls.length !== new Set(parsed.data.hallIds).size) return deps.fail(res, 404, "NOT_FOUND", "Every combination hall must belong to this venue"); const created = await deps.execute("INSERT INTO mantapa_hall_combinations(venue_id,name) VALUES(?,?)", [venueId, parsed.data.name]); for (const hallId of [...new Set(parsed.data.hallIds)]) await deps.execute("INSERT INTO mantapa_combination_halls(combination_id,hall_id) VALUES(?,?)", [insertedId(created), hallId]); return deps.result(res, { id: insertedId(created), name: parsed.data.name, hallIds: [...new Set(parsed.data.hallIds)] }, 201);
  }));
  router.patch("/management/hall-combinations/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); const parsed = combinationSchema.partial().safeParse(req.body); if (!params.success || !parsed.success || (!parsed.data.name && !parsed.data.hallIds)) return deps.fail(res, 400, "VALIDATION_ERROR", "Provide a combination name or halls"); const venueId = venueIdOf(auth); await ensureVenueReference(deps, venueId, "mantapa_hall_combinations", params.data.id); if (parsed.data.hallIds) { const placeholders = parsed.data.hallIds.map(() => "?").join(","); const halls = await deps.query(`SELECT id FROM mantapa_halls WHERE venue_id=? AND active=1 AND id IN (${placeholders})`, [venueId, ...parsed.data.hallIds]); if (halls.length !== new Set(parsed.data.hallIds).size) return deps.fail(res, 404, "NOT_FOUND", "Every combination hall must belong to this venue"); await deps.execute("DELETE FROM mantapa_combination_halls WHERE combination_id=?", [params.data.id]); for (const hallId of [...new Set(parsed.data.hallIds)]) await deps.execute("INSERT INTO mantapa_combination_halls(combination_id,hall_id) VALUES(?,?)", [params.data.id, hallId]); } if (parsed.data.name) await deps.execute("UPDATE mantapa_hall_combinations SET name=? WHERE id=? AND venue_id=?", [parsed.data.name, params.data.id, venueId]); return deps.result(res, { id: params.data.id, ...(parsed.data.name ? { name: parsed.data.name } : {}), ...(parsed.data.hallIds ? { hallIds: [...new Set(parsed.data.hallIds)] } : {}) }); }));
  router.delete("/management/hall-combinations/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); if (!params.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Invalid combination id", params.error.flatten().fieldErrors); const changed = await deps.execute("UPDATE mantapa_hall_combinations SET active=0 WHERE id=? AND venue_id=?", [params.data.id, venueIdOf(auth)]); if (!affectedRows(changed)) return deps.fail(res, 404, "NOT_FOUND", "Hall combination not found"); return deps.result(res, { ok: true }); }));

  router.get("/management/slots", deps.requireAuth, deps.role(...managementRoles), route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; return deps.result(res, cleanManagementRows(deps, await deps.query("SELECT * FROM mantapa_slots WHERE venue_id=? ORDER BY id", [venueIdOf(auth)]))); }));
  router.post("/management/slots", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const parsed = slotSchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the slot fields", parsed.error.flatten().fieldErrors); const created = await deps.execute("INSERT INTO mantapa_slots(venue_id,name,starts_at,ends_at,buffer_minutes,setup_buffer_minutes,cleanup_buffer_minutes) VALUES(?,?,?,?,?,?,?)", [venueIdOf(auth), parsed.data.name, parsed.data.startsAt, parsed.data.endsAt, parsed.data.bufferMinutes ?? 0, parsed.data.setupBufferMinutes ?? parsed.data.bufferMinutes ?? 0, parsed.data.cleanupBufferMinutes ?? parsed.data.bufferMinutes ?? 0]); return deps.result(res, deps.cleanRow((await deps.query("SELECT * FROM mantapa_slots WHERE id=? AND venue_id=?", [insertedId(created), venueIdOf(auth)]))[0]), 201); }));
  router.patch("/management/slots/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); const parsed = slotPatchSchema.safeParse(req.body); if (!params.success || !parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the slot fields", { ...(params.success ? {} : params.error.flatten().fieldErrors), ...(parsed.success ? {} : parsed.error.flatten().fieldErrors) }); const venueId = venueIdOf(auth); await ensureVenueReference(deps, venueId, "mantapa_slots", params.data.id); const map: Array<[keyof typeof parsed.data, string]> = [["name", "name"], ["startsAt", "starts_at"], ["endsAt", "ends_at"], ["bufferMinutes", "buffer_minutes"], ["setupBufferMinutes", "setup_buffer_minutes"], ["cleanupBufferMinutes", "cleanup_buffer_minutes"]]; const assignments: string[] = []; const values: unknown[] = []; for (const [key, column] of map) if (parsed.data[key] !== undefined) { assignments.push(`${column}=?`); values.push(parsed.data[key]); } if (assignments.length) { values.push(params.data.id, venueId); await deps.execute(`UPDATE mantapa_slots SET ${assignments.join(",")} WHERE id=? AND venue_id=?`, values); } return deps.result(res, deps.cleanRow((await deps.query("SELECT * FROM mantapa_slots WHERE id=? AND venue_id=?", [params.data.id, venueId]))[0])); }));
  router.delete("/management/slots/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); if (!params.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Invalid slot id", params.error.flatten().fieldErrors); const changed = await deps.execute("UPDATE mantapa_slots SET active=0 WHERE id=? AND venue_id=?", [params.data.id, venueIdOf(auth)]); if (!affectedRows(changed)) return deps.fail(res, 404, "NOT_FOUND", "Slot not found"); return deps.result(res, { ok: true }); }));

  router.get("/management/rate-cards", deps.requireAuth, deps.role(...managementRoles), route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; return deps.result(res, cleanManagementRows(deps, await deps.query("SELECT * FROM mantapa_rate_cards WHERE venue_id=? ORDER BY id", [venueIdOf(auth)]))); }));
  router.post("/management/rate-cards", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const parsed = rateCardSchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the rate card fields", parsed.error.flatten().fieldErrors); const venueId = venueIdOf(auth); await ensureHallMappings(deps, venueId, undefined, parsed.data.hallId); if (parsed.data.combinationId) await ensureVenueReference(deps, venueId, "mantapa_hall_combinations", parsed.data.combinationId); if (parsed.data.slotId) await ensureVenueReference(deps, venueId, "mantapa_slots", parsed.data.slotId); const created = await deps.execute("INSERT INTO mantapa_rate_cards(venue_id,label,hall_id,combination_id,slot_id,season,price_paise,gst_rate,source_key) VALUES(?,?,?,?,?,?,?,?,?)", [venueId, parsed.data.label ?? null, parsed.data.hallId ?? null, parsed.data.combinationId ?? null, parsed.data.slotId ?? null, parsed.data.season, parsed.data.pricePaise, parsed.data.gstRate ?? null, parsed.data.sourceKey ?? null]); return deps.result(res, deps.cleanRow((await deps.query("SELECT * FROM mantapa_rate_cards WHERE id=? AND venue_id=?", [insertedId(created), venueId]))[0]), 201); }));
  router.patch("/management/rate-cards/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); const parsed = rateCardPatchSchema.safeParse(req.body); if (!params.success || !parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the rate card fields"); const venueId = venueIdOf(auth); await ensureVenueReference(deps, venueId, "mantapa_rate_cards", params.data.id); if (parsed.data.hallId) await ensureVenueReference(deps, venueId, "mantapa_halls", parsed.data.hallId); if (parsed.data.combinationId) await ensureVenueReference(deps, venueId, "mantapa_hall_combinations", parsed.data.combinationId); if (parsed.data.slotId) await ensureVenueReference(deps, venueId, "mantapa_slots", parsed.data.slotId); if (parsed.data.hallId && parsed.data.combinationId) return deps.fail(res, 400, "VALIDATION_ERROR", "Choose a hall or a hall combination, not both"); const map: Array<[keyof typeof parsed.data, string]> = [["label", "label"], ["hallId", "hall_id"], ["combinationId", "combination_id"], ["slotId", "slot_id"], ["season", "season"], ["pricePaise", "price_paise"], ["gstRate", "gst_rate"], ["sourceKey", "source_key"]]; const assignments: string[] = []; const values: unknown[] = []; for (const [key, column] of map) if (parsed.data[key] !== undefined) { assignments.push(`${column}=?`); values.push(parsed.data[key]); } if (assignments.length) { values.push(params.data.id, venueId); await deps.execute(`UPDATE mantapa_rate_cards SET ${assignments.join(",")} WHERE id=? AND venue_id=?`, values); } return deps.result(res, deps.cleanRow((await deps.query("SELECT * FROM mantapa_rate_cards WHERE id=? AND venue_id=?", [params.data.id, venueId]))[0])); }));
  router.delete("/management/rate-cards/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); if (!params.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Invalid rate card id", params.error.flatten().fieldErrors); const changed = await deps.execute("UPDATE mantapa_rate_cards SET active=0 WHERE id=? AND venue_id=?", [params.data.id, venueIdOf(auth)]); if (!affectedRows(changed)) return deps.fail(res, 404, "NOT_FOUND", "Rate card not found"); return deps.result(res, { ok: true }); }));

  router.get("/management/packages", deps.requireAuth, deps.role(...managementRoles), route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; return deps.result(res, cleanManagementRows(deps, await deps.query("SELECT * FROM mantapa_packages WHERE venue_id=? ORDER BY id", [venueIdOf(auth)]))); }));
  router.post("/management/packages", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const parsed = packageSchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the package fields", parsed.error.flatten().fieldErrors); const venueId = venueIdOf(auth); const created = await deps.execute("INSERT INTO mantapa_packages(venue_id,name,description,items,sac,gst_rate,price_paise,pricing_model) VALUES(?,?,?,?,?,?,?,?)", [venueId, parsed.data.name, parsed.data.description ?? null, json(parsed.data.items ?? []), parsed.data.sac ?? null, parsed.data.gstRate ?? null, parsed.data.pricePaise, parsed.data.pricingModel]); return deps.result(res, deps.cleanRow((await deps.query("SELECT * FROM mantapa_packages WHERE id=? AND venue_id=?", [insertedId(created), venueId]))[0]), 201); }));
  router.patch("/management/packages/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); const parsed = packagePatchSchema.safeParse(req.body); if (!params.success || !parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the package fields"); const venueId = venueIdOf(auth); await ensureVenueReference(deps, venueId, "mantapa_packages", params.data.id); const map: Array<[keyof typeof parsed.data, string]> = [["name", "name"], ["description", "description"], ["items", "items"], ["sac", "sac"], ["gstRate", "gst_rate"], ["pricePaise", "price_paise"], ["pricingModel", "pricing_model"]]; const assignments: string[] = []; const values: unknown[] = []; for (const [key, column] of map) if (parsed.data[key] !== undefined) { assignments.push(`${column}=?`); values.push(key === "items" ? json(parsed.data[key]) : parsed.data[key]); } if (assignments.length) { values.push(params.data.id, venueId); await deps.execute(`UPDATE mantapa_packages SET ${assignments.join(",")} WHERE id=? AND venue_id=?`, values); } return deps.result(res, deps.cleanRow((await deps.query("SELECT * FROM mantapa_packages WHERE id=? AND venue_id=?", [params.data.id, venueId]))[0])); }));
  router.delete("/management/packages/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); if (!params.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Invalid package id", params.error.flatten().fieldErrors); const changed = await deps.execute("UPDATE mantapa_packages SET active=0 WHERE id=? AND venue_id=?", [params.data.id, venueIdOf(auth)]); if (!affectedRows(changed)) return deps.fail(res, 404, "NOT_FOUND", "Package not found"); return deps.result(res, { ok: true }); }));

  router.get("/management/muhurtham", deps.requireAuth, deps.role(...managementRoles), route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; return deps.result(res, cleanManagementRows(deps, await deps.query("SELECT * FROM mantapa_muhurtham_days WHERE venue_id=? ORDER BY event_date", [venueIdOf(auth)]))); }));
  router.post("/management/muhurtham", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const parsed = muhurthamSchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the muhurtham fields", parsed.error.flatten().fieldErrors); const venueId = venueIdOf(auth); const created = await deps.execute("INSERT INTO mantapa_muhurtham_days(venue_id,event_date,label,source,hold_hours,active) VALUES(?,?,?,?,?,?)", [venueId, parsed.data.eventDate, parsed.data.label, parsed.data.source, parsed.data.holdHours, parsed.data.active ? 1 : 0]); return deps.result(res, deps.cleanRow((await deps.query("SELECT * FROM mantapa_muhurtham_days WHERE id=? AND venue_id=?", [insertedId(created), venueId]))[0]), 201); }));
  router.patch("/management/muhurtham/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); const parsed = muhurthamPatchSchema.safeParse(req.body); if (!params.success || !parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the muhurtham fields"); const venueId = venueIdOf(auth); await ensureVenueReference(deps, venueId, "mantapa_muhurtham_days", params.data.id); const map: Array<[keyof typeof parsed.data, string]> = [["eventDate", "event_date"], ["label", "label"], ["source", "source"], ["holdHours", "hold_hours"], ["active", "active"]]; const assignments: string[] = []; const values: unknown[] = []; for (const [key, column] of map) if (parsed.data[key] !== undefined) { assignments.push(`${column}=?`); values.push(key === "active" ? (parsed.data[key] ? 1 : 0) : parsed.data[key]); } if (assignments.length) { values.push(params.data.id, venueId); await deps.execute(`UPDATE mantapa_muhurtham_days SET ${assignments.join(",")} WHERE id=? AND venue_id=?`, values); } return deps.result(res, deps.cleanRow((await deps.query("SELECT * FROM mantapa_muhurtham_days WHERE id=? AND venue_id=?", [params.data.id, venueId]))[0])); }));
  router.delete("/management/muhurtham/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); if (!params.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Invalid muhurtham id", params.error.flatten().fieldErrors); const changed = await deps.execute("UPDATE mantapa_muhurtham_days SET active=0 WHERE id=? AND venue_id=?", [params.data.id, venueIdOf(auth)]); if (!affectedRows(changed)) return deps.fail(res, 404, "NOT_FOUND", "Muhurtham day not found"); return deps.result(res, { ok: true }); }));

  router.get("/management/policies", deps.requireAuth, deps.role(...managementRoles), route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; return deps.result(res, cleanManagementRows(deps, await deps.query("SELECT * FROM mantapa_policies WHERE venue_id=? ORDER BY id", [venueIdOf(auth)]))); }));
  router.post("/management/policies", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const parsed = policySchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the policy fields", parsed.error.flatten().fieldErrors); const venueId = venueIdOf(auth); const created = await deps.execute("INSERT INTO mantapa_policies(venue_id,name,description,rules,active) VALUES(?,?,?,?,?)", [venueId, parsed.data.name, parsed.data.description ?? null, json(parsed.data.rules), parsed.data.active ? 1 : 0]); return deps.result(res, deps.cleanRow((await deps.query("SELECT * FROM mantapa_policies WHERE id=? AND venue_id=?", [insertedId(created), venueId]))[0]), 201); }));
  router.patch("/management/policies/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); const parsed = policyPatchSchema.safeParse(req.body); if (!params.success || !parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the policy fields"); const venueId = venueIdOf(auth); await ensureVenueReference(deps, venueId, "mantapa_policies", params.data.id); const map: Array<[keyof typeof parsed.data, string]> = [["name", "name"], ["description", "description"], ["rules", "rules"], ["active", "active"]]; const assignments: string[] = []; const values: unknown[] = []; for (const [key, column] of map) if (parsed.data[key] !== undefined) { assignments.push(`${column}=?`); values.push(key === "rules" ? json(parsed.data[key]) : key === "active" ? (parsed.data[key] ? 1 : 0) : parsed.data[key]); } if (assignments.length) { values.push(params.data.id, venueId); await deps.execute(`UPDATE mantapa_policies SET ${assignments.join(",")} WHERE id=? AND venue_id=?`, values); } return deps.result(res, deps.cleanRow((await deps.query("SELECT * FROM mantapa_policies WHERE id=? AND venue_id=?", [params.data.id, venueId]))[0])); }));
  router.delete("/management/policies/:id", deps.requireAuth, configRole, route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); if (!params.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Invalid policy id", params.error.flatten().fieldErrors); const changed = await deps.execute("UPDATE mantapa_policies SET active=0 WHERE id=? AND venue_id=?", [params.data.id, venueIdOf(auth)]); if (!affectedRows(changed)) return deps.fail(res, 404, "NOT_FOUND", "Policy not found"); return deps.result(res, { ok: true }); }));
}

function registerTeamAndPrivacyRoutes(router: Router, deps: ManagementDeps): void {
  router.get("/management/team", deps.requireAuth, deps.role("owner", "manager"), route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const rows = await deps.query("SELECT m.id,m.user_id,m.venue_id,m.role,m.created_at,u.name,u.email FROM mantapa_memberships m JOIN users u ON u.id=m.user_id WHERE m.venue_id=? ORDER BY m.id", [venueIdOf(auth)]); return deps.result(res, cleanManagementRows(deps, rows)); }));
  router.post("/management/team/invite", deps.requireAuth, deps.role("owner"), route(async (req, res) => {
    const auth = deps.requireVenue(req, res); if (!auth) return; const parsed = inviteSchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the invitation fields", parsed.error.flatten().fieldErrors);
    const venueId = venueIdOf(auth); const email = parsed.data.email.toLowerCase(); const existing = await deps.query("SELECT id FROM users WHERE email=? LIMIT 1", [email]); if (existing[0]) return deps.fail(res, 409, "INVITE_EMAIL_EXISTS", "An account already exists for this email");
    const token = crypto.randomBytes(32).toString("hex"); const created = await deps.execute("INSERT INTO mantapa_invites(venue_id,email,name,role,token_hash,expires_at,invited_by) VALUES(?,?,?,?,?,DATE_ADD(NOW(),INTERVAL 7 DAY),?)", [venueId, email, parsed.data.name, parsed.data.role, crypto.createHash("sha256").update(token).digest("hex"), auth.userId]);
    await deps.execute("INSERT INTO mantapa_outbox(venue_id,channel,kind,recipient,payload,consent_required,status,idempotency_key,available_at) VALUES(?, 'simulator','team_invite',?,?,0,'queued',?,NOW())", [venueId, email, json({ inviteId: insertedId(created), role: parsed.data.role, name: parsed.data.name }), `team-invite:${insertedId(created)}`]);
    return deps.result(res, { inviteId: insertedId(created), email, role: parsed.data.role, expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(), ...(process.env.DEMO_MODE === "false" ? {} : { demoLink: `/invite/${token}`, demoNotice: "Demo mode: this link would be emailed." }) }, 201);
  }));
  router.get("/invite/:token", route(async (req, res) => { const parsed = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).strict().safeParse(req.params); if (!parsed.success) return deps.fail(res, 404, "INVITE_INVALID", "Invite link is invalid or expired"); const token = parsed.data.token; const rows = await deps.query("SELECT id,email,name,role,venue_id,expires_at FROM mantapa_invites WHERE token_hash=? AND accepted_at IS NULL AND expires_at>NOW() LIMIT 1", [crypto.createHash("sha256").update(token).digest("hex")]); if (!rows[0]) return deps.fail(res, 404, "INVITE_INVALID", "Invite link is invalid or expired"); return deps.result(res, { invite: deps.cleanRow(rows[0]) }); }));
  router.post("/auth/accept-invite", route(async (req, res) => {
    const parsed = acceptInviteSchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the invitation fields", parsed.error.flatten().fieldErrors);
    const tokenHash = crypto.createHash("sha256").update(parsed.data.token).digest("hex"); const inviteRows = await deps.query("SELECT * FROM mantapa_invites WHERE token_hash=? AND accepted_at IS NULL AND expires_at>NOW() LIMIT 1", [tokenHash]); const invite = inviteRows[0]; if (!invite) return deps.fail(res, 400, "INVITE_INVALID", "Invite link is invalid or expired");
    const email = String(invite.email).toLowerCase(); const passwordError = validateManagementPassword(parsed.data.password, { demoMode: process.env.DEMO_MODE !== "false", fictionalEmail: email.endsWith(".demo") }); if (passwordError) return deps.fail(res, 400, "PASSWORD_POLICY", passwordError);
    if ((await deps.query("SELECT id FROM users WHERE email=? LIMIT 1", [email]))[0]) return deps.fail(res, 409, "INVITE_EMAIL_EXISTS", "This invite cannot replace an existing account");
    const passwordHash = await bcrypt.hash(parsed.data.password, 12); const created = await deps.tx(async connection => {
      const locked = await rowsFromConnection(connection, "SELECT * FROM mantapa_invites WHERE id=? AND accepted_at IS NULL AND expires_at>NOW() LIMIT 1 FOR UPDATE", [invite.id]);
      if (!locked[0]) throw conflict("INVITE_USED", "Invite link is invalid, expired, or already used");
      const [userResult] = await connection.query("INSERT INTO users(openId,name,email,loginMethod,role,password_hash,failed_logins) VALUES(?,?,?,?,?,?,0)", [email, parsed.data.name ?? invite.name, email, "password", "user", passwordHash]);
      const userId = insertedId(userResult as ManagementResult); await connection.query("INSERT INTO mantapa_memberships(user_id,venue_id,role) VALUES(?,?,?)", [userId, invite.venue_id, invite.role]); await connection.query("UPDATE mantapa_invites SET accepted_at=NOW() WHERE id=? AND accepted_at IS NULL", [invite.id]); return { userId, venueId: numberId(invite.venue_id), role: String(invite.role) };
    });
    return deps.result(res, { accepted: true, user: created, message: "Invite accepted. Sign in with your new password." }, 201);
  }));

  router.post("/auth/step-up", deps.requireAuth, route(async (req, res) => {
    const auth = deps.getAuth(req); const parsed = stepUpSchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Current password is required", parsed.error.flatten().fieldErrors); const emailRows = await deps.query("SELECT password_hash FROM users WHERE id=? LIMIT 1", [auth.userId]); const valid = emailRows[0] && await bcrypt.compare(parsed.data.currentPassword, String(emailRows[0].password_hash ?? "")); if (!valid) return deps.fail(res, 401, "INVALID_CREDENTIALS", "Current password is incorrect"); const session = cookieToken(req); if (!session || !auth.venueId) return deps.fail(res, 403, "VENUE_REQUIRED", "A venue workspace is required"); const action = parsed.data.action ?? "general"; const token = crypto.randomBytes(32).toString("hex"); await deps.execute("INSERT INTO mantapa_step_up_authorizations(venue_id,user_id,session_token_hash,token_hash,action,expires_at) VALUES(?,?,?,?,?,DATE_ADD(NOW(),INTERVAL 10 MINUTE))", [auth.venueId, auth.userId, crypto.createHash("sha256").update(session).digest("hex"), crypto.createHash("sha256").update(token).digest("hex"), action]); return deps.result(res, { token, action, expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString() });
  }));

  router.post("/management/privacy/export", deps.requireAuth, deps.role("owner", "manager", "accountant"), route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const parsed = privacySchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "CONSENT_REQUIRED", "Explicit consent is required for a privacy export", parsed.error.flatten().fieldErrors); const venueId = venueIdOf(auth); await assertStepUp(deps, req, venueId, "privacy.export"); const request = await deps.execute("INSERT INTO mantapa_privacy_requests(venue_id,user_id,request_type,consent_given,reason,status,data) VALUES(?,?, 'export',1,?,'ready',?)", [venueId, auth.userId, parsed.data.reason ?? null, json({ user: { id: auth.userId, email: auth.email, name: auth.name, role: auth.role }, venueId })]); return deps.result(res, { requestId: insertedId(request), status: "ready", data: { user: { id: auth.userId, email: auth.email, name: auth.name, role: auth.role }, venueId } }, 201); }));
  router.post("/management/privacy/deletion-request", deps.requireAuth, deps.role("owner", "manager"), route(async (req, res) => { const auth = deps.requireVenue(req, res); if (!auth) return; const parsed = privacySchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "CONSENT_REQUIRED", "Explicit consent is required for a deletion request", parsed.error.flatten().fieldErrors); const venueId = venueIdOf(auth); await assertStepUp(deps, req, venueId, "privacy.delete"); const request = await deps.execute("INSERT INTO mantapa_privacy_requests(venue_id,user_id,request_type,consent_given,reason,status,data) VALUES(?,?, 'deletion',1,?,'requested',?)", [venueId, auth.userId, parsed.data.reason ?? null, json({ retained: ["payments", "documents", "audit_log"], note: "Money and statutory documents are retained; no hard delete is performed." })]); return deps.result(res, { requestId: insertedId(request), status: "requested", retained: ["payments", "documents", "audit_log"] }, 201); }));
}

/** Registers management before legacy routes; legacy quote handlers remain responsible for persistence. */
export function registerManagementRoutes(router: Router, deps: ManagementDeps): Router {
  router.use(securityMiddleware);
  registerCrudRoutes(router, deps);
  registerTeamAndPrivacyRoutes(router, deps);

  router.post("/quotes", deps.requireAuth, deps.role("owner", "manager", "front desk"), route(async (req, res, next) => {
    const auth = deps.requireVenue(req, res); if (!auth) return;
    const parsed = quoteInputSchema.safeParse(req.body); if (!parsed.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Check the quote fields", parsed.error.flatten().fieldErrors);
    const input = parsed.data as QuoteInput; const rateCards = await configuredRateCards(deps, venueIdOf(auth), input.rateCardIds ?? []); const packages = await configuredPackages(deps, venueIdOf(auth), input.packageIds ?? []);
    req.body = { ...input, lines: deriveConfiguredQuoteLines(input, rateCards, packages) }; delete req.body.rateCardIds; delete req.body.packageIds;
    return next();
  }));
  router.post("/quotes/:id/send", deps.requireAuth, deps.role("owner", "manager", "front desk"), route(async (req, res, next) => {
    const auth = deps.requireVenue(req, res); if (!auth) return; const params = idSchema.safeParse(req.params); if (!params.success) return deps.fail(res, 400, "VALIDATION_ERROR", "Invalid quote id", params.error.flatten().fieldErrors);
    const quote = (await deps.query("SELECT q.id,q.discount_paise,q.subtotal_paise,q.status,q.approved_by,v.settings FROM mantapa_quotes q JOIN mantapa_venues v ON v.id=q.venue_id WHERE q.id=? AND q.venue_id=? LIMIT 1", [params.data.id, venueIdOf(auth)]))[0]; if (!quote) return deps.fail(res, 404, "NOT_FOUND", "Quote not found");
    const settings = parseJson(quote.settings); const limit = Number(settings.discountLimitPercent ?? 5); const subtotal = Number(quote.subtotal_paise ?? 0); const discount = Number(quote.discount_paise ?? 0); const percent = subtotal > 0 ? discount / subtotal * 100 : 0;
    if (percent > limit && String(quote.status) !== "approved" && !quote.approved_by) return deps.fail(res, 409, "DISCOUNT_APPROVAL_REQUIRED", "A manager must approve this discount before it can be sent", { discountPercent: percent, limitPercent: limit });
    return next();
  }));
  return router;
}

export function managementErrorHandler(deps: ManagementDeps): ErrorRequestHandler {
  return (error: unknown, _req: Request, res: Response, _next: NextFunction) => { const parsed = parseManagementError(error); return deps.fail(res, parsed.status, parsed.code, parsed.message, parsed.fields); };
}
