import { frontPageContract } from "@/features/front-page/contract";
import { imageAddress } from "@/features/media/contract";

export const originalHeroImage = {
  id: "42c8ea8a-9d3d-4e69-8c91-81e01525e001",
  mediaId: "42c8ea8a-9d3d-4e69-8c91-81e01525e000",
};

export const originalFrontPage = frontPageContract.parse({
  title: "Röster som\nför oss\nsamman.",
  description:
    "Över hundra röster. Tre körer. En kärlek till musiken som för oss samman, på och utanför scenen.",
  image: imageAddress(originalHeroImage.id),
  alt: "Chalmers Sångkör sjunger tillsammans under Valborg i Göteborg.",
  credit: "Eric Ljungberg / CFFC",
  focal: { x: 53, y: 50 },
  primary: { label: "Upplev oss live", href: "/konserter/" },
  secondary: { label: "Sjung med oss", href: "/sok-till-koren/" },
  sections: ["concerts", "choirs", "recruitment", "booking"].map((id) => ({
    id,
    visible: true,
  })),
});
