import { faqs } from "@/content/site";
import { faqsContract, rehearsalFaqId } from "@/features/faqs/contract";

export const originalFaqs = faqsContract.parse(
  faqs.map((faq) => ({
    ...faq,
    answer: faq.id === rehearsalFaqId ? "" : faq.answer,
  })),
);
