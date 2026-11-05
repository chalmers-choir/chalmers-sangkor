import { publicPaths } from "../src/content/site";

const base = process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:3012";
const errors: string[] = [];
const pages = publicPaths;
const checked = new Set<string>();

for (const page of pages) {
  const response = await fetch(new URL(page, base));
  if (!response.ok) errors.push(`${page}: HTTP ${response.status}`);
  const html = await response.text();
  let headings = 0;
  let mains = 0;
  let swedish = false;
  const targets: string[] = [];
  const ids = new Set<string>();
  const parser = new HTMLRewriter()
    .on("html", {
      element(el) {
        swedish = el.getAttribute("lang") === "sv";
      },
    })
    .on("h1", {
      element() {
        headings++;
      },
    })
    .on("main", {
      element() {
        mains++;
      },
    })
    .on("[id]", {
      element(el) {
        ids.add(el.getAttribute("id")!);
      },
    })
    .on("a[href], link[href]", {
      element(el) {
        targets.push(el.getAttribute("href")!);
      },
    })
    .on("img[src], script[src]", {
      element(el) {
        targets.push(el.getAttribute("src")!);
      },
    });
  await parser.transform(new Response(html)).text();
  if (!swedish || headings !== 1 || mains !== 1)
    errors.push(`${page}: expected Swedish language, one h1 and one main`);
  for (const target of targets) {
    if (target.startsWith("#")) {
      if (!ids.has(target.slice(1)))
        errors.push(`${page}: missing anchor ${target}`);
      continue;
    }
    if (!target.startsWith("/") || target.startsWith("//")) continue;
    const url = new URL(target.replaceAll("&amp;", "&"), base);
    const path = url.pathname + url.search;
    if (checked.has(path)) continue;
    checked.add(path);
    const destination = await fetch(new URL(path, base));
    if (!destination.ok)
      errors.push(
        `${page}: missing local target ${target} (${destination.status})`,
      );
  }
}
if (errors.length) throw new Error(errors.join("\n"));
if (pages.length < 9)
  throw new Error("Expected the full public site to be served.");
console.log(
  `Verified ${pages.length} server-rendered public pages: landmarks, language, links, anchors, scripts, fonts and images.`,
);
