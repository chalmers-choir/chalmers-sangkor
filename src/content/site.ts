export const site = {
  name: "Chalmers Sångkör",
  url: "https://chalmerssangkor.se",
  email: "info@choir.chs.chalmers.se",
  technicalEmail: "webmaster@choir.chs.chalmers.se",
  address: "Teknologgården 2, 412 58 Göteborg",
  facebook: "https://www.facebook.com/chalmerschoir",
  instagram: "https://www.instagram.com/chalmerssangkor/",
  tiktok: "https://www.tiktok.com/@chalmerssangkor",
};

export const navigation = [
  { href: "/konserter/", label: "Konserter" },
  { href: "/om-oss/", label: "Om kören" },
  { href: "/kontakta-oss/", label: "Boka & kontakta" },
  { href: "/sok-till-koren/", label: "Sjung med oss" },
];

export const concert = {
  slug: "julkonsert-2026",
  title: "Julkonsert med Chalmers Sångkör",
  shortTitle: "Vi sjunger in julen.",
  href: "/konserter/julkonsert-2026/",
  ticketUrl: "https://nortic.se/ticket/event/88426",
  venue: "Vasaaulan",
  address: "Universitetsplatsen 1, Göteborg",
  image: "/media/796c8ea8-9d3d-4e69-8c91-81e01525e001/",
  imageCredit: "CFFC, Hannah Oliv",
  description:
    "Välkända julsånger, nya upptäckter och tre körer som fyller Vasaaulan med sång. Välkommen in i värmen under adventshelgen.",
  performances: [
    {
      date: "2026-11-27T20:00:00+01:00",
      day: "Fredag 27 november",
      time: "20.00",
    },
    {
      date: "2026-11-28T15:00:00+01:00",
      day: "Lördag 28 november",
      time: "15.00",
    },
    {
      date: "2026-11-28T18:00:00+01:00",
      day: "Lördag 28 november",
      time: "18.00",
    },
  ],
  prices: [
    { label: "Ordinarie", price: "200 kr" },
    { label: "Student & pensionär", price: "135 kr" },
    { label: "Barn till och med 12 år", price: "Gratis" },
  ],
};

export const choirs = [
  {
    id: "mk",
    name: "Manskören",
    slug: "manskorens-historia",
    aboutSlug: "manskoren",
    voices: "Tenor & bas",
    day: "Tisdagar",
    since: "1870",
    image: "/images/men-choir.webp",
    alt: "Manskören samlad för ett framträdande.",
    description:
      "Djupa basar, ljusa tenorer och en lång sångartradition. Manskören bär med sig musiken från 1870 in i vår tid.",
    longDescription:
      "Chalmers Manskörs sångartradition går tillbaka till 1870, då en kör med ett tiotal medlemmar bildades vid Chalmers. År 1894 grundades Chalmers Allmänna Sångarförening, och efter en period då körsången låg nere återupptogs verksamheten 1936. Den 21 januari 1948 bildades den självständiga föreningen Chalmers Sångkör. När Kammarkören bildades 1964 fick den ursprungliga kören namnet Manskören.\n\nVårkonserten, mösspåtagningen och Luciafirandet hör till de traditioner som följt kören genom åren. En stor del av 1870-talets repertoar lever kvar än i dag, i någon form.",
    history: [
      {
        heading: "Där allting började",
        text: "År 1870 bildades en sångkör på Chalmers med ett tiotal medlemmar. Efter perioder av lägre aktivitet tog sången ny fart genom Chalmers Allmänna Sångarförening 1894, med konserter, resor och en repertoar som fortfarande lever vidare.",
      },
      {
        heading: "Traditioner som lever",
        text: "Kören återupptog verksamheten under 1930-talet. Den 21 januari 1948 bildades den självständiga föreningen Chalmers Sångkör. Vårkonserter, mösspåtagningar och luciafirande blev återkommande möten med publiken. När Kammarkören bildades 1964 fick den ursprungliga kören namnet Manskören.",
      },
    ],
    sourceNote:
      "Sammanfattning av Hans Jonssons historik i Chalmers Manskörs Sångbok, Göteborg 1995.",
  },
  {
    id: "dk",
    name: "Damkören",
    slug: "damkorens-historia",
    aboutSlug: "damkoren",
    voices: "Sopran & alt",
    day: "Onsdagar",
    since: "1987",
    image: "/images/women-choir.webp",
    alt: "Damkören tillsammans på scen.",
    description:
      "Sopraner och altar med en egen röst. Damkören har sjungit tillsammans sedan 1987, med gult som sin färg.",
    longDescription:
      "Damkören kom till efter ett besök hos Florakören i Åbo våren 1986. Intrycket väckte idén om en egen damkör på Chalmers. Den första repetitionen hölls den 14 januari 1987 med ett tiotal sopraner och altar, med Annika Carlson som tillfällig dirigent. Bara två veckor senare gjorde kören sitt första framträdande och på sin första konsert den våren valde den gult som färg.\n\nEfter tre terminers verksamhet blev Damkören fullvärdig delkör i Chalmers Sångkör. Under åren har den medverkat vid konserter och turnéer, och repertoaren har rymt allt från Benjamin Brittens A Ceremony of Carols till populärmusik och körklassiker. 1997 firades körens tioårsjubileum med en galakonsert på Stora Teatern.",
    history: [
      {
        heading: "En idé tar ton",
        text: "Under ett besök hos Florakören i Åbo 1986 väcktes idén om en egen damkör. Den 14 januari 1987 samlades ett tiotal sångare till den första repetitionen, med Annika Carlson som tillfällig dirigent. Redan efter två veckor gjorde kören sitt första framträdande.",
      },
      {
        heading: "En självklar del av föreningen",
        text: "Vid den första konserten samma vår valde kören gult som sin färg. Efter tre terminers verksamhet blev Damkören fullvärdig delkör i Chalmers Sångkör. Konserter, turnéer och nya dirigenter utvecklade kören vidare. Tioårsjubileet firades 1997 med en galakonsert på Stora Teatern.",
      },
    ],
    sourceNote:
      "Bearbetad sammanfattning av Damkörens historik på den tidigare webbplatsen.",
  },
  {
    id: "kk",
    name: "Kammarkören",
    slug: "kammarkorens-historia",
    aboutSlug: "kammarkoren",
    voices: "Sopran, alt, tenor & bas",
    day: "Torsdagar",
    since: "1964",
    image: "/images/chamber-choir.webp",
    alt: "Kammarkören sjunger under ledning av sin dirigent.",
    description:
      "Alla stämmor möts. Kammarkören är vår blandade kör, med plats för både stora klanger och nära musikaliska möten.",
    longDescription:
      "Kammarkören växte fram ur arbetet med att skapa en blandad kör på Chalmers. Nio kvinnor sjöng tillsammans med Manskören under Luciafirandet 1958. Efter flera års diskussioner bildades Chalmers Kammarkör vid årsmötet den 2 december 1964, med Gunnar Berg som dirigent. Han ville att kören skulle arbeta seriöst, och repertoaren fick en mer klassisk och körinriktad profil.\n\n1977 startade Vokalensemblen för att ge fler sångare plats i Chalmers Sångkör. Den fick ett lättare repertoarfokus, medan Kammarkören fortsatte med sin mer seriösa profil. I dag samlar Kammarkören sopraner, altar, tenorer och basar i en blandad ensemble.",
    history: [
      {
        heading: "En ny klang på Chalmers",
        text: "Redan 1958 sjöng nio kvinnor tillsammans med Manskören under luciafirandet. Under de följande åren växte tanken på en egen blandad kör fram. Hösten 1964 bildades Chalmers Kammarkör, med Gunnar Berg som dirigent.",
      },
      {
        heading: "Från två körer till en",
        text: "Intresset fortsatte att växa. Vokalensemblen bildades 1977 för att ge fler sångare plats. År 2001 förenades Vokalensemblen och Kammarkören i den Kammarkör som finns i dag.",
      },
    ],
    sourceNote:
      "Den äldre historiken bygger delvis på Lars Frids text inför Kammarkörens tioårsjubileum 1974.",
  },
] as const;

