import type { PublicationContract } from "@/lib/publication/store";
import { PublicationError } from "@/lib/publication/store";

export type RecruitmentContent = {
  semester: string;
  status: "open" | "closed";
  // Keep legacy copy in snapshots even though the heading is curated in code.
  title: string;
  description: string;
  applicationText: string;
  applicationUrl: string;
  interestText: string;
  interestUrl: string;
};
export const recruitmentId = "recruitment:joint";
export const recruitmentContract: PublicationContract<RecruitmentContent> = {
  parse(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new PublicationError("Ogiltigt innehåll.", 422);
    const input = value as Record<string, unknown>;
    if (input.status !== "open" && input.status !== "closed")
      throw new PublicationError("Välj öppen eller stängd ansökan.", 422);
    function text(value: unknown, required = true) {
      if (
        typeof value !== "string" ||
        value.length > 10000 ||
        (required && !value.trim())
      )
        throw new PublicationError("Fyll i alla textfält.", 422);
      return value.trim();
    }
    function link(value: unknown) {
      const result = text(value, false);
      if (result) {
        try {
          const url = new URL(result);
          if (url.protocol !== "https:" || url.username || url.password)
            throw new Error();
        } catch {
          throw new PublicationError(
            "Länken måste vara en fullständig https-adress.",
            422,
          );
        }
      }
      return result;
    }
    const description = text(
      input.description ?? input.applicationText ?? input.interestText ?? "",
      false,
    );
    return {
      semester: text(input.semester),
      status: input.status,
      title: text(input.title ?? "", false),
      description,
      applicationText: text(input.applicationText ?? description, false),
      applicationUrl: link(input.applicationUrl ?? ""),
      interestText: text(input.interestText ?? description, false),
      interestUrl: link(input.interestUrl ?? ""),
    };
  },
  async validateReferences() {},
  validatePublication: validateRecruitmentPublication,
};
export function validateRecruitmentPublication(content: RecruitmentContent) {
  const selected = selectedRecruitment(content);
  if (!selected.text || !selected.url)
    throw new PublicationError(
      "Ange text och länk för den valda ansökningsstatusen före publicering.",
      422,
    );
}
export function selectedRecruitment(content: RecruitmentContent) {
  return content.status === "open"
    ? { text: content.applicationText, url: content.applicationUrl }
    : { text: content.interestText, url: content.interestUrl };
}
