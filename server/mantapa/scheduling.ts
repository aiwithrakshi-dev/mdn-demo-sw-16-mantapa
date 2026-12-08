/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Scheduling is deliberately independent of index.ts. The host wires the exported
 * functions into its existing router and database lifecycle; this file never
 * creates a server, resets data, calls WhatsApp, or requires an external key.
 */

import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { Router, Request, Response, NextFunction } from "express";
import {
  Pool,
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise";
import { z } from "zod";

export type SchedulingRow = RowDataPacket & Record<string, unknown>;
export type SchedulingAuth = {
  userId?: number;
  venueId?: number | null;
  role?: string;
} & Record<string, unknown>;

type QueryResult = SchedulingRow[];
type ExecuteResult = ResultSetHeader & Record<string, unknown>;
type QueryFn = (sql: string, params?: unknown[]) => Promise<QueryResult>;
type ExecuteFn = (sql: string, params?: unknown[]) => Promise<ExecuteResult>;
type TxFn = <T>(work: (connection: PoolConnection) => Promise<T>) => Promise<T>;

type SchedulingDb = { query: QueryFn; execute: ExecuteFn; tx: TxFn };

export type SchedulingDeps = {
  query: QueryFn;
  execute: ExecuteFn;
  tx: TxFn;
  requireAuth: (req: Request, res: Response, next: NextFunction) => unknown;
  role: (
    ...roles: string[]
  ) => (req: Request, res: Response, next: NextFunction) => unknown;
  getAuth: (req: Request) => SchedulingAuth;
  requireVenue: (req: Request, res: Response) => SchedulingAuth | null;
  result: (res: Response, value: unknown, status?: number) => unknown;
  fail: (
    res: Response,
    status: number,
    code: string,
    message: string,
    fields?: unknown
  ) => unknown;
  cleanRow: (row: SchedulingRow) => Record<string, unknown>;
};
export type SchedulingDbDeps = Pick<SchedulingDeps, "query" | "execute" | "tx">;

// The server is bundled to dist/index.js for production. Resolve migrations from
// the project root, where the Docker build copies the checked-in SQL files, rather
// than beside the bundled entrypoint (dist/003_scheduling.sql does not exist).
const migrationPath = path.join(
  process.cwd(),
  "server",
  "mantapa",
  "003_scheduling.sql"
);
const workerId = `mantapa-scheduler-${process.pid}-${crypto.randomBytes(5).toString("hex")}`;
const recurringTypes = [
  "hold_expiry",
  "hold_reminders",
  "waitlist_timeout",
  "outbox_simulator",
] as const;
let residentTimer: NodeJS.Timeout | null = null;

const waitlistInput = z.object({
  enquiryId: z.coerce.number().int().positive(),
  hallId: z.coerce.number().int().positive(),
  slotId: z.coerce.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
const waitlistResponseInput = z.object({
  response: z.enum(["accepted", "declined"]),
});
const runInput = z.object({ jobType: z.enum([...recurringTypes]).optional() });

const json = (value: unknown) => JSON.stringify(value ?? {});
const parseJson = (value: unknown): Record<string, unknown> => {
  if (value && typeof value === "object")
    return value as Record<string, unknown>;
  if (typeof value !== "string") return {};
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return {};
  }
};
const rowId = (row: SchedulingRow | undefined) =>
  row?.id == null ? null : Number(row.id);
const affected = (value: ExecuteResult | undefined) =>
  Number(value?.affectedRows ?? 0);
const insertId = (value: ExecuteResult | undefined) =>
  Number(value?.insertId ?? 0);
const rowsFrom = async (
  query: (sql: string, params?: unknown[]) => Promise<unknown>,
  sql: string,
  params: unknown[] = []
): Promise<SchedulingRow[]> => {
  const raw = (await query(sql, params)) as unknown;
  if (Array.isArray(raw) && Array.isArray(raw[0]))
    return raw[0] as SchedulingRow[];
  return Array.isArray(raw) ? (raw as SchedulingRow[]) : [];
};

/** Pure business helpers kept small so they can be tested without a database. */
export function calculateHoldExpiry(start: Date, holdHours: number): Date {
  if (!Number.isFinite(holdHours) || holdHours <= 0)
    throw new Error("holdHours must be positive");
  return new Date(start.getTime() + holdHours * 60 * 60 * 1000);
}
export function waitlistOfferDeadline(offeredAt: Date): Date {
  return new Date(offeredAt.getTime() + 12 * 60 * 60 * 1000);
}
function timeMinutes(value: unknown): number {
  const match = String(value ?? "").match(/^(\d{1,2}):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) / 1 : 0;
}
export function bufferedIntervalsOverlap(
  candidateStart: string,
  candidateEnd: string,
  candidateSetup: number,
  candidateCleanup: number,
  existingStart: string,
  existingEnd: string,
  existingSetup: number,
  existingCleanup: number
): boolean {
  return (
    timeMinutes(existingStart) - existingSetup <
      timeMinutes(candidateEnd) + candidateCleanup &&
    timeMinutes(existingEnd) + existingCleanup >
      timeMinutes(candidateStart) - candidateSetup
  );
}
export function compareWaitlistOrder(
  a: { position: number; id: number },
  b: { position: number; id: number }
): number {
  return a.position - b.position || a.id - b.id;
}
export function activeOccupancyMatchesHold(
  occupancy: {
    venue_id?: unknown;
    holder_id?: unknown;
    active_key?: unknown;
    kind?: unknown;
    status?: unknown;
  },
  hold: { venueId: number; holdId: number; activeKey: string }
): boolean {
  return (
    Number(occupancy.venue_id) === hold.venueId &&
    Number(occupancy.holder_id) === hold.holdId &&
    occupancy.active_key === hold.activeKey &&
    occupancy.kind === "hold" &&
    occupancy.status === "active"
  );
}
export function reminderIdempotencyKey(
  holdId: number,
  hoursBeforeExpiry: 24 | 1
): string {
  return `hold:${holdId}:reminder:${hoursBeforeExpiry}h`;
}

async function poolQuery(
  pool: Pool,
  sql: string,
  params: unknown[] = []
): Promise<SchedulingRow[]> {
  const [rows] = await pool.query<RowDataPacket[]>(sql, params as any);
  return rows as SchedulingRow[];
}
async function poolExecute(
  pool: Pool,
  sql: string,
  params: unknown[] = []
): Promise<ExecuteResult> {
  const [value] = await pool.query<ResultSetHeader>(sql, params as any);
  return value as ExecuteResult;
}
async function poolTx<T>(
  pool: Pool,
  work: (connection: PoolConnection) => Promise<T>
): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const value = await work(connection);
    await connection.commit();
    return value;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
function dbFromPool(pool: Pool): SchedulingDb {
  return {
    query: (sql, params) => poolQuery(pool, sql, params),
    execute: (sql, params) => poolExecute(pool, sql, params),
    tx: work => poolTx(pool, work),
  };
}

/** Applies only additive, IF-NOT-EXISTS scheduling objects. It is safe on every boot. */
export async function prepareScheduling(pool: Pool): Promise<void> {
  const sql = await fs.readFile(migrationPath, "utf8");
  for (const statement of sql
    .replace(/^\s*--.*$/gm, "")
    .split(";")
    .map(value => value.trim())
    .filter(Boolean))
    await poolExecute(pool, statement);
}

function schedulingKey(
  type: string,
  bucket = Math.floor(Date.now() / 60_000)
): string {
  return `scheduler:${type}:${bucket}`;
}
async function enqueueRecurringJobs(db: SchedulingDb): Promise<void> {
  const bucket = Math.floor(Date.now() / 60_000);
  for (const type of recurringTypes) {
    await db.execute(
      "INSERT INTO mantapa_jobs(venue_id,job_type,idempotency_key,payload,status,available_at) VALUES(NULL,?,?,?,'queued',NOW()) ON DUPLICATE KEY UPDATE id=id",
      [type, schedulingKey(type, bucket), json({ bucket })]
    );
  }
}
async function enqueueManualJob(
  db: SchedulingDb,
  venueId: number,
  type: (typeof recurringTypes)[number]
): Promise<void> {
  const key = `manual:${type}:${venueId}:${Date.now()}:${crypto.randomBytes(4).toString("hex")}`;
  await db.execute(
    "INSERT INTO mantapa_jobs(venue_id,job_type,idempotency_key,payload,status,available_at) VALUES(?,?,?,?, 'queued', NOW())",
    [venueId, type, key, json({ manual: true })]
  );
}

async function audit(
  connection: PoolConnection,
  venueId: number | null,
  userId: number | null,
  action: string,
  entityType: string,
  entityId: number | null,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  await connection.query(
    "INSERT INTO mantapa_audit_log(venue_id,user_id,action,entity_type,entity_id,metadata) VALUES(?,?,?,?,?,?)",
    [venueId, userId, action, entityType, entityId, json(metadata)]
  );
}
async function hasConsent(
  db: SchedulingDb | PoolConnection,
  venueId: number,
  enquiryId: number
): Promise<boolean> {
  const rows = await rowsFrom(
    (sql, params) => db.query(sql, params) as any,
    "SELECT id FROM mantapa_consents WHERE venue_id=? AND enquiry_id=? AND channel='whatsapp' AND revoked_at IS NULL LIMIT 1",
    [venueId, enquiryId]
  );
  return Boolean(rows[0]);
}
async function componentHallIds(
  connection: PoolConnection,
  venueId: number,
  hallId: number
): Promise<number[]> {
  // Keep this mapping identical to the main hold path: a hall in any active
  // combination conservatively reserves every hall in each such combination.
  const rows = await rowsFrom(
    (sql, params) => connection.query(sql, params) as any,
    "SELECT ch.hall_id FROM mantapa_combination_halls ch JOIN mantapa_hall_combinations c ON c.id=ch.combination_id AND c.venue_id=? AND c.active=1 WHERE ch.combination_id IN (SELECT combination_id FROM mantapa_combination_halls WHERE hall_id=?) ORDER BY ch.hall_id",
    [venueId, hallId]
  );
  return [
    ...new Set([
      hallId,
      ...rows.map(row => Number(row.hall_id)).filter(Number.isSafeInteger),
    ]),
  ].sort((a, b) => a - b);
}
async function lockHallRows(
  connection: PoolConnection,
  venueId: number,
  hallIds: number[]
): Promise<void> {
  const sorted = [...new Set(hallIds)].sort((a, b) => a - b);
  if (!sorted.length)
    throw Object.assign(new Error("At least one hall is required"), {
      status: 404,
      appCode: "NOT_FOUND",
    });
  const placeholders = sorted.map(() => "?").join(",");
  const rows = await rowsFrom(
    (sql, params) => connection.query(sql, params) as any,
    `SELECT id FROM mantapa_halls WHERE venue_id=? AND id IN (${placeholders}) ORDER BY id FOR UPDATE`,
    [venueId, ...sorted]
  );
  if (rows.length !== sorted.length)
    throw Object.assign(new Error("Hall does not belong to this venue"), {
      status: 404,
      appCode: "NOT_FOUND",
    });
}
async function slotResources(
  connection: PoolConnection,
  venueId: number,
  slotId: number
): Promise<SchedulingRow | null> {
  const rows = await rowsFrom(
    (sql, params) => connection.query(sql, params) as any,
    "SELECT id,starts_at,ends_at,COALESCE(setup_buffer_minutes,0) setup_buffer_minutes,COALESCE(cleanup_buffer_minutes,0) cleanup_buffer_minutes FROM mantapa_slots WHERE id=? AND venue_id=? AND active=1 LIMIT 1",
    [slotId, venueId]
  );
  return rows[0] ?? null;
}
async function offerNext(
  connection: PoolConnection,
  venueId: number,
  hallId: number,
  slotId: number,
  eventDate: string
): Promise<SchedulingRow | null> {
  const componentHalls = await componentHallIds(connection, venueId, hallId);
  await lockHallRows(connection, venueId, componentHalls);
  const slot = await slotResources(connection, venueId, slotId);
  if (!slot) return null;
  const placeholders = componentHalls.map(() => "?").join(",");
  const conflicts = await rowsFrom(
    (sql, params) => connection.query(sql, params) as any,
    `SELECT o.id,o.kind,o.holder_id,o.holder_stage FROM mantapa_occupancies o JOIN mantapa_slots s ON s.id=o.slot_id AND s.venue_id=o.venue_id LEFT JOIN mantapa_holds h ON h.id=o.holder_id AND h.venue_id=o.venue_id AND o.kind='hold' WHERE o.venue_id=? AND o.hall_id IN (${placeholders}) AND o.event_date=? AND o.status='active' AND (o.kind<>'hold' OR (h.id=o.holder_id AND h.venue_id=o.venue_id AND h.status='active' AND h.expires_at>NOW())) AND TIME_TO_SEC(s.starts_at)-COALESCE(s.setup_buffer_minutes,0)*60 < TIME_TO_SEC(?) + ?*60 AND TIME_TO_SEC(s.ends_at)+COALESCE(s.cleanup_buffer_minutes,0)*60 > TIME_TO_SEC(?) - ?*60 FOR UPDATE`,
    [
      venueId,
      ...componentHalls,
      eventDate,
      slot.ends_at,
      Number(slot.cleanup_buffer_minutes),
      slot.starts_at,
      Number(slot.setup_buffer_minutes),
    ]
  );
  if (conflicts[0]) return null;
  // Keep the row lock query single-table. The managed MySQL-compatible runtime
  // rejects joined SELECT ... FOR UPDATE SKIP LOCKED queries when the joined
  // table's key is not part of the projected lock schema. The hall locks above
  // still serialize competing offers; this query locks only the queue row, then
  // reads the display/contact fields separately.
  const entries = await rowsFrom(
    (sql, params) => connection.query(sql, params) as any,
    "SELECT w.* FROM mantapa_waitlist_entries w WHERE w.venue_id=? AND w.hall_id=? AND w.slot_id=? AND w.event_date=? AND w.status='queued' ORDER BY w.position,w.id LIMIT 1 FOR UPDATE SKIP LOCKED",
    [venueId, hallId, slotId, eventDate]
  );
  const entry = entries[0];
  if (!entry) return null;
  const enquiryRows = await rowsFrom(
    (sql, params) => connection.query(sql, params) as any,
    "SELECT name,phone FROM mantapa_enquiries WHERE id=? AND venue_id=? LIMIT 1",
    [entry.enquiry_id, venueId]
  );
  const enquiry = enquiryRows[0] ?? {};
  entry.name = enquiry.name;
  entry.phone = enquiry.phone;
  const updated = await connection.query<ResultSetHeader>(
    "UPDATE mantapa_waitlist_entries SET status='offered',response='pending',offered_at=NOW(),offer_expires_at=DATE_ADD(NOW(),INTERVAL 12 HOUR) WHERE id=? AND venue_id=? AND status='queued'",
    [entry.id, venueId]
  );
  if (!updated[0].affectedRows) return null;
  const consent = await hasConsent(
    connection,
    venueId,
    Number(entry.enquiry_id)
  );
  if (consent) {
    await connection.query(
      "INSERT INTO mantapa_outbox(venue_id,enquiry_id,channel,kind,recipient,payload,consent_required,status,idempotency_key,available_at) VALUES(?,?, 'simulator','waitlist_offer',?,?,1,'queued',?,NOW()) ON DUPLICATE KEY UPDATE id=id",
      [
        venueId,
        entry.enquiry_id,
        entry.phone ?? null,
        json({
          waitlistEntryId: Number(entry.id),
          date: eventDate,
          hallId,
          slotId,
          responseDeadlineHours: 12,
        }),
        `waitlist:${Number(entry.id)}:offer`,
      ]
    );
  }
  return entry;
}

async function releaseExpiredHold(
  connection: PoolConnection,
  hold: SchedulingRow
): Promise<number[]> {
  const rows = await rowsFrom(
    (sql, params) => connection.query(sql, params) as any,
    "SELECT o.id,o.hall_id,o.active_key FROM mantapa_occupancies o JOIN mantapa_holds h ON h.id=o.holder_id AND h.venue_id=o.venue_id WHERE h.id=? AND h.venue_id=? AND h.status='active' AND h.expires_at<=NOW() AND o.venue_id=h.venue_id AND o.holder_id=h.id AND o.kind='hold' AND o.status='active' ORDER BY o.id FOR UPDATE",
    [hold.id, hold.venue_id]
  );
  const changed = await connection.query<ResultSetHeader>(
    "UPDATE mantapa_holds SET status='expired',updated_at=NOW() WHERE id=? AND venue_id=? AND status='active' AND expires_at<=NOW()",
    [hold.id, hold.venue_id]
  );
  if (!changed[0].affectedRows) return [];
  const released: number[] = [];
  for (const row of rows) {
    const result = await connection.query<ResultSetHeader>(
      "UPDATE mantapa_occupancies SET status='expired',active_key=NULL,updated_at=NOW() WHERE id=? AND venue_id=? AND holder_id=? AND active_key <=> ? AND kind='hold' AND status='active'",
      [row.id, hold.venue_id, hold.id, row.active_key]
    );
    if (result[0].affectedRows) released.push(Number(row.hall_id));
  }
  return [...new Set(released)].sort((a, b) => a - b);
}

async function expireExpiredHoldsForComponents(
  connection: PoolConnection,
  venueId: number,
  hallIds: number[],
  eventDate: string
): Promise<number> {
  const sorted = [...new Set(hallIds)].sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const placeholders = sorted.map(() => "?").join(",");
  const holds = await rowsFrom(
    (sql, params) => connection.query(sql, params) as any,
    `SELECT h.* FROM mantapa_holds h WHERE h.venue_id=? AND h.status='active' AND h.expires_at<=NOW() AND EXISTS (SELECT 1 FROM mantapa_occupancies o WHERE o.venue_id=h.venue_id AND o.holder_id=h.id AND o.kind='hold' AND o.status='active' AND o.hall_id IN (${placeholders}) AND o.event_date=?) ORDER BY h.id LIMIT 200 FOR UPDATE SKIP LOCKED`,
    [venueId, ...sorted, eventDate]
  );
  let count = 0;
  for (const hold of holds) {
    const released = await releaseExpiredHold(connection, hold);
    for (const releasedHallId of released)
      await offerNext(
        connection,
        venueId,
        releasedHallId,
        Number(hold.slot_id),
        String(hold.event_date).slice(0, 10)
      );
    if (released.length) count += 1;
  }
  return count;
}

async function expireOneHold(
  db: SchedulingDb,
  venueId?: number
): Promise<boolean> {
  return db.tx(async connection => {
    const where = venueId == null ? "" : " AND h.venue_id=?";
    const params = venueId == null ? [] : [venueId];
    const candidates = await rowsFrom(
      (sql, values) => connection.query(sql, values) as any,
      `SELECT h.* FROM mantapa_holds h WHERE h.status='active' AND h.expires_at<=NOW()${where} ORDER BY h.id LIMIT 1`,
      params
    );
    const candidate = candidates[0];
    if (!candidate) return false;
    const occupiedHalls = await rowsFrom(
      (sql, values) => connection.query(sql, values) as any,
      "SELECT o.hall_id FROM mantapa_occupancies o WHERE o.venue_id=? AND o.holder_id=? AND o.kind='hold' AND o.status='active' ORDER BY o.hall_id",
      [candidate.venue_id, candidate.id]
    );
    const components = await componentHallIds(
      connection,
      Number(candidate.venue_id),
      Number(candidate.hall_id)
    );
    await lockHallRows(connection, Number(candidate.venue_id), [
      ...components,
      ...occupiedHalls.map(row => Number(row.hall_id)),
    ]);
    const holds = await rowsFrom(
      (sql, values) => connection.query(sql, values) as any,
      "SELECT h.* FROM mantapa_holds h WHERE h.id=? AND h.venue_id=? AND h.status='active' AND h.expires_at<=NOW() LIMIT 1 FOR UPDATE SKIP LOCKED",
      [candidate.id, candidate.venue_id]
    );
    const hold = holds[0];
    if (!hold) return false;
    const released = await releaseExpiredHold(connection, hold);
    for (const releasedHallId of released)
      await offerNext(
        connection,
        Number(hold.venue_id),
        releasedHallId,
        Number(hold.slot_id),
        String(hold.event_date).slice(0, 10)
      );
    await audit(
      connection,
      Number(hold.venue_id),
      null,
      "hold.expired",
      "hold",
      Number(hold.id),
      {
        hallId: Number(hold.hall_id),
        slotId: Number(hold.slot_id),
        eventDate: String(hold.event_date).slice(0, 10),
      }
    );
    return true;
  });
}
async function expireDueHolds(
  db: SchedulingDb,
  venueId?: number
): Promise<number> {
  let count = 0;
  while (count < 200 && (await expireOneHold(db, venueId))) count += 1;
  return count;
}
/** The router/API integration point for read-triggered or explicit venue expiry. */
export async function expireVenueHolds(
  deps: SchedulingDbDeps,
  venueId: number
): Promise<number> {
  const scopedVenueId = Number(venueId);
  if (!Number.isSafeInteger(scopedVenueId) || scopedVenueId <= 0) return 0;
  return expireDueHolds(scopedDb(deps), scopedVenueId);
}

async function expireOneOffer(db: SchedulingDb): Promise<boolean> {
  return db.tx(async connection => {
    const candidates = await rowsFrom(
      (sql, params) => connection.query(sql, params) as any,
      "SELECT * FROM mantapa_waitlist_entries WHERE status='offered' AND offer_expires_at<=NOW() ORDER BY offer_expires_at,id LIMIT 1"
    );
    const candidate = candidates[0];
    if (!candidate) return false;
    const components = await componentHallIds(
      connection,
      Number(candidate.venue_id),
      Number(candidate.hall_id)
    );
    await lockHallRows(connection, Number(candidate.venue_id), components);
    const entries = await rowsFrom(
      (sql, params) => connection.query(sql, params) as any,
      "SELECT * FROM mantapa_waitlist_entries WHERE id=? AND venue_id=? AND status='offered' AND offer_expires_at<=NOW() LIMIT 1 FOR UPDATE SKIP LOCKED",
      [candidate.id, candidate.venue_id]
    );
    const entry = entries[0];
    if (!entry) return false;
    const changed = await connection.query<ResultSetHeader>(
      "UPDATE mantapa_waitlist_entries SET status='expired',response='expired' WHERE id=? AND status='offered' AND offer_expires_at<=NOW()",
      [entry.id]
    );
    if (!changed[0].affectedRows) return false;
    await offerNext(
      connection,
      Number(entry.venue_id),
      Number(entry.hall_id),
      Number(entry.slot_id),
      String(entry.event_date).slice(0, 10)
    );
    await audit(
      connection,
      Number(entry.venue_id),
      null,
      "waitlist.offer_expired",
      "waitlist_entry",
      Number(entry.id)
    );
    return true;
  });
}
async function expireOffers(db: SchedulingDb): Promise<number> {
  let count = 0;
  while (count < 200 && (await expireOneOffer(db))) count += 1;
  return count;
}

async function enqueueReminder(
  db: SchedulingDb,
  hold: SchedulingRow,
  hoursBeforeExpiry: 24 | 1
): Promise<void> {
  const venueId = Number(hold.venue_id);
  const enquiryId = Number(hold.enquiry_id);
  if (!(await hasConsent(db, venueId, enquiryId))) return;
  const key = reminderIdempotencyKey(Number(hold.id), hoursBeforeExpiry);
  await db.execute(
    "INSERT INTO mantapa_outbox(venue_id,enquiry_id,channel,kind,recipient,payload,consent_required,status,idempotency_key,available_at) SELECT h.venue_id,h.enquiry_id,'simulator','hold_reminder',e.phone,?,1,'queued',?,NOW() FROM mantapa_holds h JOIN mantapa_enquiries e ON e.id=h.enquiry_id WHERE h.id=? AND h.status='active' AND EXISTS (SELECT 1 FROM mantapa_consents c WHERE c.venue_id=h.venue_id AND c.enquiry_id=h.enquiry_id AND c.channel='whatsapp' AND c.revoked_at IS NULL) ON DUPLICATE KEY UPDATE id=id",
    [
      json({
        holdId: Number(hold.id),
        hoursBeforeExpiry,
        expiresAt: hold.expires_at,
      }),
      key,
      hold.id,
    ]
  );
}
async function enqueueDueReminders(db: SchedulingDb): Promise<number> {
  const holds = await db.query(
    "SELECT h.* FROM mantapa_holds h WHERE h.status='active' AND h.expires_at>NOW() AND h.expires_at<=DATE_ADD(NOW(),INTERVAL 24 HOUR) ORDER BY h.expires_at LIMIT 500"
  );
  let count = 0;
  const now = Date.now();
  for (const hold of holds) {
    const expiry = new Date(String(hold.expires_at)).getTime();
    for (const hours of [24, 1] as const) {
      if (now >= expiry - hours * 60 * 60 * 1000) {
        await enqueueReminder(db, hold, hours);
        count += 1;
      }
    }
  }
  return count;
}

async function processSimulatorOutbox(db: SchedulingDb): Promise<number> {
  let count = 0;
  for (;;) {
    const processed = await db.tx(async connection => {
      const rows = await rowsFrom(
        (sql, params) => connection.query(sql, params) as any,
        "SELECT o.* FROM mantapa_outbox o WHERE o.status='queued' AND o.channel='simulator' AND o.available_at<=NOW() ORDER BY o.id LIMIT 1 FOR UPDATE SKIP LOCKED"
      );
      const item = rows[0];
      if (!item) return false;
      const consent = await hasConsent(
        connection,
        Number(item.venue_id),
        Number(item.enquiry_id)
      );
      if (!consent) {
        await connection.query(
          "UPDATE mantapa_outbox SET status='skipped',last_error='Consent missing or revoked',updated_at=NOW() WHERE id=? AND status='queued'",
          [item.id]
        );
      } else {
        // Simulator delivery is an internal state transition only; no WhatsApp API or key is touched.
        await connection.query(
          "UPDATE mantapa_outbox SET status='simulated',sent_at=NOW(),updated_at=NOW() WHERE id=? AND status='queued'",
          [item.id]
        );
      }
      return true;
    });
    if (!processed) break;
    count += 1;
    if (count >= 200) break;
  }
  return count;
}

async function claimJob(db: SchedulingDb): Promise<SchedulingRow | null> {
  return db.tx(async connection => {
    const rows = await rowsFrom(
      (sql, params) => connection.query(sql, params) as any,
      // TiDB supports FOR UPDATE SKIP LOCKED; it is required here so two
      // resident workers cannot claim the same queued or expired lease.
      "SELECT j.* FROM mantapa_jobs j WHERE (j.status='queued' AND j.available_at<=NOW()) OR (j.status='running' AND (j.locked_at IS NULL OR j.locked_at<DATE_SUB(NOW(),INTERVAL 10 MINUTE)) AND j.attempts<j.max_attempts) ORDER BY j.available_at,j.id LIMIT 1 FOR UPDATE SKIP LOCKED"
    );
    const job = rows[0];
    if (!job) return null;
    const changed = await connection.query<ResultSetHeader>(
      "UPDATE mantapa_jobs SET status='running',attempts=attempts+1,locked_at=NOW(),locked_by=?,last_error=NULL WHERE id=? AND (status='queued' OR (status='running' AND locked_at<DATE_SUB(NOW(),INTERVAL 10 MINUTE)))",
      [workerId, job.id]
    );
    if (!changed[0].affectedRows) return null;
    await connection.query(
      "INSERT INTO mantapa_job_runs(job_id,venue_id,job_type,status,worker_id,started_at,metadata) VALUES(?,?,?,'running',?,NOW(),?)",
      [
        job.id,
        job.venue_id ?? null,
        job.job_type,
        workerId,
        json({ attempts: Number(job.attempts ?? 0) + 1 }),
      ]
    );
    return job;
  });
}
async function finishJob(
  db: SchedulingDb,
  job: SchedulingRow,
  status: "succeeded" | "failed",
  error?: unknown
): Promise<void> {
  const text =
    error instanceof Error ? error.message : error ? String(error) : null;
  const attemptNumber = Number(job.attempts ?? 0) + 1;
  const retryable =
    status === "failed" && attemptNumber < Number(job.max_attempts ?? 5);
  await db.tx(async connection => {
    const changed = await connection.query<ResultSetHeader>(
      "UPDATE mantapa_jobs SET status=?,locked_at=NULL,locked_by=NULL,last_error=?,available_at=IF(?='queued',DATE_ADD(NOW(),INTERVAL LEAST(300,POW(2,attempts)) SECOND),available_at),updated_at=NOW() WHERE id=? AND locked_by=?",
      [
        retryable ? "queued" : status,
        text,
        retryable ? "queued" : status,
        job.id,
        workerId,
      ]
    );
    // A worker whose ten-minute lease was reclaimed must not close the newer
    // worker's run or overwrite its job state.
    if (changed[0].affectedRows)
      await connection.query(
        "UPDATE mantapa_job_runs SET status=?,finished_at=NOW(),error=? WHERE job_id=? AND worker_id=? AND status='running' ORDER BY id DESC LIMIT 1",
        [status, text, job.id, workerId]
      );
  });
}
async function runJob(db: SchedulingDb, job: SchedulingRow): Promise<void> {
  const type = String(job.job_type);
  if (type === "hold_expiry")
    await expireDueHolds(
      db,
      job.venue_id == null ? undefined : Number(job.venue_id)
    );
  else if (type === "hold_reminders") await enqueueDueReminders(db);
  else if (type === "waitlist_timeout") await expireOffers(db);
  else if (type === "outbox_simulator") await processSimulatorOutbox(db);
  else throw new Error(`Unknown scheduling job: ${type}`);
}
async function runDueJobs(db: SchedulingDb, limit = 20): Promise<number> {
  let count = 0;
  while (count < limit) {
    const job = await claimJob(db);
    if (!job) break;
    try {
      await runJob(db, job);
      await finishJob(db, job, "succeeded");
    } catch (error) {
      await finishJob(db, job, "failed", error);
    }
    count += 1;
  }
  return count;
}
async function schedulerTick(pool: Pool): Promise<void> {
  const db = dbFromPool(pool);
  try {
    await enqueueRecurringJobs(db);
    await runDueJobs(db);
  } catch {
    /* A later tick retries; worker failures are persisted per job. */
  }
}

/** Starts a resident, in-process minutely worker. Calling it twice in one process is harmless. */
export function startScheduling(pool: Pool): NodeJS.Timeout {
  if (residentTimer) return residentTimer;
  void schedulerTick(pool);
  residentTimer = setInterval(() => {
    void schedulerTick(pool);
  }, 60_000);
  residentTimer.unref?.();
  return residentTimer;
}

function scopedDb(deps: SchedulingDbDeps): SchedulingDb {
  return { query: deps.query, execute: deps.execute, tx: deps.tx };
}
function parseQueryNumber(value: unknown): number | undefined {
  const parsed = z.coerce.number().int().positive().safeParse(value);
  return parsed.success ? parsed.data : undefined;
}
function routeError(
  error: unknown,
  res: Response,
  fail: SchedulingDeps["fail"]
): boolean {
  const code = String((error as { code?: unknown })?.code ?? "");
  if (code === "ER_DUP_ENTRY") {
    fail(res, 409, "ALREADY_EXISTS", "This waitlist request already exists");
    return true;
  }
  return false;
}

async function acceptOrDecline(
  deps: SchedulingDeps,
  venueId: number,
  entryId: number,
  response: "accepted" | "declined",
  userId: number | null
): Promise<SchedulingRow> {
  return deps.tx(async connection => {
    // Hall rows are the first lock in every scheduling transaction. Re-read the
    // entry after locking them so concurrent accept/expire workers cannot invert
    // the lock order and deadlock.
    const candidates = await rowsFrom(
      (sql, params) => connection.query(sql, params) as any,
      "SELECT w.* FROM mantapa_waitlist_entries w WHERE w.id=? AND w.venue_id=? LIMIT 1",
      [entryId, venueId]
    );
    const candidate = candidates[0];
    if (!candidate)
      throw Object.assign(new Error("Waitlist entry not found"), {
        status: 404,
        appCode: "NOT_FOUND",
      });
    const componentHalls = await componentHallIds(
      connection,
      venueId,
      Number(candidate.hall_id)
    );
    await lockHallRows(connection, venueId, componentHalls);
    const entries = await rowsFrom(
      (sql, params) => connection.query(sql, params) as any,
      "SELECT w.* FROM mantapa_waitlist_entries w WHERE w.id=? AND w.venue_id=? LIMIT 1 FOR UPDATE SKIP LOCKED",
      [entryId, venueId]
    );
    const entry = entries[0];
    if (!entry)
      throw Object.assign(
        new Error("Waitlist entry is being handled by another worker"),
        { status: 409, appCode: "OFFER_NOT_ACTIVE" }
      );
    if (entry.status === "accepted" && response === "accepted" && entry.hold_id)
      return entry;
    if (entry.status !== "offered")
      throw Object.assign(
        new Error("This waitlist offer is no longer active"),
        { status: 409, appCode: "OFFER_NOT_ACTIVE" }
      );
    const deadline = new Date(String(entry.offer_expires_at)).getTime();
    if (!Number.isFinite(deadline) || deadline <= Date.now())
      throw Object.assign(new Error("This waitlist offer has expired"), {
        status: 409,
        appCode: "OFFER_EXPIRED",
      });
    if (response === "declined") {
      await connection.query(
        "UPDATE mantapa_waitlist_entries SET status='declined',response='declined' WHERE id=? AND venue_id=? AND status='offered'",
        [entryId, venueId]
      );
      await offerNext(
        connection,
        venueId,
        Number(entry.hall_id),
        Number(entry.slot_id),
        String(entry.event_date).slice(0, 10)
      );
      await audit(
        connection,
        venueId,
        userId,
        "waitlist.declined",
        "waitlist_entry",
        entryId
      );
      return {
        ...entry,
        status: "declined",
        response: "declined",
      } as SchedulingRow;
    }
    await expireExpiredHoldsForComponents(
      connection,
      venueId,
      componentHalls,
      String(entry.event_date).slice(0, 10)
    );
    const slot = await slotResources(
      connection,
      venueId,
      Number(entry.slot_id)
    );
    if (!slot)
      throw Object.assign(new Error("The waitlist slot is no longer active"), {
        status: 409,
        appCode: "OCCUPANCY_CONFLICT",
      });
    const placeholders = componentHalls.map(() => "?").join(",");
    const conflicts = await rowsFrom(
      (sql, params) => connection.query(sql, params) as any,
      `SELECT o.id,o.kind,o.holder_id,o.holder_stage FROM mantapa_occupancies o JOIN mantapa_slots s ON s.id=o.slot_id AND s.venue_id=o.venue_id LEFT JOIN mantapa_holds h ON h.id=o.holder_id AND h.venue_id=o.venue_id AND o.kind='hold' WHERE o.venue_id=? AND o.hall_id IN (${placeholders}) AND o.event_date=? AND o.status='active' AND (o.kind<>'hold' OR (h.id=o.holder_id AND h.venue_id=o.venue_id AND h.status='active' AND h.expires_at>NOW())) AND TIME_TO_SEC(s.starts_at)-COALESCE(s.setup_buffer_minutes,0)*60 < TIME_TO_SEC(?) + ?*60 AND TIME_TO_SEC(s.ends_at)+COALESCE(s.cleanup_buffer_minutes,0)*60 > TIME_TO_SEC(?) - ?*60 FOR UPDATE`,
      [
        venueId,
        ...componentHalls,
        entry.event_date,
        slot.ends_at,
        Number(slot.cleanup_buffer_minutes),
        slot.starts_at,
        Number(slot.setup_buffer_minutes),
      ]
    );
    if (conflicts[0])
      throw Object.assign(
        new Error("The slot was taken before this offer was accepted"),
        { status: 409, appCode: "OCCUPANCY_CONFLICT", conflict: conflicts[0] }
      );
    const settingsRows = await rowsFrom(
      (sql, params) => connection.query(sql, params) as any,
      "SELECT settings FROM mantapa_venues WHERE id=? LIMIT 1",
      [venueId]
    );
    const settings = parseJson(settingsRows[0]?.settings);
    const muhurtham = await rowsFrom(
      (sql, params) => connection.query(sql, params) as any,
      "SELECT hold_hours FROM mantapa_muhurtham_days WHERE venue_id=? AND event_date=? AND active=1 LIMIT 1",
      [venueId, entry.event_date]
    );
    const configuredHours = Number(
      settings.holdHours ?? settings.defaultHoldHours ?? 48
    );
    const holdHours = Number(
      muhurtham[0]?.hold_hours ?? settings.muhurthamHoldHours ?? 24
    );
    const finalHours =
      muhurtham[0] && Number.isFinite(holdHours) && holdHours > 0
        ? holdHours
        : configuredHours;
    const holdResult = await connection.query<ResultSetHeader>(
      "INSERT INTO mantapa_holds(venue_id,enquiry_id,hall_id,slot_id,event_date,expires_at,status) VALUES(?,?,?,?,?,DATE_ADD(NOW(),INTERVAL ? HOUR),'active')",
      [
        venueId,
        entry.enquiry_id,
        entry.hall_id,
        entry.slot_id,
        entry.event_date,
        finalHours,
      ]
    );
    const holdId = Number(holdResult[0].insertId);
    for (const componentHallId of componentHalls) {
      const activeKey = `${venueId}:${componentHallId}:${Number(entry.slot_id)}:${String(entry.event_date).slice(0, 10)}`;
      await connection.query(
        "INSERT INTO mantapa_occupancies(venue_id,hall_id,slot_id,event_date,kind,status,active_key,holder_id,holder_stage) VALUES(?,?,?,?, 'hold','active',?,?,(SELECT stage FROM mantapa_enquiries WHERE id=? AND venue_id=?))",
        [
          venueId,
          componentHallId,
          entry.slot_id,
          entry.event_date,
          activeKey,
          holdId,
          entry.enquiry_id,
          venueId,
        ]
      );
    }
    await connection.query(
      "UPDATE mantapa_waitlist_entries SET status='accepted',response='accepted',hold_id=? WHERE id=? AND venue_id=? AND status='offered'",
      [holdId, entryId, venueId]
    );
    await connection.query(
      "UPDATE mantapa_enquiries SET stage='On hold',updated_at=NOW() WHERE id=? AND venue_id=?",
      [entry.enquiry_id, venueId]
    );
    await audit(
      connection,
      venueId,
      userId,
      "waitlist.accepted",
      "waitlist_entry",
      entryId,
      { holdId }
    );
    const rows = await rowsFrom(
      (sql, params) => connection.query(sql, params) as any,
      "SELECT w.*,h.expires_at AS hold_expires_at FROM mantapa_waitlist_entries w LEFT JOIN mantapa_holds h ON h.id=w.hold_id WHERE w.id=? AND w.venue_id=?",
      [entryId, venueId]
    );
    return (
      rows[0] ??
      ({
        ...entry,
        status: "accepted",
        response: "accepted",
        hold_id: holdId,
      } as SchedulingRow)
    );
  });
}

function handleSchedulingError(
  error: unknown,
  res: Response,
  deps: SchedulingDeps
): unknown {
  const status = Number((error as { status?: unknown })?.status ?? 500);
  const appCode = String(
    (error as { appCode?: unknown })?.appCode ?? "INTERNAL_ERROR"
  );
  const message =
    error instanceof Error ? error.message : "Scheduling request failed";
  return deps.fail(
    res,
    status,
    appCode,
    message,
    (error as { conflict?: unknown })?.conflict
  );
}

/** Registers only scheduling resources on the caller-provided router. */
export function registerSchedulingRoutes(
  router: Router,
  deps: SchedulingDeps
): Router {
  router.get(
    "/waitlist",
    deps.requireAuth,
    deps.role("owner", "manager", "front desk", "accountant"),
    async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity?.venueId) return;
      try {
        // Reads re-check expiry, so a missed tick cannot make an expired hold block the list.
        await expireDueHolds(scopedDb(deps), Number(identity.venueId));
        const hallId = parseQueryNumber(req.query.hallId);
        const slotId = parseQueryNumber(req.query.slotId);
        const date =
          typeof req.query.date === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
            ? req.query.date
            : undefined;
        const clauses = ["w.venue_id=?"];
        const params: unknown[] = [identity.venueId];
        if (hallId) {
          clauses.push("w.hall_id=?");
          params.push(hallId);
        }
        if (slotId) {
          clauses.push("w.slot_id=?");
          params.push(slotId);
        }
        if (date) {
          clauses.push("w.event_date=?");
          params.push(date);
        }
        const rows = await deps.query(
          `SELECT w.*,e.name enquiry_name,e.phone,e.stage,h.name hall_name,s.name slot_name FROM mantapa_waitlist_entries w JOIN mantapa_enquiries e ON e.id=w.enquiry_id JOIN mantapa_halls h ON h.id=w.hall_id JOIN mantapa_slots s ON s.id=w.slot_id WHERE ${clauses.join(" AND ")} ORDER BY w.event_date,w.hall_id,w.slot_id,w.position,w.id`,
          params
        );
        return deps.result(res, rows.map(deps.cleanRow));
      } catch (error) {
        return handleSchedulingError(error, res, deps);
      }
    }
  );

  router.post(
    "/waitlist",
    deps.requireAuth,
    deps.role("owner", "manager", "front desk"),
    async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity?.venueId) return;
      const input = waitlistInput.safeParse(req.body);
      if (!input.success)
        return deps.fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Check the waitlist fields",
          input.error.flatten().fieldErrors
        );
      try {
        const created = await deps.tx(async connection => {
          const scoped = await rowsFrom(
            (sql, params) => connection.query(sql, params) as any,
            "SELECT e.id enquiry_id,h.id hall_id,s.id slot_id FROM mantapa_enquiries e JOIN mantapa_halls h ON h.id=? AND h.venue_id=e.venue_id AND h.active=1 JOIN mantapa_slots s ON s.id=? AND s.venue_id=e.venue_id AND s.active=1 WHERE e.id=? AND e.venue_id=? LIMIT 1 FOR UPDATE",
            [
              input.data.hallId,
              input.data.slotId,
              input.data.enquiryId,
              identity.venueId,
            ]
          );
          if (!scoped[0])
            throw Object.assign(
              new Error("Enquiry, hall, or slot is not in this venue"),
              { status: 404, appCode: "NOT_FOUND" }
            );
          const existing = await rowsFrom(
            (sql, params) => connection.query(sql, params) as any,
            "SELECT * FROM mantapa_waitlist_entries WHERE venue_id=? AND enquiry_id=? AND hall_id=? AND slot_id=? AND event_date=? LIMIT 1 FOR UPDATE",
            [
              identity.venueId,
              input.data.enquiryId,
              input.data.hallId,
              input.data.slotId,
              input.data.date,
            ]
          );
          if (existing[0]) return existing[0];
          let inserted: [ResultSetHeader, unknown] | null = null;
          let position = 0;
          for (let attempt = 0; attempt < 3 && !inserted; attempt += 1) {
            const maxRows = await rowsFrom(
              (sql, params) => connection.query(sql, params) as any,
              "SELECT COALESCE(MAX(position),0) AS max_position FROM mantapa_waitlist_entries WHERE venue_id=? AND hall_id=? AND slot_id=? AND event_date=? FOR UPDATE",
              [
                identity.venueId,
                input.data.hallId,
                input.data.slotId,
                input.data.date,
              ]
            );
            position = Number(maxRows[0]?.max_position ?? 0) + 1;
            try {
              inserted = await connection.query<ResultSetHeader>(
                "INSERT INTO mantapa_waitlist_entries(venue_id,enquiry_id,hall_id,slot_id,event_date,position,status) VALUES(?,?,?,?,?,?, 'queued')",
                [
                  identity.venueId,
                  input.data.enquiryId,
                  input.data.hallId,
                  input.data.slotId,
                  input.data.date,
                  position,
                ]
              );
            } catch (error) {
              if (
                String((error as { code?: unknown })?.code ?? "") !==
                  "ER_DUP_ENTRY" ||
                attempt === 2
              )
                throw error;
              const raced = await rowsFrom(
                (sql, params) => connection.query(sql, params) as any,
                "SELECT * FROM mantapa_waitlist_entries WHERE venue_id=? AND enquiry_id=? AND hall_id=? AND slot_id=? AND event_date=? LIMIT 1 FOR UPDATE",
                [
                  identity.venueId,
                  input.data.enquiryId,
                  input.data.hallId,
                  input.data.slotId,
                  input.data.date,
                ]
              );
              if (raced[0]) return raced[0];
            }
          }
          if (!inserted)
            throw new Error("Could not allocate a waitlist position");
          await audit(
            connection,
            Number(identity.venueId),
            identity.userId == null ? null : Number(identity.userId),
            "waitlist.created",
            "waitlist_entry",
            Number(inserted[0].insertId),
            { position }
          );
          const rows = await rowsFrom(
            (sql, params) => connection.query(sql, params) as any,
            "SELECT * FROM mantapa_waitlist_entries WHERE id=?",
            [inserted[0].insertId]
          );
          return rows[0];
        });
        return deps.result(res, deps.cleanRow(created), 201);
      } catch (error) {
        if (routeError(error, res, deps.fail)) return;
        return handleSchedulingError(error, res, deps);
      }
    }
  );

  router.post(
    "/waitlist/:id/respond",
    deps.requireAuth,
    deps.role("owner", "manager", "front desk"),
    async (req, res) => {
      const identity = deps.requireVenue(req, res);
      if (!identity?.venueId) return;
      const id = z.coerce.number().int().positive().safeParse(req.params.id);
      const input = waitlistResponseInput.safeParse(req.body);
      if (!id.success || !input.success)
        return deps.fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Check the waitlist response"
        );
      try {
        const row = await acceptOrDecline(
          deps,
          Number(identity.venueId),
          id.data,
          input.data.response,
          identity.userId == null ? null : Number(identity.userId)
        );
        return deps.result(res, deps.cleanRow(row));
      } catch (error) {
        return handleSchedulingError(error, res, deps);
      }
    }
  );

  router.post(
    "/admin/jobs/run",
    deps.requireAuth,
    deps.role("admin", "owner"),
    async (req, res) => {
      const identity = deps.getAuth(req);
      const input = runInput.safeParse(req.body ?? {});
      if (!input.success)
        return deps.fail(res, 400, "VALIDATION_ERROR", "Check the job type");
      const venueId = Number(identity.venueId ?? 0);
      if (!venueId && identity.role !== "admin")
        return deps.fail(
          res,
          403,
          "VENUE_REQUIRED",
          "A venue workspace is required"
        );
      try {
        const db = scopedDb(deps);
        const type = input.data.jobType ?? "hold_expiry";
        if (venueId) await enqueueManualJob(db, venueId, type);
        else
          await db.execute(
            "INSERT INTO mantapa_jobs(venue_id,job_type,idempotency_key,payload,status,available_at) VALUES(NULL,?,?,?,'queued',NOW())",
            [
              type,
              `manual:${type}:admin:${Date.now()}`,
              json({ manual: true, admin: true }),
            ]
          );
        const processed = await runDueJobs(db, 20);
        return deps.result(res, { ok: true, jobType: type, processed });
      } catch (error) {
        return handleSchedulingError(error, res, deps);
      }
    }
  );

  router.get(
    "/jobs",
    deps.requireAuth,
    deps.role("admin", "owner", "manager"),
    async (req, res) => {
      const identity = deps.getAuth(req);
      try {
        const venueId =
          identity.venueId == null ? undefined : Number(identity.venueId);
        const limit = Math.min(
          100,
          Math.max(1, Number(req.query.limit ?? 50) || 50)
        );
        const params: unknown[] = [];
        const where =
          venueId == null ? "" : "WHERE (r.venue_id=? OR r.venue_id IS NULL)";
        if (venueId != null) params.push(venueId);
        params.push(limit);
        const rows = await deps.query(
          `SELECT r.*,j.status job_status,j.attempts,j.max_attempts,j.last_error FROM mantapa_job_runs r LEFT JOIN mantapa_jobs j ON j.id=r.job_id ${where} ORDER BY r.id DESC LIMIT ?`,
          params
        );
        return deps.result(res, rows.map(deps.cleanRow));
      } catch (error) {
        return handleSchedulingError(error, res, deps);
      }
    }
  );

  return router;
}
