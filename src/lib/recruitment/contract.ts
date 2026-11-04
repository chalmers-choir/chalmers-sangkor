import type { PublicationContract } from "@/lib/publication/store";
import { PublicationError } from "@/lib/publication/store";

export type RecruitmentContent = {
  semester: string;
  status: "open" | "closed";
  title: string;
  description: string;
  applicationUrl: string;
};
export const recruitmentId = "recruitment:joint";
export const recruitmentContract: PublicationContract<RecruitmentContent> = {
  parse(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new PublicationError("Ogiltigt innehåll.", 422);
    const input = value as Record<string, unknown>;
    for (const field of ["semester", "title", "description"]) {
      if (
        typeof input[field] !== "string" ||
        !(input[field] as string).trim() ||
        (input[field] as string).length > 10000
      )
        throw new PublicationError("Fyll i alla textfält.", 422);
    }
    if (input.status !== "open" && input.status !== "closed")
      throw new PublicationError("Välj öppen eller stängd ansökan.", 422);
    if (
      typeof input.applicationUrl !== "string" ||
      input.applicationUrl.length > 10000
    )
      throw new PublicationError("Ogiltig ansökningslänk.", 422);
    const applicationUrl = input.applicationUrl.trim();
    if (input.status === "open" && !applicationUrl)
      throw new PublicationError(
        "Ange en ansökningslänk när ansökan är öppen.",
        422,
      );
    try {
      if (!applicationUrl)
        return {
          semester: (input.semester as string).trim(),
          status: input.status,
          title: (input.title as string).trim(),
          description: (input.description as string).trim(),
          applicationUrl,
        };
      const url = new URL(applicationUrl);
      if (url.protocol !== "https:" || url.username || url.password)
        throw new Error();
    } catch {
      throw new PublicationError(
        "Ansökningslänken måste vara en fullständig https-adress.",
        422,
      );
    }
    return {
      semester: (input.semester as string).trim(),
      status: input.status,
      title: (input.title as string).trim(),
      description: (input.description as string).trim(),
      applicationUrl,
    };
  },
  async validateReferences() {},
};
