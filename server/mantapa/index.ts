/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Router, Request, Response, NextFunction } from "express";
import {
  createPool,
  Pool,
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { toDateString, parseDateString } from "../../shared/dates";
import { assertNonNegativePaise, percentageOfPaise } from "../../shared/money";
import { seedMantapa } from "./seed";
import {
  expireVenueHolds,
  prepareScheduling,
  registerSchedulingRoutes,
  startScheduling,
} from "./scheduling";
import {
  issueReceiptVoucher,
  prepareAccounting,
  registerAccountingRoutes,
} from "./accounting";
import {
  prepareManagement,
  registerManagementRoutes,
  managementErrorHandler,
  assertStepUp,
} from "./management";
import { preparePlatform, registerPlatformRoutes } from "./platform";
import { registerCalendarReadRoutes } from "./calendar-read";
import { registerAssistantRoutes } from "./assistant";

const schemaPath = path.join(
  process.cwd(),
  "server",
  "mantapa",
  "001_mantapa.sql"
);
const transactionalMigrationPath = path.join(
  process.cwd(),
  "server",
  "mantapa",
  "004_transactional_fixes.sql"
);
const securityMigrationPath = path.join(
  process.cwd(),
  "server",
  "mantapa",
  "006_host_security.sql"
);
const SESSION_COOKIE = "mt_session";
const SESSION_HOURS = 12;
const DEMO_PASSWORD = "Demo@12345";

type DbRow = RowDataPacket & Record<string, unknown>;
type Auth = {
  userId: number;
  email: string;
  name: string;
  role: string;
  venueId: number | null;
  venue: DbRow | null;
  vendorId?: number;
};

let pool: Pool | null = null;
let schedulingTimer: NodeJS.Timeout | null = null;
const db = () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  if (!pool)
    pool = createPool({
      uri: process.env.DATABASE_URL,
      connectionLimit: 10,
      maxIdle: 5,
      idleTimeout: 240_000,
    });
  return pool;
};
const query = async <T extends DbRow = DbRow>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> => {
  const [rows] = await db().query<RowDataPacket[]>(sql, params as any);
  return rows as T[];
};
const execute = async (sql: string, params: unknown[] = []) => {
  const [result] = await db().query<ResultSetHeader>(sql, params as any);
  return result;
};
const tx = async <T>(
  work: (connection: PoolConnection) => Promise<T>
): Promise<T> => {
  const connection = await db().getConnection();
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
};
const hash = (value: string) =>
  crypto.createHash("sha256").update(value).digest("hex");
const randomToken = () => crypto.randomBytes(32).toString("hex");
const json = (value: unknown) => JSON.stringify(value ?? {});
const fromJson = (value: unknown) => {
  if (typeof value !== "string") return value ?? {};
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
};
const isoDate = (value: unknown) =>
  value instanceof Date
    ? toDateString(value)
    : typeof value === "string"
      ? value.slice(0, 10)
      : value;
const cleanRow = (row: DbRow): Record<string, unknown> => {
  const output = Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key === "line_items"
        ? "lines"
        : key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()),
      key.endsWith("_at")
        ? value instanceof Date
          ? value.toISOString()
          : value
        : key.endsWith("_date")
          ? isoDate(value)
          : key === "lines" ||
              key === "line_items" ||
              key === "data" ||
              key === "messages" ||
              key === "settings" ||
              key === "menu" ||
              key === "run_sheet" ||
              key === "checklist"
            ? fromJson(value)
            : value,
    ])
  );
  if (output.eventDate && !output.date) output.date = output.eventDate;
  return output;
};
const result = (res: Response, value: unknown, status = 200) =>
  res.status(status).set("X-Built-By", "mydesignnexus").json(value);
const fail = (
  res: Response,
  status: number,
  code: string,
  message: string,
  fields?: unknown
) =>
  result(
    res,
    { error: { code, message, ...(fields ? { fields } : {}) } },
    status
  );
const asyncRoute =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    void fn(req, res, next).catch(next);
  };

export function startMantapaWorkers() {
  if (!pool || schedulingTimer) return schedulingTimer;
  schedulingTimer = startScheduling(pool);
  return schedulingTimer;
}

export async function prepareMantapa() {
  if (!process.env.DATABASE_URL) return;
  const sql = await fs.readFile(schemaPath, "utf8");
  for (const statement of sql
    .split(";")
    .map(s => s.trim())
    .filter(Boolean))
    await db().query(statement);
  const transactionalSql = await fs.readFile(
    transactionalMigrationPath,
    "utf8"
  );
  for (const statement of transactionalSql
    .split(";")
    .map(s => s.trim())
    .filter(Boolean))
    await db().query(statement);
  const securitySql = await fs.readFile(securityMigrationPath, "utf8");
  for (const statement of securitySql
    .split(";")
    .map(s => s.trim())
    .filter(Boolean))
    await db().query(statement);
  await seedMantapa(db());
  await prepareAccounting(db());
  await preparePlatform(db());
  await prepareManagement(db());
  await prepareScheduling(db());
}

const membership = async (
  userId: number,
  venueId?: number | null
): Promise<Auth | null> => {
  const users = await query(
    "SELECT id,email,name,role FROM users WHERE id=? LIMIT 1",
    [userId]
  );
  if (!users[0]) return null;
  if (!venueId)
    return {
      userId,
      email: String(users[0].email ?? ""),
      name: String(users[0].name ?? ""),
      role: String(users[0].role),
      venueId: null,
      venue: null,
    };
  const rows = await query(
    "SELECT u.id user_id,u.email,u.name,m.role,m.venue_id,v.* FROM users u JOIN mantapa_memberships m ON m.user_id=u.id JOIN mantapa_venues v ON v.id=m.venue_id WHERE u.id=? AND m.venue_id=? LIMIT 1",
    [userId, venueId]
  );
  if (!rows[0]) return null;
  return {
    userId,
    email: String(rows[0].email ?? ""),
    name: String(rows[0].name ?? ""),
    role: String(rows[0].role),
    venueId,
    venue: rows[0],
  };
};

const auth = async (req: Request): Promise<Auth | null> => {
  const cookie = req.cookies?.[SESSION_COOKIE] as string | undefined;
  const header = req.header("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  const token = cookie || bearer;
  if (!token) return null;
  const rows = await query(
    "SELECT s.user_id,s.expires_at,u.email,u.name,m.role,m.venue_id FROM mantapa_sessions s JOIN users u ON u.id=s.user_id LEFT JOIN mantapa_memberships m ON m.user_id=u.id WHERE s.token_hash=? AND s.expires_at>NOW() ORDER BY m.venue_id LIMIT 1",
    [hash(token)]
  );
  if (!rows[0]) return null;
  await execute(
    "UPDATE mantapa_sessions SET last_seen_at=NOW(),expires_at=DATE_ADD(NOW(), INTERVAL 12 HOUR) WHERE token_hash=?",
    [hash(token)]
  );
  const venueId = rows[0].venue_id == null ? null : Number(rows[0].venue_id);
  return membership(Number(rows[0].user_id), venueId);
};
const requireAuth = asyncRoute(async (req, res, next) => {
  if ((req as Request & { mantapaAuth?: Auth }).mantapaAuth) return next();
  const identity = await auth(req);
  if (!identity)
    return fail(res, 401, "UNAUTHENTICATED", "Sign in is required");
  (req as Request & { mantapaAuth?: Auth }).mantapaAuth = identity;
  return next();
});
const getAuth = (req: Request) =>
  (req as Request & { mantapaAuth?: Auth }).mantapaAuth!;
const requireStepUp = (req: Request, venueId: number, action: string) =>
  assertStepUp({ query, getAuth } as any, req, venueId, action);
const requireVenue = (req: Request, res: Response): Auth | null => {
  const identity = getAuth(req);
  if (!identity?.venueId) {
    fail(res, 403, "VENUE_REQUIRED", "A venue workspace is required");
    return null;
  }
  return identity;
};
const role = (...roles: string[]) =>
  asyncRoute(async (req, res, next) => {
    const identity = getAuth(req);
    if (!roles.includes(identity.role))
      return fail(
        res,
        403,
        "FORBIDDEN",
        "Your role cannot perform this action"
      );
    return next();
  });
const validate = <T>(
  schema: z.ZodType<T>,
  source: "body" | "params" | "query" = "body"
) =>
  asyncRoute(async (req, res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success)
      return fail(
        res,
        400,
        "VALIDATION_ERROR",
        "Check the request fields",
        parsed.error.flatten().fieldErrors
      );
    req[source] = parsed.data;
    return next();
  });

const commonPasswords = new Set([
  "password",
  "password123",
  "password@123",
  "qwerty",
  "qwerty123",
  "letmein",
  "welcome123",
  "admin123",
  "changeme",
  "demo@12345",
  "demo12345",
  "1234567890",
]);
const securePassword = z
  .string()
  .min(10)
  .max(200)
  .refine(value => /[A-Za-z]/.test(value), "Password must include a letter")
  .refine(value => /[0-9]/.test(value), "Password must include a number")
  .refine(
    value => !commonPasswords.has(value.trim().toLowerCase()),
    "Choose a less common password"
  );
