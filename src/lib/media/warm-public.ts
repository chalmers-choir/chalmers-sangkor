import "server-only";
import { eq, isNotNull, and } from "drizzle-orm";
import { publicationUnits } from "@/db/schema";
import { authServices } from "@/lib/auth/server";
import { imageVersion } from "./contract";
import { library } from "./server";

// Populate the private Blob CDN for the current public inventory during build.
// Delivery still checks the current reference before serving any cached bytes.
export async function warmPublicImages() {
  const rows = await authServices()
    .db.select({ current: publicationUnits.current })
    .from(publicationUnits)
    .where(
      and(
        eq(publicationUnits.hidden, false),
        isNotNull(publicationUnits.current),
      ),
    );
  const ids = new Set<string>();
  function collect(value: unknown) {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach(collect);
      return;
    }
    for (const [key, child] of Object.entries(value)) {
      if (key === "image" && typeof child === "string") {
        const id = imageVersion(child);
        if (id) ids.add(id);
      }
      collect(child);
    }
  }
  rows.forEach(({ current }) => collect(current));
  for (const id of ids) {
    const result = await library().delivery(id, false);
    if (!result || result.statusCode !== 200 || !result.stream)
      throw new Error(`Unable to warm published image ${id}`);
    await new Response(result.stream).arrayBuffer();
  }
}
