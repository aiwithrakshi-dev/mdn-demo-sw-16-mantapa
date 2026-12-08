/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import type { Pool } from "mysql2/promise";

const passwordHash = bcrypt.hashSync("Demo@12345", 12);
const portalHash = crypto.createHash("sha256").update("demo-family").digest("hex");
const date = (offset: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + offset); return d.toISOString().slice(0, 10); };
const nextFebruary = () => { const now = new Date(); const year = now.getMonth() > 1 ? now.getFullYear() + 1 : now.getFullYear(); return `${year}-02-14`; };
const exec = async (pool: Pool, sql: string, values: unknown[] = []) => { const [result] = await pool.query(sql, values as any); return result as { insertId?: number; affectedRows?: number }; };
const rows = async (pool: Pool, sql: string, values: unknown[] = []) => { const [result] = await pool.query(sql, values as any); return result as Array<Record<string, unknown>>; };

export async function seedMantapa(pool: Pool) {
  const applied = await rows(pool, "SELECT version FROM mantapa_seed_versions WHERE version='demo-v1' LIMIT 1");
  if (applied.length) return;
  await exec(pool, "ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) NULL, ADD COLUMN IF NOT EXISTS failed_logins INT NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS locked_until DATETIME NULL");

  const venue = async (name: string, slug: string, city: string, state: string) => {
    await exec(pool, "INSERT INTO mantapa_venues(name,slug,city,state_code,address,settings) VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name)", [name, slug, city, state, `${city}, India`, JSON.stringify({ demo: true, holdHours: 48, discountLimitPercent: 5, gstRate: 18, gstNote: "Demo values: confirm with your accountant" })]);
    return Number((await rows(pool, "SELECT id FROM mantapa_venues WHERE slug=?", [slug]))[0].id);
  };
  const kaveri = await venue("Kaveri Convention Centre (demo)", "kaveri-convention-centre-demo", "Hassan", "KA");
  const gokula = await venue("Gokula Kalyana Mantapa (demo)", "gokula-kalyana-mantapa-demo", "Mysuru", "KA");
  const accountRows = [
    ["owner@kavericonvention.demo", "Kaveri Owner", "owner", kaveri], ["manager@kavericonvention.demo", "Kaveri Manager", "manager", kaveri], ["desk@kavericonvention.demo", "Kaveri Front Desk", "front desk", kaveri], ["accounts@kavericonvention.demo", "Kaveri Accountant", "accountant", kaveri], ["orders@annapurnacaterers.demo", "Annapurna Orders", "vendor", kaveri], ["owner@gokulamantapa.demo", "Gokula Owner", "owner", gokula], ["admin@mantapa.demo", "Mantapa Admin", "admin", null],
  ] as const;
  for (const [email, name, userRole, venueId] of accountRows) {
    await exec(pool, "INSERT INTO users(openId,name,email,loginMethod,role,password_hash,failed_logins) VALUES(?,?,?,?,?,?,0) ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash),name=VALUES(name)", [email, name, email, "password", userRole === "admin" ? "admin" : "user", passwordHash]);
    const user = (await rows(pool, "SELECT id FROM users WHERE email=? ORDER BY id LIMIT 1", [email]))[0];
    if (venueId) await exec(pool, "INSERT INTO mantapa_memberships(user_id,venue_id,role) VALUES(?,?,?) ON DUPLICATE KEY UPDATE role=VALUES(role)", [user.id, venueId, userRole]);
  }
  const createHalls = async (venueId: number, names: Array<[string, number, number]>) => { const ids: number[] = []; for (const [name, seated, floating] of names) { await exec(pool, "INSERT INTO mantapa_halls(venue_id,name,seated_capacity,floating_capacity) SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM mantapa_halls WHERE venue_id=? AND name=?)", [venueId, name, seated, floating, venueId, name]); ids.push(Number((await rows(pool, "SELECT id FROM mantapa_halls WHERE venue_id=? AND name=?", [venueId, name]))[0].id)); } return ids; };
  const kHalls = await createHalls(kaveri, [["Main Hall", 1200, 1400], ["Mini Hall", 300, 360], ["Dining Hall", 600, 700], ["Lawn", 800, 1000]]);
  const gHalls = await createHalls(gokula, [["Gokula Hall", 700, 800]]);
  const createSlots = async (venueId: number, names: Array<[string, string, string]>) => { const ids: number[] = []; for (const [name, start, end] of names) { await exec(pool, "INSERT INTO mantapa_slots(venue_id,name,starts_at,ends_at) SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM mantapa_slots WHERE venue_id=? AND name=?)", [venueId, name, start, end, venueId, name]); ids.push(Number((await rows(pool, "SELECT id FROM mantapa_slots WHERE venue_id=? AND name=?", [venueId, name]))[0].id)); } return ids; };
  const kSlots = await createSlots(kaveri, [["Morning muhurtham", "06:00", "14:00"], ["Evening reception", "17:00", "23:00"], ["Full day", "06:00", "23:00"]]);
  const gSlots = await createSlots(gokula, [["Morning", "06:00", "14:00"], ["Evening", "17:00", "23:00"]]);

  for (let i = 0; i < 230; i++) { const eventDate = i < 60 ? date(20 + i * 3) : date(-20 - i * 2); await exec(pool, "INSERT INTO mantapa_enquiries(venue_id,name,phone,event_type,event_date,guest_count,source,stage) VALUES(?,?,?,?,?,?,?,?)", [kaveri, `Demo Family ${String(i + 1).padStart(3, "0")}`, `+9199000${String(10000 + i).slice(-5)}`, i % 3 ? "Wedding" : "Reception", eventDate, 100 + (i * 37) % 900, ["WhatsApp", "website", "walk-in", "call"][i % 4], ["New", "Contacted", "Site visit", "Quoted", "On hold", "Won", "Lost"][i % 7]]); }
  const enquiries = await rows(pool, "SELECT id,name FROM mantapa_enquiries WHERE venue_id=? ORDER BY id LIMIT 230", [kaveri]);
  const used = new Set<string>();
  const addBooking = async (venueId: number, enquiry: Record<string, unknown>, hallId: number, slotId: number, eventDate: string, status: string, portal = false) => {
    const key = `${hallId}:${slotId}:${eventDate}`; if (used.has(`${venueId}:${key}`)) return; used.add(`${venueId}:${key}`);
    const line = [{ description: "Hall and venue package", amount: 125000, gstRate: 18, sac: "9963" }];
    const tokenForQuote = portal ? portalHash : crypto.createHash("sha256").update(`demo-quote-${venueId}-${enquiry.id}-${eventDate}`).digest("hex");
    const quote = await exec(pool, "INSERT INTO mantapa_quotes(venue_id,enquiry_id,hall_id,slot_id,event_date,guest_count,status,subtotal_paise,tax_paise,total_paise,line_items,portal_token_hash,valid_until) VALUES(?,?,?,?,?,?,?,125000,22500,147500,?,?,DATE_ADD(CURDATE(),INTERVAL 30 DAY))", [venueId, enquiry.id, hallId, slotId, eventDate, 250, portal ? "accepted" : "approved", JSON.stringify(line), tokenForQuote]);
    const booking = await exec(pool, "INSERT INTO mantapa_bookings(venue_id,quote_id,enquiry_id,hall_id,slot_id,event_date,customer_name,guest_count,status) VALUES(?,?,?,?,?,?,?,?,?)", [venueId, quote.insertId, enquiry.id, hallId, slotId, eventDate, enquiry.name, 250, status]);
    await exec(pool, "INSERT INTO mantapa_occupancies(venue_id,hall_id,slot_id,event_date,kind,status,active_key,holder_id) VALUES(?,?,?,?,?,'active',?,?)", [venueId, hallId, slotId, eventDate, "booking", `${venueId}:${hallId}:${slotId}:${eventDate}`, booking.insertId]);
    await exec(pool, "INSERT INTO mantapa_payments(venue_id,booking_id,quote_id,amount_paise,mode,reference,status,received_on,recorded_by) VALUES(?,?,?,?,?,'DEMO-UTR-0001','verified',?,0)", [venueId, booking.insertId, quote.insertId, 50000, "UPI", eventDate]);
  };
  for (let i = 0; i < 170; i++) await addBooking(kaveri, enquiries[i] as Record<string, unknown>, kHalls[i % 4], kSlots[i % 2], date(-20 - i * 2), "completed");
  for (let i = 0; i < 60; i++) await addBooking(kaveri, enquiries[170 + i] as Record<string, unknown>, kHalls[i % 4], kSlots[i % 2], date(20 + i * 3), "confirmed", false);
  const febEnquiry = enquiries[0] as Record<string, unknown>;
  await addBooking(kaveri, febEnquiry, kHalls[0], kSlots[1], nextFebruary(), "confirmed", true);
  for (let i = 0; i < 18; i++) { const e = enquiries[(i + 40) % enquiries.length] as Record<string, unknown>; const eventDate = date(1 + i); const hold = await exec(pool, "INSERT INTO mantapa_holds(venue_id,enquiry_id,hall_id,slot_id,event_date,expires_at,status) VALUES(?,?,?,?,?,DATE_ADD(NOW(),INTERVAL ? HOUR),'active')", [kaveri, e.id, kHalls[i % 4], kSlots[i % 2], eventDate, i < 3 ? 4 : 48]); await exec(pool, "INSERT IGNORE INTO mantapa_occupancies(venue_id,hall_id,slot_id,event_date,kind,status,active_key,holder_id,holder_stage) VALUES(?,?,?,?,?,'active',?,?,?)", [kaveri, kHalls[i % 4], kSlots[i % 2], eventDate, "hold", `${kaveri}:${kHalls[i % 4]}:${kSlots[i % 2]}:${eventDate}`, hold.insertId, "On hold"]); }
  for (const [name, category] of [["Annapurna Caterers (demo)", "Catering"], ["Mallige Decor (demo)", "Decor"], ["Chitra Studio (demo)", "Photography"], ["Mangala Vadya (demo)", "Music"], ["Prakash Lights and Sound (demo)", "Lighting"]] as const) await exec(pool, "INSERT INTO mantapa_vendors(venue_id,name,category,phone,commission_percent) SELECT ?,?,?,?,5 WHERE NOT EXISTS (SELECT 1 FROM mantapa_vendors WHERE venue_id=? AND name=?)", [kaveri, name, category, "+919800000000", kaveri, name]);
  const vendorUser = (await rows(pool, "SELECT id FROM users WHERE email='orders@annapurnacaterers.demo' LIMIT 1"))[0];
  if (vendorUser) await exec(pool, "UPDATE mantapa_vendors SET user_id=? WHERE venue_id=? AND name='Annapurna Caterers (demo)'", [vendorUser.id, kaveri]);
  await exec(pool, "INSERT INTO mantapa_seed_versions(version) VALUES('demo-v1')");
}
