import {
  defaultAboutHeading,
  type AboutContent,
} from "@/features/about/contract";
import { richTextFromPlain } from "@/lib/rich-text/document";

export const originalAbout: AboutContent = {
  heading: defaultAboutHeading,
  body: richTextFromPlain(`Musiken är vår mötesplats. Här har generationer av sångare hittat sin röst, sina vänner och en plats att komma tillbaka till.

Chalmers Sångkör är Chalmers äldsta förening och en av de största inom studentkåren. I dag är vi över hundra sångare i tre delkörer: Manskören, Damkören och Kammarkören.

Vi sjunger på Chalmers högtider och mösspåtagningar, gör egna konserter och delar musiken med Göteborg. Men körlivet fortsätter också efter sista ackordet, på resor, sittningar och i vår körlokal Klok.

Du behöver inte vara student för att vara en del av oss. Det som förenar oss är glädjen i att sjunga tillsammans.`),
};
