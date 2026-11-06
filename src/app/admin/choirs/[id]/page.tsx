import { headers } from "next/headers";
import { redirectForAdminAccess } from "@/lib/auth/server";
import { ownerChoir } from "@/lib/choirs/server";
import { editorImages } from "@/lib/media/server";
import { choirs } from "@/content/site";
import { ChoirEditor } from "./ChoirEditor";
export default async function ChoirEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const h = await headers();
  const [state, images] = await Promise.all([
    ownerChoir(h, id),
    editorImages(h, "choir.manage"),
  ]).catch((e) => {
    redirectForAdminAccess(e);
  });
  return (
    <ChoirEditor
      id={id}
      name={choirs.find((c) => c.id === id)!.name}
      initial={state}
      images={images}
    />
  );
}
