import { concert } from "@/content/site";
import { concertContract } from "@/features/concerts/contract";

// Explicit curated import: rerunning it never overwrites an existing unit.
export const originalConcert = concertContract.parse({
  ...concert,
  featureAlt: "Chalmers Sångkör fyller scenen under en julkonsert.",
  detailAlt: "Chalmers Sångkör på scen under sin julkonsert.",
  label: "Julkonsert 2026",
  headline: "Välkommen in i julvärmen.",
  bodyHeading: "Tre körer. En julkonsert.",
  paragraphs: [
    "Chalmers Sångkör samlar Manskören, Damkören och Kammarkören i Vasaaulan under adventshelgen. Tillsammans sjunger vi traditionella julsånger och verk som kanske blir dina nya favoriter.",
    "Konserten leds av Mathias Harms, Maria Karlsson och Lara Willewaldt. Ta med någon du tycker om och låt julen börja med musik.",
  ],
  detailsHeading: "Din kväll med oss",
  paymentNote: "Biljetter kan också köpas i dörren med Swish eller kontanter.",
  ticketLabel: "Köp biljetter hos Nortic",
  featureSummary: "Tre föreställningar under adventshelgen",
});
