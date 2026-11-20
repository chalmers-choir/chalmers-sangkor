import { and, eq } from "drizzle-orm";
import { mediaVersions } from "@/db/schema";
import type { PublicationTransaction } from "@/lib/publication/store";
import { PublicationError } from "@/lib/publication/store";
import { imageVersion } from "./contract";

const chooseLibraryImage = "Välj en bild ur bildbiblioteket.";

async function lockImage(id: string, tx: PublicationTransaction) {
  const [image] = await tx
    .select({ alt: mediaVersions.alt, credit: mediaVersions.credit })
    .from(mediaVersions)
    .where(
      and(
        eq(mediaVersions.id, id),
        eq(mediaVersions.ready, true),
        eq(mediaVersions.deletionPending, false),
      ),
    )
    .for("share");
  return image;
}

export async function imageAttribution(
  tx: PublicationTransaction,
  address: string,
  previous?: { image: string; alt: string; credit: string },
  unavailable = chooseLibraryImage,
) {
  if (previous && address === previous.image)
    return { alt: previous.alt, credit: previous.credit };
  if (!address) return { alt: "", credit: "" };
  const id = imageVersion(address);
  const image = id && (await lockImage(id, tx));
  if (!image) throw new PublicationError(unavailable, 422);
  return image;
}

export async function validateImageReference(
  address: string,
  tx: PublicationTransaction,
) {
  const id = imageVersion(address);
  if (!id) throw new PublicationError(chooseLibraryImage, 422);
  if (!(await lockImage(id, tx)))
    throw new PublicationError(
      "Bilden är inte färdigkontrollerad i bildbiblioteket.",
      422,
    );
}
