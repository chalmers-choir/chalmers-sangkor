import { originalFaqs } from "@/features/faqs/seed";
import { readPublishedFaqs } from "@/features/faqs/server";
import { readPublishedChoirs } from "@/features/choirs/server";
import { rehearsalFaqId, type Faq as FaqEntry } from "@/features/faqs/contract";
import { FaqAccordion } from "./FaqAccordion";

export async function Faq({ entries }: { entries?: FaqEntry[] }) {
  const faqs = entries ?? (await readPublishedFaqs()) ?? originalFaqs;
  const choirs = await readPublishedChoirs();
  const answer = choirs.map((c) => `${c.name}: ${c.day}`).join(" · ");
  return (
    <FaqAccordion
      faqs={faqs.map((faq) =>
        faq.id === rehearsalFaqId
          ? { ...faq, answer: [faq.answer, answer].filter(Boolean).join(" ") }
          : faq,
      )}
    />
  );
}
