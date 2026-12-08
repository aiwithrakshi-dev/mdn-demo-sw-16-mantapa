/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router, Request, Response, RequestHandler } from "express";
import { z } from "zod";
import { parseDateString, toDateString } from "../../shared/dates";

export type CalendarReadRow = Record<string, unknown>;
export type CalendarReadDeps = {
  query: (sql: string, params?: unknown[]) => Promise<CalendarReadRow[]>;
  requireAuth: RequestHandler;
  requireVenue: (req: Request, res: Response) => { venueId: number | null; role?: string } | null;
  result: (res: Response, value: unknown, status?: number) => unknown;
  fail: (res: Response, status: number, code: string, message: string, fields?: unknown) => unknown;
};

const dateQuery = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).strict();

const dateOnly = (value: unknown): string =>
  value instanceof Date ? toDateString(value) : String(value ?? "").slice(0, 10);

const clean = (row: CalendarReadRow): CalendarReadRow => ({
  id: row.id,
  hallId: Number(row.hall_id),
  slotId: Number(row.slot_id),
  date: dateOnly(row.event_date),
  eventDate: dateOnly(row.event_date),
  kind: String(row.kind ?? ""),
  status: String(row.status ?? "active"),
  ...(row.expires_at ? { expiresAt: row.expires_at instanceof Date ? row.expires_at.toISOString() : row.expires_at } : {}),
});

const cleanHall = (row: CalendarReadRow): CalendarReadRow => ({
  id: row.id,
  name: row.name,
  seatedCapacity: row.seated_capacity,
  floatingCapacity: row.floating_capacity,
});

const cleanSlot = (row: CalendarReadRow): CalendarReadRow => ({
  id: row.id,
  name: row.name,
  startsAt: row.starts_at,
  endsAt: row.ends_at,
  setupBufferMinutes: row.setup_buffer_minutes,
  cleanupBufferMinutes: row.cleanup_buffer_minutes,
});

/** Register the read-only, tenant-scoped range endpoint. It intentionally has no SSE loop. */
export function registerCalendarReadRoutes(router: Router, deps: CalendarReadDeps): void {
  router.get("/calendar", deps.requireAuth, async (req, res, next) => {
    try {
      const parsed = dateQuery.safeParse(req.query);
      if (!parsed.success) {
        deps.fail(res, 400, "VALIDATION_ERROR", "Calendar range must include from and to as YYYY-MM-DD", parsed.error.flatten().fieldErrors);
        return;
      }
      let from: Date;
      let to: Date;
      try {
        from = parseDateString(parsed.data.from);
        to = parseDateString(parsed.data.to);
      } catch {
        deps.fail(res, 400, "VALIDATION_ERROR", "Calendar range must contain valid dates");
        return;
      }
      if (to < from) {
        deps.fail(res, 400, "VALIDATION_ERROR", "Calendar to date must not precede from date");
        return;
      }
      const days = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
      if (days > 366) {
        deps.fail(res, 400, "RANGE_TOO_LARGE", "Calendar reads are limited to 366 days");
        return;
      }
      const identity = deps.requireVenue(req, res);
      if (!identity?.venueId) return;
      if (!["owner", "manager", "front desk", "accountant"].includes(String(identity.role))) return deps.fail(res, 403, "FORBIDDEN", "Only permitted venue staff can read the full calendar.");
      const venueId = identity.venueId;
      const [halls, slots, occupancies, muhurthamDays] = await Promise.all([
        deps.query("SELECT id,name,seated_capacity,floating_capacity FROM mantapa_halls WHERE venue_id=? AND active=1 ORDER BY id", [venueId]),
        deps.query("SELECT id,name,starts_at,ends_at,setup_buffer_minutes,cleanup_buffer_minutes FROM mantapa_slots WHERE venue_id=? AND active=1 ORDER BY starts_at,id", [venueId]),
        deps.query(
          "SELECT o.id,o.hall_id,o.slot_id,o.event_date,o.kind,o.status,h.expires_at FROM mantapa_occupancies o LEFT JOIN mantapa_holds h ON h.id=o.holder_id AND h.venue_id=o.venue_id AND o.kind='hold' WHERE o.venue_id=? AND o.event_date>=? AND o.event_date<=? AND o.status='active' AND (o.kind<>'hold' OR (h.id=o.holder_id AND h.status='active' AND h.expires_at>NOW())) ORDER BY o.event_date,o.hall_id,o.slot_id,o.id",
          [venueId, parsed.data.from, parsed.data.to]
        ),
        deps.query(
          "SELECT id,event_date,label,source FROM mantapa_muhurtham_days WHERE venue_id=? AND event_date>=? AND event_date<=? AND active=1 ORDER BY event_date,id",
          [venueId, parsed.data.from, parsed.data.to]
        ),
      ]);
      deps.result(res, {
        from: parsed.data.from,
        to: parsed.data.to,
        complete: true,
        knownDates: Array.from({ length: days }, (_, index) => {
          const day = new Date(from);
          day.setDate(day.getDate() + index);
          return toDateString(day);
        }),
        halls: halls.map(cleanHall),
        slots: slots.map(cleanSlot),
        occupancies: occupancies.map(clean),
        muhurthamDays: muhurthamDays.map((row) => ({
          id: row.id,
          date: dateOnly(row.event_date),
          label: row.label,
          source: row.source,
        })),
      });
    } catch (error) {
      next(error);
    }
  });
}
