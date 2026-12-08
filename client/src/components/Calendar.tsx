/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { ChevronLeft, ChevronRight, Clock3, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import "../styles/workspace-base.css";
import "../styles/workspace.css";
import "../styles/calendar.css";
import "../styles/calendar-a11y.css";

import "../styles/verification-fixes.css";
import { useCalendarRead } from "../hooks/useCalendarRead";

type AnyRecord = Record<string, any>;
export type CalendarProps = {
  occupancies?: AnyRecord[];
  halls?: AnyRecord[];
  slots?: AnyRecord[];
  month?: Date;
  compact?: boolean;
  onDay?: (date: string) => void;
  muhurthamDays?: AnyRecord[];
  holds?: AnyRecord[];
  /** Dates covered by a complete status/availability grid. Never infer this from an occupancy-only list. */
  availabilityKnown?: string[];
  /** Set to the authenticated ranged read route when the host has wired it. */
  calendarReadEndpoint?: string | false;
};

const idOf = (item: AnyRecord) => item?.id || item?._id || item?.uuid;
const first = (...values: unknown[]): any => values.find((value) => value !== undefined && value !== null && value !== "");
const dateKey = (value: unknown) => {
  if (!value) return "";
  const raw = String(value);
  return raw.length >= 10 ? raw.slice(0, 10) : raw;
};
const localDateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const label = (value: unknown) => String(value || "—").replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

/** Occupancy state is derived from its kind first; status=active alone never means booked. */
export function statusOf(item: AnyRecord): "booked" | "hold" | "blocked" | "free" {
  const kind = String(first(item.kind, item.occupancyKind, item.occupancy_kind, "")).toLowerCase();
  if (kind.includes("book")) return "booked";
  if (kind.includes("hold") || kind.includes("few")) return "hold";
  if (kind.includes("block")) return "blocked";
  const status = String(first(item.status, "")).toLowerCase();
  if (status.includes("book")) return "booked";
  if (status.includes("hold") || status.includes("few")) return "hold";
  if (status.includes("block")) return "blocked";
  return "free";
}

const isActive = (item: AnyRecord) => {
  const status = String(first(item.status, "active")).toLowerCase();
  const kind = String(first(item.kind, item.occupancyKind, item.occupancy_kind, "")).toLowerCase();
  if (kind === "free" || status === "free") return false;
  return ["active", "booked", "held", "hold", "blocked", "few slots left"].includes(status);
};
const stateLabel = (state: "booked" | "hold" | "blocked" | "free" | "unknown") => ({ free: "Free", hold: "Hold", booked: "Booked", blocked: "Blocked", unknown: "Unknown" }[state]);
const slotLabel = (slot: AnyRecord) => String(first(slot.name, slot.title, "Slot"));
const hallLabel = (hall: AnyRecord) => String(first(hall.name, hall.title, "Hall"));

/** The displayed state obeys the same buffered interval rule as the server. */
export function occupancyForSlot(records: AnyRecord[], hallId: unknown, slot: AnyRecord, slots: AnyRecord[]) {
  const minutes = (value: unknown) => { const match = String(value ?? "").match(/^(\d{1,2}):(\d{2})/); return match ? Number(match[1]) * 60 + Number(match[2]) : null; };
  const bounds = (item: AnyRecord) => {
    const start = minutes(first(item.startsAt, item.starts_at, item.startTime));
    const end = minutes(first(item.endsAt, item.ends_at, item.endTime));
    return start === null || end === null ? null : [start - Number(item.setupBufferMinutes ?? item.setup_buffer_minutes ?? 0), end + Number(item.cleanupBufferMinutes ?? item.cleanup_buffer_minutes ?? 0)];
  };
  const candidate = bounds(slot);
  const matching = records.filter(item => isActive(item) && String(first(item.hallId, item.hall_id, item.hall?.id)) === String(hallId) && (() => {
    const existingId = first(item.slotId, item.slot_id, item.slot?.id);
    if (String(existingId) === String(idOf(slot))) return true;
    const existing = bounds(slots.find(s => String(idOf(s)) === String(existingId)) ?? {});
    return Boolean(candidate && existing && existing[0] < candidate[1] && existing[1] > candidate[0]);
  })());
  return matching.sort((a, b) => ({ booked: 0, blocked: 1, hold: 2, free: 3 }[statusOf(a)] - { booked: 0, blocked: 1, hold: 2, free: 3 }[statusOf(b)]))[0];
}

function isMuhurtham(item: AnyRecord) {
  return Boolean(first(item.muhurtham, item.isMuhurtham, item.is_muhurtham, item.muhurthamDay));
}

function monthBounds(month: Date) {
  return {
    from: localDateKey(new Date(month.getFullYear(), month.getMonth(), 1)),
    to: localDateKey(new Date(month.getFullYear(), month.getMonth() + 1, 0)),
  };
}

/** A status grid is authoritative only when every configured hall/slot cell is returned for the date. */
function fullGridKnownDates(records: AnyRecord[], halls: AnyRecord[], slots: AnyRecord[]) {
  if (!halls.length || !slots.length) return new Set<string>();
  const required = new Set(halls.flatMap(hall => slots.map(slot => `${String(idOf(hall))}:${String(idOf(slot))}`)));
  const byDate = new Map<string, Set<string>>();
  records.forEach(record => {
    const date = dateKey(first(record.date, record.eventDate, record.event_date));
    const hallId = first(record.hallId, record.hall_id);
    const slotId = first(record.slotId, record.slot_id);
    if (!date || hallId === undefined || hallId === null || slotId === undefined || slotId === null) return;
    const cells = byDate.get(date) || new Set<string>();
    cells.add(`${String(hallId)}:${String(slotId)}`);
    byDate.set(date, cells);
  });
  return new Set(Array.from(byDate.entries()).filter(([, cells]) => Array.from(required).every(cell => cells.has(cell))).map(([date]) => date));
}

export function Calendar({ occupancies = [], halls = [], slots = [], muhurthamDays = [], holds = [], month: controlledMonth, compact = false, onDay, availabilityKnown = [], calendarReadEndpoint = false }: CalendarProps) {
  const [clock, setClock] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setClock(Date.now()), 30000); return () => window.clearInterval(timer); }, []);
  const countdown = (record: AnyRecord) => { const hold = holds.find(item => String(idOf(item)) === String(first(record.holderId, record.holder_id))); const end = Date.parse(String(first(record.expiresAt, record.expires_at, hold?.expiresAt, hold?.expires_at, ""))); if (!Number.isFinite(end)) return "Expiry unavailable"; const minutes = Math.max(0, Math.ceil((end - clock) / 60000)); return minutes === 0 ? "Expired · refreshing" : `Ends in ${Math.floor(minutes / 60)} h ${minutes % 60} m`; };
  const [internalMonth, setInternalMonth] = useState(() => controlledMonth || new Date());
  const month = controlledMonth || internalMonth;
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const leadingDays = (firstDay.getDay() + 6) % 7;
  const cells = Array.from({ length: leadingDays + daysInMonth }, (_, index) => index < leadingDays ? null : new Date(month.getFullYear(), month.getMonth(), index - leadingDays + 1));
  const range = monthBounds(month);
  const read = useCalendarRead({ from: range.from, to: range.to, endpoint: calendarReadEndpoint });
  const readReady = read.status === "ready" && read.data.complete === true;
  const rangeOccupancies = readReady ? (read.data.occupancies || []) : occupancies;
  const resolvedHalls = halls.length ? halls : (readReady ? read.data.halls || [] : []);
  const resolvedSlots = slots.length ? slots : (readReady ? read.data.slots || [] : []);
  const resolvedMuhurthamDays = muhurthamDays.length ? muhurthamDays : (readReady ? read.data.muhurthamDays || [] : []);
  const activeOccupancies = useMemo(() => rangeOccupancies.filter(isActive), [rangeOccupancies]);
  const hallIds = useMemo(() => resolvedHalls.map((hall) => String(idOf(hall))), [resolvedHalls]);
  const explicitKnown = useMemo(() => new Set([...availabilityKnown, ...fullGridKnownDates(occupancies, resolvedHalls, resolvedSlots)]), [availabilityKnown, occupancies, resolvedHalls, resolvedSlots]);
  const knownFor = (key: string) => readReady ? Boolean(read.data.knownDates?.includes(key)) : calendarReadEndpoint === false && explicitKnown.has(key);
  const occupiedFor = (day: Date) => activeOccupancies.filter((item) => dateKey(first(item.date, item.eventDate, item.event_date)) === localDateKey(day));
  const changeMonth = (amount: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + amount, 1);
    if (!controlledMonth) setInternalMonth(next);
  };
  const renderSlot = (hall: AnyRecord, slot: AnyRecord, records: AnyRecord[], known: boolean) => {
    const hallId = String(idOf(hall));
    const slotId = String(idOf(slot));
    const record = occupancyForSlot(records, hallId, slot, resolvedSlots);
    const state: "booked" | "hold" | "blocked" | "free" | "unknown" = record ? statusOf(record) : known ? "free" : "unknown";
    const expiry = record && state === "hold" ? countdown(record) : "";
    return <span className={`calendar-chip ${state}`} key={`${hallId}-${slotId}`} title={`${hallLabel(hall)} · ${slotLabel(slot)} · ${stateLabel(state)} ${expiry}`}><i />{stateLabel(state)} · {hallLabel(hall)} · {slotLabel(slot)}{record && state === "hold" && <><Clock3 size={12} aria-hidden="true" /> {expiry}</>}</span>;
  };
  return <div className={`mantapa-calendar ${compact ? "compact" : ""}`}>
    {<div className="calendar-month-head"><button aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={17} /></button><strong>{new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(month)}</strong><button aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={17} /></button></div>}
    <div className="calendar-weekdays">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day}>{day}</span>)}</div>
    <div className="calendar-grid">{cells.map((day, index) => {
      if (!day) return <div className="calendar-cell empty" key={`empty-${index}`} />;
      const key = localDateKey(day);
      const records = occupiedFor(day);
      const known = knownFor(key);
      const isToday = localDateKey(new Date()) === key;
      const totalSlots = resolvedHalls.length * resolvedSlots.length;
      const freeSlots = resolvedHalls.flatMap(hall => resolvedSlots.map(slot => !occupancyForSlot(records, idOf(hall), slot, resolvedSlots))).filter(Boolean).length;
      const publicSummary = !resolvedHalls.length || !resolvedSlots.length || !known ? "Ask venue" : freeSlots === totalSlots ? "Free" : freeSlots === 0 ? "Booked" : "Few slots left";
      const publicTone = publicSummary === "Booked" ? "booked" : publicSummary === "Few slots left" ? "hold" : publicSummary === "Free" ? "free" : "unknown";
      const muhurtham = records.some(isMuhurtham) || resolvedMuhurthamDays.some(item => dateKey(first(item.date, item.eventDate, item.event_date)) === key);
      const occupancyText = !known ? "availability unknown" : records.length ? `${records.length} occupied` : "free";
      return <button type="button" className={`calendar-cell ${selectedDay === key ? "selected" : ""} ${isToday ? "today" : ""}`} key={key} onClick={() => { setSelectedDay(key); onDay?.(key); }} aria-label={`${day.toLocaleDateString("en-IN", { dateStyle: "full" })}, ${compact ? publicSummary : occupancyText}`}>
        <div className="calendar-date"><b>{day.getDate()}</b>{muhurtham && <Sparkles size={12} className="muhurtham" />}</div>
        <div className="calendar-cell-content">{compact ? <><span className={`calendar-summary-dot ${publicTone}`} /><small>{publicSummary}</small></> : resolvedHalls.length && resolvedSlots.length ? resolvedHalls.flatMap((hall) => resolvedSlots.map((slot) => renderSlot(hall, slot, records, known))) : <span className="calendar-free-label">Calendar configuration unavailable</span>}</div>
      </button>;
    })}</div>
    {!compact && <div className="calendar-footer"><span><i className="calendar-key free" />Free</span><span><i className="calendar-key hold" />Hold with countdown</span><span><i className="calendar-key booked" />Booked</span><span><i className="calendar-key blocked" />Blocked</span><span><i className="calendar-key unknown" />Unknown</span>{resolvedHalls.length > 0 && resolvedSlots.length > 0 && <small>Every hall and slot is shown · open a day for actions</small>}</div>}
    {selectedDay && !compact && <div className="calendar-selected-note"><b>{new Intl.DateTimeFormat("en-IN", { dateStyle: "full" }).format(new Date(`${selectedDay}T12:00:00`))}</b><span>{!knownFor(selectedDay) ? "Availability has not been verified for this date." : occupiedFor(new Date(`${selectedDay}T12:00:00`)).length ? "Review this day to pencil or release a slot." : "Every returned hall and slot is free for this date."}</span></div>}
    {hallIds.length === 0 && !compact && <span className="sr-only">Hall data is not available yet.</span>}
  </div>;
}

export default Calendar;
