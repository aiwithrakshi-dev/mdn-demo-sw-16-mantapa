/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { bigint, date, datetime, index, int, json, mysqlTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const mantapaVenues = mysqlTable("mantapa_venues", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  name: varchar("name", { length: 180 }).notNull(), slug: varchar("slug", { length: 180 }).notNull(), city: varchar("city", { length: 100 }).notNull(), stateCode: varchar("state_code", { length: 2 }).notNull(), address: varchar("address", { length: 500 }), settings: json("settings").notNull(), createdAt: timestamp("created_at").defaultNow().notNull(), updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
}, table => ({ slugUnique: uniqueIndex("uq_mantapa_venue_slug").on(table.slug) }));

export const mantapaMemberships = mysqlTable("mantapa_memberships", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(), userId: int("user_id").notNull(), venueId: bigint("venue_id", { mode: "number", unsigned: true }).notNull(), role: varchar("role", { length: 32 }).notNull(), createdAt: timestamp("created_at").defaultNow().notNull(),
}, table => ({ scope: uniqueIndex("uq_mantapa_membership").on(table.userId, table.venueId), venue: index("ix_mantapa_membership_venue").on(table.venueId) }));

export const mantapaSessions = mysqlTable("mantapa_sessions", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(), userId: int("user_id").notNull(), tokenHash: varchar("token_hash", { length: 64 }).notNull(), expiresAt: datetime("expires_at").notNull(), createdAt: timestamp("created_at").defaultNow().notNull(), lastSeenAt: timestamp("last_seen_at").defaultNow().notNull(),
}, table => ({ tokenUnique: uniqueIndex("uq_mantapa_session_token").on(table.tokenHash), expiry: index("ix_mantapa_session_expiry").on(table.expiresAt) }));

export const mantapaOccupancies = mysqlTable("mantapa_occupancies", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(), venueId: bigint("venue_id", { mode: "number", unsigned: true }).notNull(), hallId: bigint("hall_id", { mode: "number", unsigned: true }).notNull(), slotId: bigint("slot_id", { mode: "number", unsigned: true }).notNull(), eventDate: date("event_date").notNull(), kind: varchar("kind", { length: 16 }).notNull(), status: varchar("status", { length: 24 }).notNull(), activeKey: varchar("active_key", { length: 180 }), holderId: bigint("holder_id", { mode: "number", unsigned: true }), holderStage: varchar("holder_stage", { length: 40 }), createdAt: timestamp("created_at").defaultNow().notNull(), updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
}, table => ({ active: uniqueIndex("uq_mantapa_active_occupancy").on(table.activeKey), day: index("ix_mantapa_occupancy_day").on(table.venueId, table.eventDate) }));

export type MantapaVenue = typeof mantapaVenues.$inferSelect;
export type MantapaMembership = typeof mantapaMemberships.$inferSelect;
export type MantapaSession = typeof mantapaSessions.$inferSelect;
export type MantapaOccupancy = typeof mantapaOccupancies.$inferSelect;
