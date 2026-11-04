import { recruitment } from "./site";
import { recruitmentContract } from "@/lib/recruitment/contract";
// Explicit curated import; the publication store does not replace existing units.
export const originalRecruitment = recruitmentContract.parse({
  semester: recruitment.semester,
  status: recruitment.isOpen ? "open" : "closed",
  title: recruitment.title,
  description: recruitment.description,
  applicationUrl: "",
});
