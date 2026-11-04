import "server-only";
import { connection } from "next/server";
import { authServices, requireWebsiteOwner } from "@/lib/auth/server";
import { PublicationError, publicationStore } from "@/lib/publication/store";
import { contactsContract, contactsId } from "./contract";
function store() {
  return publicationStore(authServices().db, "contacts", contactsContract);
}
export async function readPublishedContacts() {
  await connection();
  return store().published(contactsId);
}
export async function ownerContacts(headers: Headers) {
  await requireWebsiteOwner(headers);
  return store().read(contactsId);
}
export async function mutateContacts(
  headers: Headers,
  operation: "save" | "publish" | "restore" | "refresh",
  expected: number,
  content: unknown,
  invalidate: (paths: string[]) => Promise<void>,
) {
  await requireWebsiteOwner(headers);
  if (
    !["save", "publish", "restore", "refresh"].includes(operation) ||
    !Number.isSafeInteger(expected) ||
    expected < 1
  )
    throw new PublicationError("Ogiltig åtgärd.", 422);
  const publication = store();
  if (operation === "save")
    return {
      state: await publication.save(contactsId, expected, content),
      message: "Utkast sparat.",
    };
  if (operation === "publish") await publication.publish(contactsId, expected);
  if (operation === "restore") await publication.restore(contactsId, expected);
  try {
    await publication.refresh(contactsId, invalidate);
  } catch {
    return {
      state: await publication.read(contactsId),
      message:
        "Publiceringen är sparad, men uppdateringen av publika sidor väntar. Försök uppdatera igen.",
    };
  }
  return {
    state: await publication.read(contactsId),
    message:
      "Publiceringen är sparad och uppdatering har begärts. Redan öppna besökarsidor kan behöva laddas om.",
  };
}
