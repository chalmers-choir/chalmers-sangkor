import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerConcert, ownerConcerts } from "@/lib/concerts/server";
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
    const state = await ownerConcert(await headers(), id).catch(accessFailure);
    return <ConcertEditor key={id} initial={state} />;
  }
  const concerts = await ownerConcerts(await headers()).catch(accessFailure);
  return <ConcertCollection initial={concerts} />;
}
