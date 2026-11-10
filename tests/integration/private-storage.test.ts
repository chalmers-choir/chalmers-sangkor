import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { privateStorage } from "../../src/lib/media/storage";

let directory: string;
const previous = process.env.MEDIA_DIRECTORY;
const key = "images/00000000-0000-4000-8000-000000000001.webp";
beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "choir-private-storage-"));
  process.env.MEDIA_DIRECTORY = directory;
});
afterAll(async () => {
  if (previous === undefined) delete process.env.MEDIA_DIRECTORY;
  else process.env.MEDIA_DIRECTORY = previous;
  await rm(directory, { recursive: true, force: true });
});

test("originals are immutable, atomically visible and support conditional reads", async () => {
  expect(await privateStorage.get(key)).toBeNull();
  const original = Buffer.from("private original");
  const written = await privateStorage.put(key, original, "image/webp");
  const read = await privateStorage.get(key);
  expect(Buffer.from(await new Response(read!.stream).arrayBuffer())).toEqual(
    original,
  );
  expect((await privateStorage.get(key, written.etag))?.statusCode).toBe(304);
  await expect(
    privateStorage.put(key, Buffer.from("replacement"), "image/webp"),
  ).rejects.toThrow();
  expect(await readdir(join(directory, "images"))).toEqual([key.split("/")[1]]);
  await privateStorage.del(key);
  await privateStorage.del(key);
  expect(await privateStorage.get(key)).toBeNull();
});

test("storage rejects traversal, symlinks, type mismatches and oversize originals", async () => {
  await expect(privateStorage.get("../outside.webp")).rejects.toThrow();
  await expect(
    privateStorage.put(key, Buffer.from("x"), "text/html"),
  ).rejects.toThrow();
  await expect(
    privateStorage.put(key, Buffer.alloc(12 * 1024 * 1024 + 1), "image/webp"),
  ).rejects.toThrow();
  const outside = join(directory, "outside");
  await writeFile(outside, "private");
  await symlink(outside, join(directory, key));
  await expect(privateStorage.get(key)).rejects.toThrow();
});
