import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminAccessError } from "@/lib/auth/server";
import { ownerChoir } from "@/features/choirs/server";
import { ownerImages } from "@/features/media/server";
import { choirs } from "@/content/site";
import { ChoirEditor } from "@/features/choirs/ChoirEditor";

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
    if (e instanceof AdminAccessError) redirect("/admin/login/");
    throw e;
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
