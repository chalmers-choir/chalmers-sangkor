import { sql } from "drizzle-orm";
import {
  boolean,
  integer,
  jsonb,
  check,
  index,
  uniqueIndex,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const publicationStatus = pgEnum("publication_status", [
  "draft",
  "published",
]);

// Retained relational foundation; versioned publication snapshots own editorial state.
export const concerts = pgTable("concerts", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  publicationUnitId: text("publication_unit_id")
    .unique()
    .references(() => publicationUnits.id, { onDelete: "restrict" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  venue: text("venue").notNull(),
  address: text("address").notNull(),
  ticketUrl: text("ticket_url"),
  imagePath: text("image_path"),
  imageCredit: text("image_credit"),
  status: publicationStatus("status").notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const performances = pgTable(
  "performances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    concertId: uuid("concert_id")
      .notNull()
      .references(() => concerts.id, { onDelete: "cascade" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("performances_concert_id_idx").on(table.concertId)],
);

// Better Auth core schema, reviewed against installed 1.7.17 core models.
export const user = pgTable("auth_user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
export const session = pgTable(
  "auth_session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("auth_session_user_idx").on(table.userId)],
);
export const account = pgTable(
  "auth_account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    password: text("password"),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("auth_account_user_idx").on(table.userId),
    uniqueIndex("auth_account_provider_identity_idx").on(
      table.providerId,
      table.accountId,
    ),
  ],
);
export const verification = pgTable(
  "auth_verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("auth_verification_identifier_idx").on(table.identifier)],
);

// Permission belongs to the stable user identity, independently of providers.
// One fixed primary key makes concurrent attempts to create a second owner fail.
export const websiteAdministrator = pgTable(
  "website_administrator",
  {
    permission: text("permission").primaryKey().default("owner"),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "restrict" }),
  },
  (table) => [
    check(
      "website_administrator_single_owner",
      sql`${table.permission} = 'owner'`,
    ),
  ],
);

// Each row is one independently published unit. JSON snapshots move together.
export const publicationUnits = pgTable(
  "publication_unit",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(),
    hidden: boolean("hidden").notNull().default(false),
    working: jsonb("working").notNull(),
    current: jsonb("current"),
    previous: jsonb("previous"),
    version: integer("version").notNull().default(1),
    refreshRevision: integer("refresh_revision"),
    paths: jsonb("paths").$type<string[]>().notNull(),
    savedAt: timestamp("saved_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("publication_concert_slug_idx")
      .on(sql`(${table.working}->>'slug')`)
      .where(sql`${table.kind} = 'concert'`),
  ],
);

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
