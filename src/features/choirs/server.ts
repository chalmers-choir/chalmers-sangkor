import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { choirs } from "@/content/site";
import {
  imageAttribution,
  richTextAttribution,
} from "@/features/media/reference";
import { publicationEditor } from "@/lib/publication/editor";
import { invalidatePublication } from "@/lib/publication/invalidate";

import { choirContract, choirId, choirIds } from "./contract";
import { originalChoirs } from "./seed";

const editor = publicationEditor({
  kind: "choir",
  contract: choirContract,

  async prepareDraft(draft, previous, tx) {
    const photo = await imageAttribution(tx, draft.image, previous);
    const conductor = await imageAttribution(
      tx,
      draft.conductorImage,
      {
        image: previous.conductorImage,
        alt: previous.conductorImageAlt,
        credit: previous.conductorImageCredit,
      },
      "Välj en bild på dirigenten ur bildbiblioteket.",
    );

    return {
      ...draft,
      ...photo,
      longDescription: await richTextAttribution(tx, draft.longDescription),
      conductorAbout: await richTextAttribution(tx, draft.conductorAbout),
      conductorImageAlt: conductor.alt,
      conductorImageCredit: conductor.credit,
    };
  },

  // A choir appears on the home, about, its own and the recruitment page.
  invalidate(paths, id) {
    const choir = choirs.find((item) => `choir:${item.id}` === id)!;
    const choirPaths = [
      "/",
      "/om-oss/",
      `/om-oss/${choir.aboutSlug}/`,
      "/sok-till-koren/",
    ];

    return invalidatePublication([...new Set([...paths, ...choirPaths])]);
  },
});

/** A choir that nobody has published yet has its initial texts and a static photo. */
export async function readPublishedChoirs() {
  "use cache";
  cacheLife("days");
  cacheTag("publications");

  const store = editor.store();
  const contents = await Promise.all(
    choirIds.map((id) => store.published(`choir:${id}`)),
  );

  return choirs.map((choir, index) => {
    const { content } = originalChoirs.find(({ id }) => id === choir.id)!;
    const unpublished = { ...content, image: choir.image };
    return { ...choir, ...(contents[index] ?? unpublished) };
  });
}

export function ownerChoir(headers: Headers, id: string) {
  return editor.readForOwner(headers, `choir:${choirId(id)}`);
}

export function mutateChoir(headers: Headers, id: string, input: unknown) {
  return editor.mutate(headers, `choir:${choirId(id)}`, input);
}
