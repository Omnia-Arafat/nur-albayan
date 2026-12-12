import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Wrong student PINs, one row per class code and username (kept as a hash, never the names themselves), shared by
 * every server so the short lock after a few misses holds wherever the next try lands. A row whose lock has run out
 * counts as no misses and is cleared away by the next miss.
 */
export const pinMisses = pgTable(
  "pin_misses",
  {
    key: text("key").primaryKey(),
    misses: integer("misses").notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }).notNull(),
  },
  (t) => [index("pin_misses_until_idx").on(t.lockedUntil)],
);
