import { eq } from "drizzle-orm";
import { mediaVersions } from "@/db/schema";
import type { PublicationTransaction } from "@/lib/publication/store";
import { PublicationError } from "@/lib/publication/store";
import { imageVersion } from "./contract";
export async function validateImageReference(
  address: string,
  tx: PublicationTransaction,
) {
  const id = imageVersion(address);
  if (!id) throw new PublicationError("Välj en bild ur bildbiblioteket.", 422);
  const [row] = await tx
    .select()
    .from(mediaVersions)
    .where(eq(mediaVersions.id, id))
    .for("share");
  if (!row?.ready)
    throw new PublicationError(
      "Bilden är inte färdigkontrollerad i bildbiblioteket.",
      422,
    );
}
