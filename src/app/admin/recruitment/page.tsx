import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ownerRecruitment } from "@/features/recruitment/server";
import { AdminAccessError } from "@/lib/auth/server";
import { RecruitmentEditor } from "@/features/recruitment/RecruitmentEditor";

export default async function RecruitmentEditorPage() {
  const state = await ownerRecruitment(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return <RecruitmentEditor initial={state} />;
}
