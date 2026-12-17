import { PreviewNotice } from "@/components/admin/PreviewNotice";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CskAbout } from "@/features/about/CskAbout";
import { AdminAccessError } from "@/lib/auth/server";
import { ownerAbout } from "@/features/about/server";

export const metadata = {
  title: "Förhandsvisning av Chalmers Sångkör",
  robots: { index: false, follow: false },
};

export default async function AboutPreview() {
  const state = await ownerAbout(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return (
    <>
      <PreviewNotice title="Om Chalmers Sångkör" backHref="/admin/pages/about/">
        Sparat utkast, version {state.version}.
      </PreviewNotice>
      <CskAbout content={state.working} preview />
    </>
  );
}
