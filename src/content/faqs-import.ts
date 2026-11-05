import { faqs } from "./site";
import { faqsContract, rehearsalFaqId } from "@/lib/faqs/contract";
export const originalFaqs = faqsContract.parse(
  faqs.map((faq) => ({
    ...faq,
    answer: faq.id === rehearsalFaqId ? "" : faq.answer,
  })),
);
