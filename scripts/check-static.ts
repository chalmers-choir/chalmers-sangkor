import { readdir } from "node:fs/promises";
import { join } from "node:path";

const root = join(process.cwd(), "out");
const errors: string[] = [];
const files = await readdir(root, { recursive: true });
const pages = files.filter((file) => file.endsWith(".html"));

for (const page of pages) {
  const html = await Bun.file(join(root, page)).text();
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
    const path = decodeURIComponent(target.split(/[?#]/)[0]);
    const destination = join(
      root,
      path.endsWith("/") ? `${path}index.html` : path,
    );
    if (!(await Bun.file(destination).exists()))
      errors.push(`${page}: missing local target ${target}`);
  }
}
if (errors.length) throw new Error(errors.join("\n"));
if (pages.length < 9)
  throw new Error("Expected the full public site to be exported.");
console.log(
  `Verified ${pages.length} exported pages: landmarks, language, links, anchors, scripts, fonts and images.`,
);
