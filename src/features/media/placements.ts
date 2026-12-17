import { sql, type SQLWrapper } from "drizzle-orm";
import { publicationUnits } from "@/db/schema";

/** Images inside a rich text field, at any depth. */
function richTextImages(field: string) {
  return `$.${field}.** ? (@.type == "image").attrs.src`;
}

const placementPaths = {
  about: [richTextImages("body")],
  announcement: ["$.image", richTextImages("body")],
  choir: [
    "$.image",
    "$.conductorImage",
    richTextImages("longDescription"),
    richTextImages("conductorAbout"),
  ],
  "front-page": ["$.image"],
  // Old Contacts snapshots stored the contacts array at the root.
  contacts: ["$.contacts[*].image", "$[*].image"],
};

export function imagePlacementAddresses(snapshot: SQLWrapper) {
  const placements = Object.entries(placementPaths).map(([kind, paths]) => {
    const values = paths.map(
      (path) =>
        sql`coalesce(jsonb_path_query_array(${snapshot}, ${`strict ${path}`}::jsonpath, '{}'::jsonb, true), '[]'::jsonb)`,
    );
    return sql`when ${kind} then ${sql.join(values, sql` || `)}`;
  });
  return sql`case ${publicationUnits.kind} ${sql.join(placements, sql` `)} else '[]'::jsonb end`;
}

export function hasImagePlacement(snapshot: SQLWrapper, address: string) {
  return sql<boolean>`(${imagePlacementAddresses(snapshot)}) @> jsonb_build_array(${address}::text)`;
}
