import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerConcert } from "@/lib/concerts/server";
import { AdminAccessError } from "@/lib/auth/server";
import { ownerImages } from "@/lib/media/server";
import { ConcertEditor } from "./ConcertEditor";
export default async function ConcertEditorPage() {
  const state = await ownerConcert(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return (
    <ConcertEditor
      initial={state}
      images={await ownerImages(await headers())}
    />
  );
}