export function isResetPasswordAcceptable(value: string): boolean {
  return securePassword.safeParse(value).success;
}
const loginSchema = z
  .object({
    email: z.string().email().max(320),
    password: z.string().min(1).max(200),
  })
  .strict();
const enquirySchema = z.object({
  name: z.string().min(1).max(180),
  phone: z.string().max(30).optional(),
  eventType: z.string().min(1).max(80),
  date: z.string().optional(),
  guestCount: z.number().int().min(1).max(100000),
  source: z.string().min(1).max(40).default("walk-in"),
});
const holdSchema = z.object({
  enquiryId: z.number().int().positive(),
  hallId: z.number().int().positive(),
  slotId: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
const quoteSchema = z.object({
  enquiryId: z.number().int().positive(),
  guestCount: z.number().int().positive(),
  hallId: z.number().int().positive(),
  slotId: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  discount: z.number().int().min(0).default(0),
  lines: z
    .array(
      z.object({
        description: z.string().max(180),
        amount: z.number().int().nonnegative(),
        quantity: z.number().int().positive().optional(),
        gstRate: z.number().min(0).max(100).optional(),
        sac: z.string().max(20).optional(),
      })
    )
    .optional(),
});
const paymentSchema = z
  .object({
    bookingId: z.number().int().positive().optional(),
    quoteId: z.number().int().positive().optional(),
    amount: z.number().int().positive(),
    mode: z.enum(["UPI", "bank transfer", "cash", "cheque", "card at venue"]),
    reference: z.string().trim().min(2).max(120),
    idempotencyKey: z.string().trim().min(8).max(180).optional(),
  })
  .strict()
  .refine(v => v.bookingId || v.quoteId, "bookingId or quoteId is required");
const portalPaymentSchema = z
  .object({
    amount: z.number().int().positive(),
    reference: z.string().trim().min(2).max(120),
    idempotencyKey: z.string().trim().min(8).max(180).optional(),
  })
  .strict();
const tokenParamSchema = z
  .object({ token: z.string().trim().min(1).max(128) })
  .strict();
const idempotencyKeySchema = z.string().trim().min(8).max(180);
const idSchema = z.object({ id: z.coerce.number().int().positive() });

const serializeUser = (identity: Auth) => ({
  id: identity.userId,
  name: identity.name,
  email: identity.email,
  role: identity.role,
  venueId: identity.venueId,
});
const venuePayload = (venue: DbRow | null) => (venue ? cleanRow(venue) : null);

async function createSession(userId: number) {
  const token = randomToken();
  await execute(
    "INSERT INTO mantapa_sessions(user_id,token_hash,expires_at) VALUES(?,?,DATE_ADD(NOW(), INTERVAL 12 HOUR))",
    [userId, hash(token)]
  );
  return token;
}
const setSessionCookie = (res: Response, token: string) =>
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: SESSION_HOURS * 3600 * 1000,
  });

const occupancyKey = (
  venueId: number,
  hallId: number,
  slotId: number,
  date: string
) => `${venueId}:${hallId}:${slotId}:${date}`;

const sensitiveBootstrapSettings = new Set([
  "gstin",
  "gstRegistered",
  "composition",
  "eInvoicing",
  "taxOnAdvances",
  "gstRate",
  "gstNote",
  "stateCode",
]);
const safeBootstrapSettings = (
  value: unknown,
  allowGst: boolean
): Record<string, unknown> => {
  const parsed = fromJson(value) as Record<string, unknown>;
  if (allowGst) return parsed;
  return Object.fromEntries(
    Object.entries(parsed).filter(
      ([key]) => !sensitiveBootstrapSettings.has(key)
    )
  );
};
const bootstrapDocumentsAllowed = (roleName: string) =>
  ["owner", "manager", "accountant"].includes(roleName);

/** Allocate integer paise by extended line value and reconcile every remainder. */
export function allocateIntegerPaise(
  total: number,
  weights: number[]
): number[] {
  assertNonNegativePaise(total, "total");
  const safeWeights = weights.map((weight, index) =>
    assertNonNegativePaise(weight, `weights[${index}]`)
  );
  const sum = safeWeights.reduce((value, weight) => value + weight, 0);
  if (!safeWeights.length || total === 0) return safeWeights.map(() => 0);
  if (total > sum) throw new Error("Allocation exceeds the weighted total");
  const exact = safeWeights.map(weight => (total * weight) / sum);
  const allocated = exact.map(value => Math.floor(value));
  let remaining = total - allocated.reduce((value, item) => value + item, 0);
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const item of order) {
    if (!remaining) break;
    allocated[item.index] += 1;
    remaining -= 1;
  }
  return allocated;
}

export function allocateQuoteLines(
  lines: Array<{
    description: string;
    amount: number;
    quantity?: number;
    gstRate?: number;
    sac?: string;
  }>,
  discount: number,
  configuredGstRate: number
) {
  const extended = lines.map(line => line.amount * (line.quantity ?? 1));
  const discountAllocation = allocateIntegerPaise(discount, extended);
  const allocated = lines.map((line, index) => {
    const taxablePaise = extended[index] - discountAllocation[index];
    const taxPaise = percentageOfPaise(
      taxablePaise,
      line.gstRate ?? configuredGstRate
    );
    return {
      ...line,
      quantity: line.quantity ?? 1,
      extendedPaise: extended[index],
      discountPaise: discountAllocation[index],
      taxablePaise,
      taxPaise,
      totalPaise: taxablePaise + taxPaise,
    };
  });
  return {
    lines: allocated,
    subtotal: extended.reduce((sum, value) => sum + value, 0),
    discount: discountAllocation.reduce((sum, value) => sum + value, 0),
    taxable: allocated.reduce((sum, line) => sum + line.taxablePaise, 0),
    tax: allocated.reduce((sum, line) => sum + line.taxPaise, 0),
  };
}

function requestIdempotencyKey(req: Request, bodyKey?: string): string | null {
  const parsed = idempotencyKeySchema.safeParse(
    req.header("Idempotency-Key") ?? bodyKey
  );
  return parsed.success ? parsed.data : null;
}

function paymentRequestHash(input: {
  bookingId?: number;
  quoteId?: number;
  amount: number;
  mode: string;
  reference: string;
  portalTokenHash?: string;
}): string {
  return hash(json(input));
}

