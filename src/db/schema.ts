import { sql } from "drizzle-orm";
import {
  boolean,
  integer,
  jsonb,
  check,
  index,
  uniqueIndex,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// CSK Hub, CLI and local development identities are keyed by (issuer, subject).
export const adminActor = pgTable(
  "admin_actor",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    providerIssuer: text("provider_issuer").notNull(),
    providerSubject: text("provider_subject").notNull(),
    displayName: text("display_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("admin_actor_provider_identity_idx").on(
      table.providerIssuer,
      table.providerSubject,
    ),
  ],
);

// Only SHA-256 digests of session tokens and sign-in codes are stored.
export const adminSession = pgTable(
  "admin_session",
  {
    tokenDigest: text("token_digest").primaryKey(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => adminActor.id, { onDelete: "cascade" }),
    hubAuthorized: boolean("hub_authorized").notNull().default(false),
    hubSessionId: text("hub_session_id"),
    hubLoginStartedAt: timestamp("hub_login_started_at", {
      withTimezone: true,
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("admin_session_actor_idx").on(table.actorId)],
);

// Login state digests and verified logout identifiers are claimed atomically.
export const adminLoginReplay = pgTable("admin_login_replay", {
  digest: text("digest").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const adminLogoutReplay = pgTable(
  "admin_logout_replay",
  {
    issuer: text("issuer").notNull(),
    jti: text("jti").notNull(),
    subject: text("subject"),
    sid: text("sid"),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.issuer, table.jti] })],
);

export const adminSignInCode = pgTable(
  "admin_sign_in_code",
  {
    codeDigest: text("code_digest").primaryKey(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => adminActor.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("admin_sign_in_code_actor_idx").on(table.actorId)],
);

// Permission belongs to the actor, independently of how it signs in.
// One fixed primary key makes concurrent attempts to create a second owner fail.
export const websiteAdministrator = pgTable(
  "website_administrator",
  {
    permission: text("permission").primaryKey().default("owner"),
    actorId: uuid("actor_id")
      .notNull()
      .unique()
      .references(() => adminActor.id, { onDelete: "restrict" }),
  },
  () => [
    // Preserve the qualified check expression in the converted migration history.
    check(
      "website_administrator_single_owner",
      sql`"website_administrator"."permission" = 'owner'`,
    ),
  ],
);

// Each row is one independently published unit. JSON snapshots move together.
export const publicationUnits = pgTable("publication_unit", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(),
  hidden: boolean("hidden").notNull().default(false),
  working: jsonb("working").notNull(),
  current: jsonb("current"),
  previous: jsonb("previous"),
  version: integer("version").notNull().default(1),
  refreshRevision: integer("refresh_revision"),
  paths: jsonb("paths").$type<string[]>().notNull(),
  savedAt: timestamp("saved_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
});

// Stable library identity is separate from each immutable original/version.
export const media = pgTable("media", {
  id: uuid("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const mediaVersions = pgTable("media_version", {
  id: uuid("id").primaryKey(),
  mediaId: uuid("media_id")
    .notNull()
    .references(() => media.id, { onDelete: "restrict" }),
  pathname: text("pathname").notNull().unique(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull(),
  width: integer("width"),
  height: integer("height"),
  alt: text("alt").notNull(),
  credit: text("credit").notNull(),
  revision: integer("revision").notNull().default(1),
  ready: boolean("ready").notNull().default(false),
  deletionPending: boolean("deletion_pending").notNull().default(false),
  cleanupComplete: boolean("cleanup_complete").notNull().default(false),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Derived from Bookie, which owns Concerts: the last feed that validated, per
// Bookie origin. Read only while Bookie cannot be reached.
export const bookieFeedSnapshots = pgTable("bookie_feed_snapshot", {
  origin: text("origin").primaryKey(),
  concerts: jsonb("concerts").notNull(),
  syncedAt: timestamp("synced_at", { withTimezone: true }).notNull(),
});
