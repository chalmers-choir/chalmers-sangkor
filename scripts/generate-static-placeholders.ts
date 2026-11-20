import sharp from "sharp";
import { readdir, writeFile } from "node:fs/promises";

const placeholders: Record<string, string> = {};
for (const name of (await readdir("public/images")).sort()) {
  if (!/\.(png|webp|jpe?g)$/i.test(name)) continue;
  const image = await sharp(`public/images/${name}`)
    .resize({ width: 10, height: 10, fit: "inside" })
    .webp({ quality: 35 })
    .toBuffer();
  placeholders[`/images/${name}`] =
    `data:image/webp;base64,${image.toString("base64")}`;
}
await writeFile(
  "src/features/media/static-placeholders.json",
  JSON.stringify(placeholders, null, 2) + "\n",
);
