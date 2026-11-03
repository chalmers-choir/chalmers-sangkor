import {
  index,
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

// Foundation for the future admin. Public pages currently use src/content/site.ts.
export const concerts = pgTable("concerts", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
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
