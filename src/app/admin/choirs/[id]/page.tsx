import { headers } from "next/headers";
import { redirectForAdminAccess } from "@/lib/auth/server";
import { ownerChoir } from "@/lib/choirs/server";
import { ownerImages } from "@/lib/media/server";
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
    ownerImages(h),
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