const timeMinutes = (value: unknown) => {
  const match = String(value ?? "").match(/^(\d{1,2}):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
};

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

async function componentHallIds(
  connection: PoolConnection,
  venueId: number,
  hallId: number
): Promise<number[]> {
  const [rows] = await connection.query<RowDataPacket[]>(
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

async function expireHeldOccupancies(
  connection: PoolConnection,
  venueId: number,
  hallIds: number[],
  date: string
) {
  if (!hallIds.length) return;
  const placeholders = hallIds.map(() => "?").join(",");
  await connection.query(
    `UPDATE mantapa_occupancies o JOIN mantapa_holds h ON h.id=o.holder_id AND h.venue_id=o.venue_id SET o.status='expired',o.active_key=NULL,o.updated_at=NOW() WHERE o.venue_id=? AND o.hall_id IN (${placeholders}) AND o.event_date=? AND o.kind='hold' AND o.status='active' AND h.status='active' AND h.expires_at<=NOW()`,
    [venueId, ...hallIds, date]
  );
}

async function lockHallRows(
  connection: PoolConnection,
  venueId: number,
  hallIds: number[]
) {
  const placeholders = hallIds.map(() => "?").join(",");
  const [rows] = await connection.query<RowDataPacket[]>(
    `SELECT id FROM mantapa_halls WHERE venue_id=? AND active=1 AND id IN (${placeholders}) ORDER BY id FOR UPDATE`,
    [venueId, ...hallIds]
  );
  if (rows.length !== hallIds.length)
    throw Object.assign(new Error("Hall does not belong to this venue"), {
      status: 404,
    });
}

export function createMantapaRouter() {
  const router = Router();
  registerManagementRoutes(router, {
    query,
    execute,
    tx,
    requireAuth,
    role,
    getAuth,
    requireVenue,
    result,
    fail,
    cleanRow,
  } as any);
  router.use(
    /^\/(?:bootstrap|enquiries|holds|quotes|payments|documents|bookings|vendors|reports|accounting)(?:\/|$)/,
    requireAuth,
    role("owner", "manager", "front desk", "accountant")
  );
  router.use((req, res, next) => {
    res.set("X-Built-By", "mydesignnexus");
    next();
  });

  router.post(
    "/auth/login",
    validate(loginSchema),
    asyncRoute(async (req, res) => {
      const { email, password } = req.body as z.infer<typeof loginSchema>;
      const users = await query(
        "SELECT id,password_hash,failed_logins,locked_until FROM users WHERE email=? LIMIT 1",
        [email.toLowerCase()]
      );
      const user = users[0];
      if (
        !user ||
        (user.locked_until &&
          new Date(String(user.locked_until)).getTime() > Date.now()) ||
        !(await bcrypt.compare(password, String(user.password_hash ?? "")))
      ) {
        if (user)
          await execute(
            "UPDATE users SET failed_logins=failed_logins+1,locked_until=IF(failed_logins+1>=5,DATE_ADD(NOW(),INTERVAL 15 MINUTE),locked_until) WHERE id=?",
            [user.id]
          );
        return fail(
          res,
          401,
          "INVALID_CREDENTIALS",
          "Email or password is incorrect"
        );
      }
      await execute(
        "UPDATE users SET failed_logins=0,locked_until=NULL,lastSignedIn=NOW() WHERE id=?",
        [user.id]
      );
      const memberships = await query(
        "SELECT venue_id FROM mantapa_memberships WHERE user_id=? ORDER BY venue_id LIMIT 1",
        [user.id]
      );
      const identity = await membership(
        Number(user.id),
        memberships[0] ? Number(memberships[0].venue_id) : null
      );
      if (!identity)
        return fail(
          res,
          403,
          "NO_WORKSPACE",
          "This account has no Mantapa workspace"
        );
      const token = await createSession(identity.userId);
      setSessionCookie(res, token);
      return result(res, {
        ...serializeUser(identity),
        venue: venuePayload(identity.venue),
        token,
      });
    })
  );
  router.get(
    "/auth/me",
    requireAuth,
    asyncRoute(async (req, res) => {
      const identity = getAuth(req);
      return result(res, {
        user: serializeUser(identity),
        venue: venuePayload(identity.venue),
      });
    })
  );
  router.post(
    "/auth/logout",
    asyncRoute(async (req, res) => {
      const token =
        req.cookies?.[SESSION_COOKIE] ||
        (req.header("authorization")?.startsWith("Bearer ")
          ? req.header("authorization")!.slice(7)
          : "");
      if (token)
        await execute("DELETE FROM mantapa_sessions WHERE token_hash=?", [
          hash(token),
        ]);
      res.clearCookie(SESSION_COOKIE, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        path: "/",
      });
      return result(res, { ok: true });
    })
  );
  router.post(
    "/auth/forgot-password",
    validate(z.object({ email: z.string().email() })),
    asyncRoute(async (req, res) => {
      const email = String(req.body.email).toLowerCase();
      const user = (
        await query("SELECT id FROM users WHERE email=? LIMIT 1", [email])
      )[0];
      if (!user)
        return result(res, {
          message:
            "If that account exists, a reset link has been placed in the demo outbox.",
        });
      const token = randomToken();
      await execute(
        "CREATE TABLE IF NOT EXISTS mantapa_password_resets (id BIGINT AUTO_INCREMENT PRIMARY KEY,user_id INT NOT NULL,token_hash CHAR(64) NOT NULL UNIQUE,expires_at DATETIME NOT NULL,used_at DATETIME NULL,created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)"
      );
      await execute(
        "INSERT INTO mantapa_password_resets(user_id,token_hash,expires_at) VALUES(?,?,DATE_ADD(NOW(),INTERVAL 30 MINUTE))",
        [user.id, hash(token)]
      );
      return result(res, {
        message:
          "If that account exists, a reset link has been placed in the demo outbox.",
        demoLink:
          process.env.DEMO_MODE === "false"
            ? undefined
            : `/reset-password/${token}`,
      });
    })
  );
  router.post(
    "/auth/reset-password",
    validate(
      z
        .object({
          token: z.string().regex(/^[a-f0-9]{64}$/),
          password: securePassword,
        })
        .strict()
    ),
    asyncRoute(async (req, res) => {
      const newHash = await bcrypt.hash(req.body.password, 12);
      await tx(async connection => {
        const [resets] = await connection.query<RowDataPacket[]>(
          "SELECT id,user_id FROM mantapa_password_resets WHERE token_hash=? AND used_at IS NULL AND expires_at>NOW() LIMIT 1 FOR UPDATE",
          [hash(req.body.token)]
        );
        const reset = resets[0];
        if (!reset)
          throw Object.assign(new Error("Reset link is invalid or expired"), {
            status: 400,
            code: "RESET_INVALID",
          });
        const [changed] = await connection.query<ResultSetHeader>(
          "UPDATE mantapa_password_resets SET used_at=NOW() WHERE id=? AND used_at IS NULL",
          [reset.id]
        );
        if (!changed.affectedRows)
          throw Object.assign(new Error("Reset link is invalid or expired"), {
            status: 400,
            code: "RESET_INVALID",
          });
        await connection.query(
          "UPDATE users SET password_hash=?,failed_logins=0,locked_until=NULL WHERE id=?",
          [newHash, reset.user_id]
        );
      });
      return result(res, { message: "Password reset successfully" });
    })
  );

  router.get(
    "/public/demo",
    asyncRoute(async (_req, res) => {
      const venues = await query(
        "SELECT * FROM mantapa_venues WHERE slug='kaveri-convention-centre-demo' LIMIT 1"
      );
      if (!venues[0])
        return fail(res, 503, "NOT_READY", "Demo venue is not initialized");
      const venue = venues[0];
      const halls = await query(
        "SELECT * FROM mantapa_halls WHERE venue_id=? AND active=1",
        [venue.id]
      );
      const slots = await query(
        "SELECT * FROM mantapa_slots WHERE venue_id=? AND active=1",
        [venue.id]
      );
      const dates = Array.from({ length: 14 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i);
        return toDateString(d);
      });
      const occupancies = await query(
        "SELECT * FROM mantapa_occupancies WHERE venue_id=? AND event_date>=CURDATE() AND event_date<=DATE_ADD(CURDATE(),INTERVAL 14 DAY) AND status='active'",
        [venue.id]
      );
      const calendar = dates.flatMap(date =>
        halls.flatMap(hall =>
          slots.map(slot => {
            const occupied = occupancies.find(
              o =>
                Number(o.hall_id) === Number(hall.id) &&
                Number(o.slot_id) === Number(slot.id) &&
                isoDate(o.event_date) === date
            );
            return {
              date,
              hallId: Number(hall.id),
              slotId: Number(slot.id),
              kind: occupied?.kind ?? "free",
              status: occupied
                ? occupied.kind === "hold"
                  ? "Few slots left"
                  : "Booked"
                : "Free",
            };
          })
        )
      );
      const [stats] = await query(
        "SELECT (SELECT COUNT(*) FROM mantapa_enquiries WHERE venue_id=?) enquiries,(SELECT COUNT(*) FROM mantapa_bookings WHERE venue_id=? AND status='confirmed') bookings,(SELECT COUNT(*) FROM mantapa_holds WHERE venue_id=? AND status='active') holds",
        [venue.id, venue.id, venue.id]
      );
      return result(res, {
        venue: cleanRow(venue),
        halls: halls.map(cleanRow),
        slots: slots.map(cleanRow),
        calendar,
        stats: cleanRow(stats),
        nextFebruary: `${new Date().getFullYear() + (new Date().getMonth() > 1 ? 1 : 0)}-02-14`,
        portalToken: "demo-family",
      });
    })
  );

  router.get(
    "/public/venues/:slug",
    asyncRoute(async (req, res) => {
      const venue = (
        await query("SELECT * FROM mantapa_venues WHERE slug=? LIMIT 1", [
          req.params.slug,
        ])
      )[0];
      if (!venue) return fail(res, 404, "NOT_FOUND", "Venue not found");
      const halls = await query(
        "SELECT id,name,seated_capacity,floating_capacity FROM mantapa_halls WHERE venue_id=? AND active=1",
        [venue.id]
      );
      const slots = await query(
        "SELECT id,name,starts_at,ends_at FROM mantapa_slots WHERE venue_id=? AND active=1",
        [venue.id]
      );
      const occupancies = await query(
        "SELECT hall_id,slot_id,event_date,kind FROM mantapa_occupancies WHERE venue_id=? AND event_date>=CURDATE() AND event_date<=DATE_ADD(CURDATE(),INTERVAL 31 DAY) AND status='active'",
        [venue.id]
      );
      const dates = Array.from({ length: 32 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i);
        return toDateString(d);
      });
      const calendar = dates.flatMap(date =>
        halls.flatMap(hall =>
          slots.map(slot => {
            const row = occupancies.find(
              o =>
                Number(o.hall_id) === Number(hall.id) &&
                Number(o.slot_id) === Number(slot.id) &&
                isoDate(o.event_date) === date
            );
            return {
              date,
              hallId: Number(hall.id),
              slotId: Number(slot.id),
              kind: row?.kind ?? "free",
              status: row
                ? row.kind === "hold"
                  ? "Few slots left"
                  : "Booked"
                : "Free",
            };
          })
        )
      );
      return result(res, {
        venue: {
          id: venue.id,
          name: venue.name,
          slug: venue.slug,
          city: venue.city,
          stateCode: venue.state_code,
        },
        halls: halls.map(cleanRow),
        slots: slots.map(cleanRow),
        calendar,
      });
    })
  );
  router.post(
    "/public/venues/:slug/enquiries",
    asyncRoute(async (req, res) => {
      const input = z
        .object({
          name: z.string().min(1).max(180),
          phone: z.string().min(5).max(30),
          eventType: z.string().min(1).max(80),
          date: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional(),
          guestCount: z.number().int().min(1).max(100000),
          source: z.string().max(40).default("website"),
        })
        .safeParse(req.body);
      if (!input.success)
        return fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Check the enquiry fields",
          input.error.flatten().fieldErrors
        );
      const venue = (
        await query("SELECT id FROM mantapa_venues WHERE slug=? LIMIT 1", [
          req.params.slug,
        ])
      )[0];
      if (!venue) return fail(res, 404, "NOT_FOUND", "Venue not found");
      const created = await execute(
        "INSERT INTO mantapa_enquiries(venue_id,name,phone,event_type,event_date,guest_count,source) VALUES(?,?,?,?,?,?,?)",
        [
          venue.id,
          input.data.name,
          input.data.phone,
          input.data.eventType,
          input.data.date ?? null,
          input.data.guestCount,
          input.data.source,
        ]
      );
      return result(
        res,
        {
          enquiryId: created.insertId,
          message:
            "Enquiry received. The venue team will confirm availability.",
        },
        201
      );
    })
  );
  router.get(
    "/bootstrap",
    requireAuth,
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      await expireVenueHolds(
        { query, execute: execute as any, tx },
        identity.venueId!
      );
      const v = identity.venueId;
      const tables: Record<string, string> = {
        halls: "mantapa_halls",
        slots: "mantapa_slots",
        muhurthamDays: "mantapa_muhurtham_days",
        occupancies: "mantapa_occupancies",
        enquiries: "mantapa_enquiries",
        holds: "mantapa_holds",
        quotes: "mantapa_quotes",
        bookings: "mantapa_bookings",
        payments: "mantapa_payments",
        documents: "mantapa_documents",
        vendors: "mantapa_vendors",
        threads: "mantapa_threads",
        activity: "mantapa_activity",
      };
      const payload: Record<string, unknown> = {};
      for (const [name, table] of Object.entries(tables)) {
        if (name === "documents" && !bootstrapDocumentsAllowed(identity.role)) {
          payload[name] = [];
          continue;
        }
        payload[name] = (
          await query(
            `SELECT * FROM ${table} WHERE venue_id=? ORDER BY id DESC LIMIT 100`,
            [v]
          )
        ).map(cleanRow);
      }
      const allowGst =
        identity.role === "owner" || identity.role === "accountant";
      const safeSettings = safeBootstrapSettings(
        identity.venue?.settings,
        allowGst
      );
      const venue = venuePayload(identity.venue) as Record<
        string,
        unknown
      > | null;
      if (venue) {
        venue.settings = identity.role === "front desk" ? {} : safeSettings;
        if (!allowGst) delete venue.gstin;
      }
      payload.venue = venue;
      payload.settings = identity.role === "front desk" ? {} : safeSettings;
      const stats = await query(
        "SELECT (SELECT COUNT(*) FROM mantapa_enquiries WHERE venue_id=?) enquiries,(SELECT COUNT(*) FROM mantapa_bookings WHERE venue_id=? AND status='confirmed') bookings,(SELECT COALESCE(SUM(amount_paise),0) collected FROM mantapa_payments WHERE venue_id=? AND status='verified') collected",
        [v, v, v]
      );
      payload.stats = stats[0] ? cleanRow(stats[0]) : {};
      return result(res, payload);
    })
  );

  router.get(
    "/enquiries",
    requireAuth,
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      return result(
        res,
        (
          await query(
            "SELECT * FROM mantapa_enquiries WHERE venue_id=? ORDER BY created_at DESC LIMIT 100",
            [identity.venueId]
          )
        ).map(cleanRow)
      );
    })
  );
  router.post(
    "/enquiries",
    requireAuth,
    role("owner", "manager", "front desk"),
    validate(enquirySchema),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const input = req.body as z.infer<typeof enquirySchema>;
      const date = input.date
        ? parseDateString(input.date) && input.date
        : null;
      const created = await execute(
        "INSERT INTO mantapa_enquiries(venue_id,name,phone,event_type,event_date,guest_count,source) VALUES(?,?,?,?,?,?,?)",
        [
          identity.venueId,
          input.name,
          input.phone ?? null,
          input.eventType,
          date,
          input.guestCount,
          input.source,
        ]
      );
      return result(
        res,
        cleanRow(
          (
            await query("SELECT * FROM mantapa_enquiries WHERE id=?", [
              created.insertId,
            ])
          )[0]
        ),
        201
      );
    })
  );
  router.patch(
    "/enquiries/:id",
    requireAuth,
    role("owner", "manager", "front desk"),
    validate(idSchema, "params"),
    validate(
      z.object({
        stage: z.enum([
          "New",
          "Contacted",
          "Site visit",
          "Quoted",
          "On hold",
          "Won",
          "Lost",
        ]),
      }),
      "body"
    ),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const { id } = req.params as unknown as { id: number };
      const found = await query(
        "SELECT id FROM mantapa_enquiries WHERE id=? AND venue_id=?",
        [id, identity.venueId]
      );
      if (!found[0]) return fail(res, 404, "NOT_FOUND", "Enquiry not found");
      await execute(
        "UPDATE mantapa_enquiries SET stage=?,updated_at=NOW() WHERE id=? AND venue_id=?",
        [req.body.stage, id, identity.venueId]
      );
      return result(
        res,
        cleanRow(
          (await query("SELECT * FROM mantapa_enquiries WHERE id=?", [id]))[0]
        )
      );
    })
  );

  router.get(
    "/holds",
    requireAuth,
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      await expireVenueHolds(
        { query, execute: execute as any, tx },
        identity.venueId!
      );
      return result(
        res,
        (
          await query(
            "SELECT h.*,e.name customer_name,e.stage FROM mantapa_holds h JOIN mantapa_enquiries e ON e.id=h.enquiry_id WHERE h.venue_id=? ORDER BY h.expires_at",
            [identity.venueId]
          )
        ).map(cleanRow)
      );
    })
  );
  router.post(
    "/holds",
    requireAuth,
    role("owner", "manager", "front desk"),
    validate(holdSchema),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const input = req.body as z.infer<typeof holdSchema>;
      parseDateString(input.date);
      const hold = await tx(async connection => {
        const [enquiries] = await connection.query<RowDataPacket[]>(
          "SELECT id,stage FROM mantapa_enquiries WHERE id=? AND venue_id=? LIMIT 1",
          [input.enquiryId, identity.venueId]
        );
        if (!enquiries[0])
          throw Object.assign(new Error("Enquiry not found"), { status: 404 });
        const [resources] = await connection.query<RowDataPacket[]>(
          "SELECT h.id hall_id,s.id slot_id,s.starts_at,s.ends_at,COALESCE(s.setup_buffer_minutes,0) setup_buffer_minutes,COALESCE(s.cleanup_buffer_minutes,0) cleanup_buffer_minutes FROM mantapa_halls h JOIN mantapa_slots s ON s.id=? AND s.venue_id=h.venue_id AND s.active=1 WHERE h.id=? AND h.venue_id=? AND h.active=1 LIMIT 1",
          [input.slotId, input.hallId, identity.venueId]
        );
        if (!resources[0])
          throw Object.assign(
            new Error("Hall or slot does not belong to this venue"),
            { status: 404 }
          );
        const [muhurtham] = await connection.query<RowDataPacket[]>(
          "SELECT hold_hours FROM mantapa_muhurtham_days WHERE venue_id=? AND event_date=? AND active=1 LIMIT 1",
          [identity.venueId, input.date]
        );
        const componentHalls = await componentHallIds(
          connection,
          identity.venueId!,
          input.hallId
        );
        await lockHallRows(connection, identity.venueId!, componentHalls);
        await expireHeldOccupancies(
          connection,
          identity.venueId!,
          componentHalls,
          input.date
        );
        const [conflicts] = await connection.query<RowDataPacket[]>(
          `SELECT o.id,o.kind,o.status,o.holder_id,o.holder_stage FROM mantapa_occupancies o JOIN mantapa_slots s ON s.id=o.slot_id AND s.venue_id=o.venue_id LEFT JOIN mantapa_holds h ON h.id=o.holder_id AND h.venue_id=o.venue_id AND o.kind='hold' WHERE o.venue_id=? AND o.hall_id IN (${componentHalls.map(() => "?").join(",")}) AND o.event_date=? AND o.status='active' AND (o.kind<>'hold' OR (h.id=o.holder_id AND h.status='active' AND h.expires_at>NOW())) AND TIME_TO_SEC(s.starts_at)-COALESCE(s.setup_buffer_minutes,0)*60 < TIME_TO_SEC(?) + ?*60 AND TIME_TO_SEC(s.ends_at)+COALESCE(s.cleanup_buffer_minutes,0)*60 > TIME_TO_SEC(?) - ?*60 FOR UPDATE`,
          [
            identity.venueId,
            ...componentHalls,
            input.date,
            resources[0].ends_at,
            Number(resources[0].cleanup_buffer_minutes),
            resources[0].starts_at,
            Number(resources[0].setup_buffer_minutes),
          ]
        );
        if (conflicts[0])
          throw Object.assign(
            new Error("This hall and slot overlaps an active occupancy"),
            { status: 409, conflict: conflicts[0] }
          );
        const configuredHoldHours = Number(
          (fromJson(identity.venue?.settings) as Record<string, unknown>)
            .holdHours ?? 48
        );
        const holdHours = Math.max(
          1,
          Math.min(168, Number(muhurtham[0]?.hold_hours ?? configuredHoldHours))
        );
        const [insert] = await connection.query<ResultSetHeader>(
          `INSERT INTO mantapa_holds(venue_id,enquiry_id,hall_id,slot_id,event_date,expires_at) VALUES(?,?,?,?,?,DATE_ADD(NOW(),INTERVAL ${holdHours} HOUR))`,
          [
            identity.venueId,
            input.enquiryId,
            input.hallId,
            input.slotId,
            input.date,
          ]
        );
        const holdId = insert.insertId;
        for (const hallId of componentHalls)
          await connection.query(
            "INSERT INTO mantapa_occupancies(venue_id,hall_id,slot_id,event_date,kind,status,active_key,holder_id,holder_stage) VALUES(?,?,?,?,?,'active',?,?,?)",
            [
              identity.venueId,
              hallId,
              input.slotId,
              input.date,
              "hold",
              occupancyKey(identity.venueId!, hallId, input.slotId, input.date),
              holdId,
              enquiries[0].stage,
            ]
          );
        await connection.query(
          "UPDATE mantapa_enquiries SET stage='On hold' WHERE id=? AND venue_id=?",
          [input.enquiryId, identity.venueId]
        );
        return holdId;
      });
      return result(
        res,
        cleanRow(
          (
            await query(
              "SELECT * FROM mantapa_holds WHERE id=? AND venue_id=?",
              [hold, identity.venueId]
            )
          )[0]
        ),
        201
      );
    })
  );
  router.post(
    "/holds/:id/extend",
    requireAuth,
    role("owner", "manager", "front desk"),
    validate(idSchema, "params"),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      await expireVenueHolds({ query, execute: execute as any, tx }, identity.venueId!);
      const id = Number(req.params.id);
      const rows = await query(
        "SELECT * FROM mantapa_holds WHERE id=? AND venue_id=? AND status='active'",
        [id, identity.venueId]
      );
      if (!rows[0]) return fail(res, 404, "NOT_FOUND", "Active hold not found");
      const max =
        identity.role === "owner" || identity.role === "manager" ? 2 : 1;
      if (Number(rows[0].extensions) >= max)
        return fail(
          res,
          409,
          "EXTENSION_LIMIT",
          "This role has used its hold extension limit"
        );
      if (Number(rows[0].extensions) > 0) await requireStepUp(req, identity.venueId!, "holds.override");
      const changed = await execute(
        "UPDATE mantapa_holds SET extensions=extensions+1,expires_at=DATE_ADD(expires_at,INTERVAL 24 HOUR) WHERE id=? AND venue_id=? AND status='active' AND expires_at>NOW() AND extensions<?",
        [id, identity.venueId, max]
      );
      if (!changed.affectedRows) return fail(res, 409, "EXTENSION_LIMIT", "This hold expired or its extension limit was reached.");
      return result(
        res,
        cleanRow(
          (await query("SELECT * FROM mantapa_holds WHERE id=?", [id]))[0]
        )
      );
    })
  );
  router.post(
    "/holds/:id/release",
    requireAuth,
    role("owner", "manager", "front desk"),
    validate(idSchema, "params"),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const id = Number(req.params.id);
      const updated = await execute(
        "UPDATE mantapa_holds SET status='released' WHERE id=? AND venue_id=? AND status='active'",
        [id, identity.venueId]
      );
      if (!updated.affectedRows)
        return fail(res, 404, "NOT_FOUND", "Active hold not found");
      await execute(
        "UPDATE mantapa_occupancies SET status='released',active_key=NULL WHERE holder_id=? AND kind='hold' AND venue_id=?",
        [id, identity.venueId]
      );
      return result(res, { ok: true });
    })
  );

  router.post(
    "/quotes",
    requireAuth,
    role("owner", "manager", "front desk"),
    validate(quoteSchema),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const input = req.body as z.infer<typeof quoteSchema>;
      parseDateString(input.date);
      const scoped = await query(
        "SELECT e.id enquiry_id,h.id hall_id,s.id slot_id FROM mantapa_enquiries e JOIN mantapa_halls h ON h.id=? AND h.venue_id=e.venue_id JOIN mantapa_slots s ON s.id=? AND s.venue_id=e.venue_id WHERE e.id=? AND e.venue_id=? LIMIT 1",
        [input.hallId, input.slotId, input.enquiryId, identity.venueId]
      );
      if (!scoped[0])
        return fail(
          res,
          404,
          "NOT_FOUND",
          "Enquiry, hall, or slot not found in this venue"
        );
      if (!input.lines?.length)
        return fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Provide at least one configured or explicit quote line",
          { lines: ["A quote cannot use an invented default line"] }
        );
      const lines = input.lines;
      const venueSettings = fromJson(identity.venue?.settings) as Record<
        string,
        unknown
      >;
      const configuredGstRate = Number(venueSettings.gstRate ?? 0);
      const subtotal = lines.reduce(
        (sum, line) => sum + line.amount * (line.quantity ?? 1),
        0
      );
      const discount = assertNonNegativePaise(input.discount);
      if (discount > subtotal)
        return fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Discount cannot exceed the quote subtotal",
          { discount: ["Discount must not exceed subtotal"] }
        );
      const allocation = allocateQuoteLines(lines, discount, configuredGstRate);
      const created = await execute(
        "INSERT INTO mantapa_quotes(venue_id,enquiry_id,hall_id,slot_id,event_date,guest_count,discount_paise,subtotal_paise,tax_paise,total_paise,line_items,valid_until) VALUES(?,?,?,?,?,?,?,?,?,?,?,DATE_ADD(CURDATE(),INTERVAL 15 DAY))",
        [
          identity.venueId,
          input.enquiryId,
          input.hallId,
          input.slotId,
          input.date,
          input.guestCount,
          allocation.discount,
          allocation.subtotal,
          allocation.tax,
          allocation.taxable + allocation.tax,
          json(allocation.lines),
        ]
      );
      return result(
        res,
        cleanRow(
          (
            await query("SELECT * FROM mantapa_quotes WHERE id=?", [
              created.insertId,
            ])
          )[0]
        ),
        201
      );
    })
  );
  router.post(
    "/quotes/:id/send",
    requireAuth,
    role("owner", "manager", "front desk"),
    validate(idSchema, "params"),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const id = Number(req.params.id);
      const rows = await query(
        "SELECT * FROM mantapa_quotes WHERE id=? AND venue_id=? LIMIT 1",
        [id, identity.venueId]
      );
      const quote = rows[0];
      if (!quote) return fail(res, 404, "NOT_FOUND", "Quote not found");
      if (["accepted", "sent", "approved"].includes(String(quote.status)))
        return fail(
          res,
          409,
          "QUOTE_LOCKED",
          "This quote has already been sent or accepted and cannot be resent"
        );
      const token = randomToken();
      const changed = await execute(
        "UPDATE mantapa_quotes SET status='sent',portal_token_hash=? WHERE id=? AND venue_id=? AND status='draft' AND accepted_at IS NULL",
        [hash(token), id, identity.venueId]
      );
      if (!changed.affectedRows)
        return fail(
          res,
          409,
          "QUOTE_LOCKED",
          "This quote can no longer be sent"
        );
      return result(res, {
        quote: cleanRow(
          (
            await query(
              "SELECT * FROM mantapa_quotes WHERE id=? AND venue_id=?",
              [id, identity.venueId]
            )
          )[0]
        ),
        portalToken: token,
      });
    })
  );
  router.post(
    "/quotes/:id/approve",
    requireAuth,
    role("owner", "manager"),
    validate(idSchema, "params"),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      await requireStepUp(req, identity.venueId!, "quotes.approve");
      const id = Number(req.params.id);
      const current = (
        await query(
          "SELECT status FROM mantapa_quotes WHERE id=? AND venue_id=? LIMIT 1",
          [id, identity.venueId]
        )
      )[0];
      if (!current) return fail(res, 404, "NOT_FOUND", "Quote not found");
      if (String(current.status) === "accepted")
        return fail(
          res,
          409,
          "QUOTE_LOCKED",
          "Accepted quotes cannot be mutated"
        );
      const changed = await execute(
        "UPDATE mantapa_quotes SET status='approved' WHERE id=? AND venue_id=? AND status IN ('draft','awaiting_approval') AND accepted_at IS NULL",
        [id, identity.venueId]
      );
      if (!changed.affectedRows)
        return fail(
          res,
          409,
          "QUOTE_LOCKED",
          "This quote can no longer be approved"
        );
      return result(res, { ok: true });
    })
  );

  router.post(
    "/payments",
    requireAuth,
    role("owner", "manager", "front desk", "accountant"),
    validate(paymentSchema),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const input = req.body as z.infer<typeof paymentSchema>;
      const key = requestIdempotencyKey(req, input.idempotencyKey);
      if (!key)
        return fail(
          res,
          400,
          "IDEMPOTENCY_REQUIRED",
          "Provide a stable Idempotency-Key for this payment request"
        );
      assertNonNegativePaise(input.amount, "amount");
      const requestHash = paymentRequestHash({
        bookingId: input.bookingId,
        quoteId: input.quoteId,
        amount: input.amount,
        mode: input.mode,
        reference: input.reference,
      });
      const payment = await tx(async connection => {
        await connection.query(
          "INSERT INTO mantapa_payment_idempotency(venue_id,operation,idempotency_key,request_hash,payment_id,response_json) VALUES(?,?,?,?,0,?) ON DUPLICATE KEY UPDATE id=id",
          [identity.venueId, "staff_payment", key, requestHash, json({})]
        );
        const [claims] = await connection.query<RowDataPacket[]>(
          "SELECT request_hash,payment_id,response_json FROM mantapa_payment_idempotency WHERE venue_id=? AND operation='staff_payment' AND idempotency_key=? LIMIT 1 FOR UPDATE",
          [identity.venueId, key]
        );
        const claim = claims[0];
        if (!claim)
          throw Object.assign(
            new Error("Payment request could not be claimed"),
            { status: 500, code: "IDEMPOTENCY_CLAIM_FAILED" }
          );
        if (String(claim.request_hash) !== requestHash)
          throw Object.assign(
            new Error(
              "This Idempotency-Key was already used with a different payment payload"
            ),
            { status: 409, code: "IDEMPOTENCY_KEY_REUSED" }
          );
        if (Number(claim.payment_id) > 0)
          return fromJson(claim.response_json) as Record<string, unknown>;
        const [refs] = await connection.query<RowDataPacket[]>(
          "SELECT (SELECT id FROM mantapa_quotes WHERE id=? AND venue_id=?) quote_id,(SELECT id FROM mantapa_bookings WHERE id=? AND venue_id=?) booking_id,(SELECT quote_id FROM mantapa_bookings WHERE id=? AND venue_id=?) booking_quote_id",
          [
            input.quoteId ?? 0,
            identity.venueId,
            input.bookingId ?? 0,
            identity.venueId,
            input.bookingId ?? 0,
            identity.venueId,
          ]
        );
        if (
          !refs[0] ||
          (input.quoteId && !refs[0].quote_id) ||
          (input.bookingId && !refs[0].booking_id) ||
          (input.quoteId &&
            input.bookingId &&
            Number(refs[0].quote_id) !== Number(refs[0].booking_quote_id))
        )
          throw Object.assign(
            new Error(
              "Payment references must belong to the same venue and quote"
            ),
            { status: 404, code: "NOT_FOUND" }
          );
        const [created] = await connection.query<ResultSetHeader>(
          "INSERT INTO mantapa_payments(venue_id,booking_id,quote_id,amount_paise,mode,reference,received_on,recorded_by) VALUES(?,?,?,?,?,?,CURDATE(),?)",
          [
            identity.venueId,
            input.bookingId ?? null,
            input.quoteId ?? null,
            input.amount,
            input.mode,
            input.reference,
            identity.userId,
          ]
        );
        const [rows] = await connection.query<RowDataPacket[]>(
          "SELECT * FROM mantapa_payments WHERE id=? AND venue_id=? LIMIT 1",
          [created.insertId, identity.venueId]
        );
        const response = cleanRow(rows[0] as DbRow);
        await connection.query(
          "UPDATE mantapa_payment_idempotency SET payment_id=?,response_json=? WHERE venue_id=? AND operation='staff_payment' AND idempotency_key=?",
          [created.insertId, json(response), identity.venueId, key]
        );
        return response;
      });
      return result(res, payment, 201);
    })
  );
  router.post(
    "/payments/:id/verify",
    requireAuth,
    role("owner", "accountant"),
    validate(idSchema, "params"),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      await requireStepUp(req, identity.venueId!, "payments.verify");
      const paymentId = Number(req.params.id);
      await tx(async connection => {
        const [payments] = await connection.query<RowDataPacket[]>(
          "SELECT p.*,b.quote_id booking_quote_id FROM mantapa_payments p LEFT JOIN mantapa_bookings b ON b.id=p.booking_id AND b.venue_id=p.venue_id WHERE p.id=? AND p.venue_id=? FOR UPDATE",
          [paymentId, identity.venueId]
        );
        const payment = payments[0];
        if (!payment)
          throw Object.assign(new Error("Payment not found"), { status: 404 });
        if (String(payment.status) === "verified") return;
        if (String(payment.status) !== "to_verify")
          throw Object.assign(
            new Error("Payment is not awaiting verification"),
            { status: 409 }
          );
        const quoteId = Number(
          payment.quote_id ?? payment.booking_quote_id ?? 0
        );
        const [quotes] = await connection.query<RowDataPacket[]>(
          "SELECT q.*,e.name customer_name FROM mantapa_quotes q JOIN mantapa_enquiries e ON e.id=q.enquiry_id WHERE q.id=? AND q.venue_id=? FOR UPDATE",
          [quoteId, identity.venueId]
        );
        const quote = quotes[0];
        if (!quote || String(quote.status) !== "accepted")
          throw Object.assign(
            new Error("Only an accepted quote can be converted into a booking"),
            { status: 409 }
          );
        const componentHalls = await componentHallIds(
          connection,
          identity.venueId!,
          Number(quote.hall_id)
        );
        await lockHallRows(connection, identity.venueId!, componentHalls);
        await expireHeldOccupancies(
          connection,
          identity.venueId!,
          componentHalls,
          String(quote.event_date).slice(0, 10)
        );
        const placeholders = componentHalls.map(() => "?").join(",");
        const [held] = await connection.query<RowDataPacket[]>(
          `SELECT o.id,o.holder_id FROM mantapa_occupancies o JOIN mantapa_holds h ON h.id=o.holder_id AND h.venue_id=o.venue_id AND h.hall_id=? AND h.slot_id=? AND h.event_date=? WHERE o.venue_id=? AND o.hall_id IN (${placeholders}) AND o.slot_id=? AND o.event_date=? AND o.kind='hold' AND o.status='active' AND h.status='active' AND h.expires_at>NOW() ORDER BY o.id FOR UPDATE`,
          [
            quote.hall_id,
            quote.slot_id,
            quote.event_date,
            identity.venueId,
            ...componentHalls,
            quote.slot_id,
            quote.event_date,
          ]
        );
        if (held.length !== componentHalls.length)
          throw Object.assign(
            new Error("Accepted quote has no active matching hold"),
            { status: 409 }
          );
        const [existingBookings] = await connection.query<RowDataPacket[]>(
          "SELECT id FROM mantapa_bookings WHERE quote_id=? AND venue_id=? LIMIT 1 FOR UPDATE",
          [quote.id, identity.venueId]
        );
        let bookingId = existingBookings[0]
          ? Number(existingBookings[0].id)
          : 0;
        if (!bookingId) {
          const [booking] = await connection.query<ResultSetHeader>(
            "INSERT INTO mantapa_bookings(venue_id,quote_id,enquiry_id,hall_id,slot_id,event_date,customer_name,guest_count) VALUES(?,?,?,?,?,?,?,?)",
            [
              identity.venueId,
              quote.id,
              quote.enquiry_id,
              quote.hall_id,
              quote.slot_id,
              quote.event_date,
              quote.customer_name,
              quote.guest_count,
            ]
          );
          bookingId = Number(booking.insertId);
        }
        await connection.query(
          "UPDATE mantapa_occupancies SET kind='booking',holder_id=?,status='active' WHERE venue_id=? AND holder_id=? AND kind='hold' AND status='active'",
          [bookingId, identity.venueId, held[0].holder_id]
        );
        await connection.query(
          "UPDATE mantapa_holds SET status='converted',updated_at=NOW() WHERE id=? AND venue_id=? AND status='active'",
          [held[0].holder_id, identity.venueId]
        );
        await connection.query(
          "UPDATE mantapa_payments SET status='verified',verified_by=?,booking_id=? WHERE id=? AND venue_id=? AND status='to_verify'",
          [identity.userId, bookingId, paymentId, identity.venueId]
        );
      });
      let receiptDocument: Record<string, unknown> | null = null;
      let receiptFailure: Record<string, unknown> | null = null;
      try {
        const receipt = await issueReceiptVoucher(
          {
            trustedInternalService: "verified-payment",
            query,
            execute,
            tx,
            requireAuth,
            role,
            getAuth,
            requireVenue,
            result,
            fail,
            requireStepUp,
    cleanRow: (row: Record<string, unknown>) => cleanRow(row as DbRow),
          } as any,
          identity.venueId!,
          paymentId,
          identity.userId
        );
        receiptDocument = cleanRow(receipt.document as DbRow);
      } catch (error) {
        const typed = error as Error & { code?: string };
        receiptFailure = {
          code: typed.code ?? "RECEIPT_ISSUANCE_FAILED",
          message:
            typed.message ??
            "Payment was verified, but the receipt voucher could not be completed",
        };
      }
      const payment = (
        await query(
          "SELECT * FROM mantapa_payments WHERE id=? AND venue_id=?",
          [paymentId, identity.venueId]
        )
      )[0];
      return result(res, {
        payment: cleanRow(payment),
        receipt: receiptDocument
          ? {
              documentId: Number(receiptDocument.id),
              url: `/api/v1/documents/${receiptDocument.id}/pdf`,
            }
          : null,
        receiptDocument,
        receiptFailure,
      });
    })
  );

  registerCalendarReadRoutes(router, { query, requireAuth, requireVenue, result, fail });
  registerAccountingRoutes(router, {
    query,
    execute,
    tx,
    requireAuth,
    role,
    getAuth,
    requireVenue,
    result,
    fail,
    requireStepUp,
    cleanRow: (row: Record<string, unknown>) => cleanRow(row as DbRow),
  } as any);
  registerPlatformRoutes(router, {
    query,
    execute,
    tx,
    requireAuth,
    role,
    getAuth,
    result,
    fail,
  } as any);
  registerAssistantRoutes(router, {
    query,
    execute,
    tx,
    requireAuth,
    role,
    getAuth,
    requireVenue,
    result,
    fail,
    requireStepUp,
    cleanRow: (row: Record<string, unknown>) => cleanRow(row as DbRow),
  } as any);
  registerSchedulingRoutes(router, {
    query,
    execute,
    tx,
    requireAuth,
    role,
    getAuth,
    requireVenue,
    result,
    fail,
    cleanRow,
  } as any);

  router.get(
    "/vendor/bootstrap",
    requireAuth,
    asyncRoute(async (req, res) => {
      const identity = getAuth(req);
      if (identity.role !== "vendor")
        return fail(res, 403, "FORBIDDEN", "Vendor access required");
      const requests = await query(
        "SELECT r.*,v.name vendor_name,b.event_date,b.customer_name FROM mantapa_vendor_requests r JOIN mantapa_vendors v ON v.id=r.vendor_id JOIN mantapa_bookings b ON b.id=r.booking_id WHERE r.venue_id=? AND r.vendor_id=(SELECT id FROM mantapa_vendors WHERE user_id=? AND venue_id=? LIMIT 1) ORDER BY r.id DESC",
        [identity.venueId, identity.userId, identity.venueId]
      );
      return result(res, { requests: requests.map(cleanRow) });
    })
  );
  router.post(
    "/vendors/:id/request",
    requireAuth,
    role("owner", "manager", "front desk"),
    validate(idSchema, "params"),
    validate(
      z.object({
        bookingId: z.number().int().positive(),
        service: z.string().min(1).max(120),
        amount: z.number().int().nonnegative(),
      }),
      "body"
    ),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const v = await query(
        "SELECT id FROM mantapa_vendors WHERE id=? AND venue_id=?",
        [req.params.id, identity.venueId]
      );
      if (!v[0]) return fail(res, 404, "NOT_FOUND", "Vendor not found");
      const b = await query(
        "SELECT id FROM mantapa_bookings WHERE id=? AND venue_id=?",
        [req.body.bookingId, identity.venueId]
      );
      if (!b[0]) return fail(res, 404, "NOT_FOUND", "Booking not found");
      const created = await execute(
        "INSERT INTO mantapa_vendor_requests(venue_id,vendor_id,booking_id,service,amount_paise) VALUES(?,?,?,?,?)",
        [
          identity.venueId,
          req.params.id,
          req.body.bookingId,
          req.body.service,
          req.body.amount,
        ]
      );
      return result(
        res,
        cleanRow(
          (
            await query("SELECT * FROM mantapa_vendor_requests WHERE id=?", [
              created.insertId,
            ])
          )[0]
        ),
        201
      );
    })
  );
  router.post(
    "/vendor/requests/:id/respond",
    requireAuth,
    validate(idSchema, "params"),
    validate(z.object({ status: z.enum(["accepted", "declined"]) }), "body"),
    asyncRoute(async (req, res) => {
      const identity = getAuth(req);
      if (identity.role !== "vendor")
        return fail(res, 403, "FORBIDDEN", "Vendor access required");
      const changed = await execute(
        "UPDATE mantapa_vendor_requests SET status=?,response_note=? WHERE id=? AND venue_id=? AND vendor_id=(SELECT id FROM mantapa_vendors WHERE user_id=? AND venue_id=? LIMIT 1)",
        [
          req.body.status,
          `Responded by ${identity.name}`,
          req.params.id,
          identity.venueId,
          identity.userId,
          identity.venueId,
        ]
      );
      if (!changed.affectedRows)
        return fail(res, 404, "NOT_FOUND", "Vendor request not found");
      return result(res, { ok: true });
    })
  );

  router.get(
    "/portal/:token",
    asyncRoute(async (req, res) => {
      const params = tokenParamSchema.safeParse(req.params);
      if (!params.success)
        return fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid portal token",
          params.error.flatten().fieldErrors
        );
      const quote = (
        await query(
          "SELECT q.*,v.name venue_name,e.name customer_name,e.phone FROM mantapa_quotes q JOIN mantapa_venues v ON v.id=q.venue_id JOIN mantapa_enquiries e ON e.id=q.enquiry_id WHERE q.portal_token_hash=? AND (q.valid_until IS NULL OR q.valid_until>=CURDATE()) LIMIT 1",
          [hash(params.data.token)]
        )
      )[0];
      if (!quote)
        return fail(res, 404, "NOT_FOUND", "Portal link not found or expired");
      return result(res, await portalPayload(quote));
    })
  );
  router.post(
    "/portal/:token/accept",
    asyncRoute(async (req, res) => {
      const params = tokenParamSchema.safeParse(req.params);
      if (!params.success)
        return fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid portal token",
          params.error.flatten().fieldErrors
        );
      const input = z
        .object({
          name: z.string().trim().min(2).max(180),
          signature: z.string().min(1).max(10000),
          version: z.number().int().positive().optional(),
        })
        .strict()
        .safeParse(req.body);
      if (!input.success)
        return fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Name and signature are required",
          input.error.flatten().fieldErrors
        );
      const tokenHash = hash(params.data.token);
      const accepted = await tx(async connection => {
        const [quotes] = await connection.query<RowDataPacket[]>(
          "SELECT * FROM mantapa_quotes WHERE portal_token_hash=? AND (valid_until IS NULL OR valid_until>=CURDATE()) LIMIT 1 FOR UPDATE",
          [tokenHash]
        );
        const quote = quotes[0];
        if (!quote)
          throw Object.assign(new Error("Portal link not found or expired"), {
            status: 404,
            code: "NOT_FOUND",
          });
        if (
          input.data.version !== undefined &&
          Number(input.data.version) !== Number(quote.version)
        )
          throw Object.assign(
            new Error("This portal link is for a different quote version"),
            { status: 409, code: "QUOTE_VERSION_CHANGED" }
          );
        if (String(quote.status) === "accepted") {
          if (
            String(quote.acceptance_name) !== input.data.name ||
            String(quote.signature) !== input.data.signature ||
            Number(quote.accepted_version ?? quote.version) !==
              Number(quote.version)
          )
            throw Object.assign(
              new Error("Accepted quote signature and version are immutable"),
              { status: 409, code: "QUOTE_ACCEPTANCE_IMMUTABLE" }
            );
          return quote;
        }
        if (!["sent", "approved"].includes(String(quote.status)))
          throw Object.assign(new Error("Quote cannot be accepted"), {
            status: 409,
            code: "QUOTE_NOT_ACCEPTABLE",
          });
        await connection.query(
          "UPDATE mantapa_quotes SET status='accepted',acceptance_name=?,signature=?,accepted_at=NOW(),accepted_version=? WHERE id=? AND portal_token_hash=? AND status IN ('sent','approved') AND accepted_at IS NULL",
          [
            input.data.name,
            input.data.signature,
            quote.version,
            quote.id,
            tokenHash,
          ]
        );
        const [updated] = await connection.query<RowDataPacket[]>(
          "SELECT * FROM mantapa_quotes WHERE id=? FOR UPDATE",
          [quote.id]
        );
        return updated[0];
      });
      return result(res, { ok: true, quote: cleanRow(accepted) });
    })
  );
  router.post(
    "/portal/:token/payment",
    asyncRoute(async (req, res) => {
      const params = tokenParamSchema.safeParse(req.params);
      if (!params.success)
        return fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid portal token",
          params.error.flatten().fieldErrors
        );
      const input = portalPaymentSchema.safeParse(req.body);
      if (!input.success)
        return fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Amount and reference are required",
          input.error.flatten().fieldErrors
        );
      const key = requestIdempotencyKey(req, input.data.idempotencyKey);
      if (!key)
        return fail(
          res,
          400,
          "IDEMPOTENCY_REQUIRED",
          "Provide a stable Idempotency-Key for this payment request"
        );
      const tokenHash = hash(params.data.token);
      const response = await tx(async connection => {
        const [quotes] = await connection.query<RowDataPacket[]>(
          "SELECT id,venue_id FROM mantapa_quotes WHERE portal_token_hash=? AND (valid_until IS NULL OR valid_until>=CURDATE()) LIMIT 1 FOR UPDATE",
          [tokenHash]
        );
        const quote = quotes[0];
        if (!quote)
          throw Object.assign(new Error("Portal link not found or expired"), {
            status: 404,
            code: "NOT_FOUND",
          });
        const requestHash = paymentRequestHash({
          quoteId: Number(quote.id),
          amount: input.data.amount,
          mode: "UPI",
          reference: input.data.reference,
          portalTokenHash: tokenHash,
        });
        await connection.query(
          "INSERT INTO mantapa_payment_idempotency(venue_id,operation,idempotency_key,request_hash,payment_id,response_json) VALUES(?,?,?,?,0,?) ON DUPLICATE KEY UPDATE id=id",
          [quote.venue_id, "portal_payment", key, requestHash, json({})]
        );
        const [claims] = await connection.query<RowDataPacket[]>(
          "SELECT request_hash,payment_id,response_json FROM mantapa_payment_idempotency WHERE venue_id=? AND operation='portal_payment' AND idempotency_key=? LIMIT 1 FOR UPDATE",
          [quote.venue_id, key]
        );
        const claim = claims[0];
        if (!claim)
          throw Object.assign(
            new Error("Payment request could not be claimed"),
            { status: 500, code: "IDEMPOTENCY_CLAIM_FAILED" }
          );
        if (String(claim.request_hash) !== requestHash)
          throw Object.assign(
            new Error(
              "This Idempotency-Key was already used with a different payment payload"
            ),
            { status: 409, code: "IDEMPOTENCY_KEY_REUSED" }
          );
        if (Number(claim.payment_id) > 0)
          return fromJson(claim.response_json) as Record<string, unknown>;
        const [created] = await connection.query<ResultSetHeader>(
          "INSERT INTO mantapa_payments(venue_id,quote_id,amount_paise,mode,reference,received_on,recorded_by) VALUES(?,?,?,'UPI',?,CURDATE(),0)",
          [quote.venue_id, quote.id, input.data.amount, input.data.reference]
        );
        const value = {
          id: Number(created.insertId),
          status: "to_verify",
          message:
            "Payment recorded for venue verification; no money was moved by Mantapa.",
        };
        await connection.query(
          "UPDATE mantapa_payment_idempotency SET payment_id=?,response_json=? WHERE venue_id=? AND operation='portal_payment' AND idempotency_key=?",
          [created.insertId, json(value), quote.venue_id, key]
        );
        return value;
      });
      return result(res, response, 201);
    })
  );

  router.patch(
    "/bookings/:id/planning",
    requireAuth,
    role("owner", "manager", "front desk"),
    validate(idSchema, "params"),
    validate(
      z.object({
        guestCount: z.number().int().positive().optional(),
        menu: z.unknown().optional(),
        runSheet: z.unknown().optional(),
        checklist: z.unknown().optional(),
      }),
      "body"
    ),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const existing = await query(
        "SELECT id FROM mantapa_bookings WHERE id=? AND venue_id=?",
        [req.params.id, identity.venueId]
      );
      if (!existing[0]) return fail(res, 404, "NOT_FOUND", "Booking not found");
      const input = req.body;
      await execute(
        "UPDATE mantapa_bookings SET guest_count=COALESCE(?,guest_count),menu=COALESCE(?,menu),run_sheet=COALESCE(?,run_sheet),checklist=COALESCE(?,checklist) WHERE id=? AND venue_id=?",
        [
          input.guestCount ?? null,
          input.menu ? json(input.menu) : null,
          input.runSheet ? json(input.runSheet) : null,
          input.checklist ? json(input.checklist) : null,
          req.params.id,
          identity.venueId,
        ]
      );
      return result(
        res,
        cleanRow(
          (
            await query("SELECT * FROM mantapa_bookings WHERE id=?", [
              req.params.id,
            ])
          )[0]
        )
      );
    })
  );
  router.post(
    "/bookings/:id/cancel",
    requireAuth,
    role("owner", "manager"),
    validate(idSchema, "params"),
    asyncRoute(async (_req, res) => fail(res, 409, "USE_AUDITED_CANCELLATION", "Request cancellation through the approved accounting workflow."))
  );
  router.post(
    "/bookings/:id/settle",
    requireAuth,
    role("owner", "manager", "accountant"),
    validate(idSchema, "params"),
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const changed = await execute(
        "UPDATE mantapa_bookings SET status='completed' WHERE id=? AND venue_id=? AND status='confirmed'",
        [req.params.id, identity.venueId]
      );
      if (!changed.affectedRows)
        return fail(res, 404, "NOT_FOUND", "Confirmed booking not found");
      return result(res, { ok: true });
    })
  );
  router.get(
    "/reports",
    requireAuth,
    asyncRoute(async (req, res) => {
      const identity = requireVenue(req, res);
      if (!identity) return;
      const funnel = await query(
        "SELECT stage,COUNT(*) count FROM mantapa_enquiries WHERE venue_id=? GROUP BY stage",
        [identity.venueId]
      );
      if (identity.role === "front desk")
        return result(res, { funnel: funnel.map(cleanRow) });
      const finance = await query(
        "SELECT COALESCE(SUM(q.total_paise),0) booked,COALESCE((SELECT SUM(amount_paise) FROM mantapa_payments p WHERE p.venue_id=? AND p.status='verified'),0) collected FROM mantapa_quotes q WHERE q.venue_id=?",
        [identity.venueId, identity.venueId]
      );
      if (identity.role === "accountant")
        return result(res, { finance: finance.map(cleanRow) });
      const occupancy = await query(
        "SELECT hall_id,slot_id,kind,status,COUNT(*) count FROM mantapa_occupancies WHERE venue_id=? GROUP BY hall_id,slot_id,kind,status",
        [identity.venueId]
      );
      return result(res, {
        occupancy: occupancy.map(cleanRow),
        funnel: funnel.map(cleanRow),
        finance: finance.map(cleanRow),
      });
    })
  );

  router.use((_req, res) => fail(res, 404, "NOT_FOUND", "API route not found"));
  router.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      const typed = error as Error & {
        status?: number;
        conflict?: unknown;
        code?: string;
        fields?: unknown;
      };
      const status = Number(typed.status ?? 500);
      if (status >= 400 && status < 500)
        return fail(
          res,
          status,
          typed.code ?? (status === 409 ? "CONFLICT" : "REQUEST_FAILED"),
          typed.message ?? "The request could not be completed",
          typed.conflict ?? typed.fields
        );
      console.error("[Mantapa API]", error);
      return fail(
        res,
        500,
        "INTERNAL_ERROR",
        "The request could not be completed"
      );
    }
  );
  router.use(managementErrorHandler({ fail } as any));
  return router;
}

async function portalPayload(quote: DbRow) {
  return {
    event: cleanRow(quote),
    quote: cleanRow(quote),
    payments: (
      await query(
        "SELECT * FROM mantapa_payments WHERE quote_id=? ORDER BY id",
        [quote.id]
      )
    ).map(cleanRow),
    documents: (
      await query(
        "SELECT * FROM mantapa_documents WHERE booking_id IN (SELECT id FROM mantapa_bookings WHERE quote_id=?)",
        [quote.id]
      )
    ).map(cleanRow),
    vendors: (
      await query(
        "SELECT * FROM mantapa_vendor_requests WHERE booking_id IN (SELECT id FROM mantapa_bookings WHERE quote_id=?)",
        [quote.id]
      )
    ).map(cleanRow),
    runSheet: fromJson(quote.run_sheet),
  };
}

export default createMantapaRouter;
