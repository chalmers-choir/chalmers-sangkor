import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerConcert, ownerConcerts } from "@/lib/concerts/server";
import { ownerImages } from "@/lib/media/server";
import { AdminAccessError } from "@/lib/auth/server";
import { ConcertEditor } from "./ConcertEditor";
import { ConcertCollection } from "./ConcertCollection";
export default async function ConcertEditorPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  const accessFailure = (error: unknown): never => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  };
  if (id) {
    const h = await headers();
    const [state, images] = await Promise.all([
      ownerConcert(h, id),
      ownerImages(h),
    ]).catch(accessFailure);
    return <ConcertEditor key={id} initial={state} images={images} />;
  }
  const concerts = await ownerConcerts(await headers()).catch(accessFailure);
  return <ConcertCollection initial={concerts} />;
}