export const recruitment = {
  semester: "Höstterminen 2026",
  isOpen: false,
  title: "Nästa kapitel kan bli ditt.",
  status: "Ansökan för hösten är stängd",
  description:
    "Vi tar in nya sångare varje termin. Följ oss på Instagram för att få veta när ansökan till våren öppnar.",
};

export const faqs = [
  {
    id: "student",
    question: "Behöver jag vara student på Chalmers?",
    answer:
      "Nej! Hos oss sjunger både studenter och personer som arbetar. Alla som älskar körsång är välkomna att söka.",
  },
  {
    id: "voices",
    question: "Vilken kör passar min stämma?",
    answer:
      "Manskören sjunger tenor och bas, Damkören sopran och alt. Kammarkören är en blandad kör med alla fyra stämmor.",
  },
  {
    id: "rehearsal",
    question: "När repeterar körerna?",
    answer:
      "Manskören repeterar på tisdagar, Damkören på onsdagar och Kammarkören på torsdagar.",
  },
  {
    id: "together",
    question: "Sjunger de tre körerna tillsammans?",
    answer:
      "Ja! Flera gånger om året möts delkörerna i gemensamma konserter, bland annat vår julkonsert.",
  },
  {
    id: "social",
    question: "Vad gör ni utanför repetitionerna?",
    answer:
      "Vi umgås på sittningar, resor och i vår körlokal Klok. Sången följer ofta med, oavsett om vi sitter på en buss eller paddlar kanot.",
  },
  {
    id: "utantill",
    question: "Vad är Utantill?",
    answer:
      "Utantill är vår sångbok med noter till över 150 sånger. Den följer med när vi träffas, så att vi alltid är redo att sjunga tillsammans.",
  },
];

export const contacts = [
  {
    role: "Boka ett framträdande",
    name: "Einar Oldberg",
    title: "Gigmästare",
    email: "gigmastare@choir.chs.chalmers.se",
    phone: "+46 70-928 42 22",
    tel: "+46709284222",
  },
  {
    role: "Konserter & biljetter",
    name: "Isak Larsson",
    title: "Konsertmästare",
    email: "konsertmastare@choir.chs.chalmers.se",
    phone: "+46 70-999 85 18",
    tel: "+46709998518",
  },
];

export const publicPaths = [
  "/",
  ...navigation.map((item) => item.href),
  concert.href,
  ...choirs.map((choir) => `/om-oss/${choir.slug}/`),
  ...choirs.map((choir) => `/om-oss/${choir.aboutSlug}/`),
  "/om-oss/chalmers-sangkorens-historia/",
];
