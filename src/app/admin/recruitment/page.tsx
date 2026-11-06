import { headers } from "next/headers";
import { ownerRecruitment } from "@/lib/recruitment/server";
import { redirectForAdminAccess } from "@/lib/auth/server";
import { RecruitmentEditor } from "./RecruitmentEditor";
export default async function RecruitmentEditorPage() {
  const state = await ownerRecruitment(await headers()).catch((error) => {
    redirectForAdminAccess(error);
  });
  return <RecruitmentEditor initial={state} />;
}
