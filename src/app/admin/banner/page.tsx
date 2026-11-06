import { headers } from "next/headers";
import { redirectForAdminAccess } from "@/lib/auth/server";
import { ownerBanner } from "@/lib/banner/server";
import { BannerEditor } from "./BannerEditor";
export default async function BannerPage() {
  const state = await ownerBanner(await headers()).catch((error) => {
    redirectForAdminAccess(error);
  });
  return <BannerEditor initial={state} />;
}
