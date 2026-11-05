import { faqs } from "@/content/site";
import { readPublishedChoirs } from "@/lib/choirs/server";
import { FaqAccordion } from "./FaqAccordion";
export async function Faq() {
  const choirs = await readPublishedChoirs();
  const answer = choirs.map((c) => `${c.name}: ${c.day}`).join(" · ");
  return (
    <FaqAccordion
      faqs={faqs.map((faq, index) => (index === 2 ? { ...faq, answer } : faq))}
    />
  );
}
