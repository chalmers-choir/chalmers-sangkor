import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminAccessError } from "@/lib/auth/server";
import { ownerBanner } from "@/features/banner/server";
import { BannerEditor } from "@/features/banner/BannerEditor";

export default async function BannerPage() {
  const state = await ownerBanner(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return <BannerEditor initial={state} />;
}
