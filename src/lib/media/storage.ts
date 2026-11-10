import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { mkdir, open, link, unlink } from "node:fs/promises";
import { join, isAbsolute } from "node:path";
import { maximumImageBytes } from "./contract";

export type ImageStorage = {
  del?(pathname: string): Promise<void>;
  get(
    pathname: string,
    ifNoneMatch?: string,
  ): Promise<{
    statusCode: number;
    stream: ReadableStream<Uint8Array> | null;
    blob: { contentType: string | null; size?: number | null; etag: string };
  } | null>;
};

function location(pathname: string) {
  const directory = process.env.MEDIA_DIRECTORY;
  if (!directory || !isAbsolute(directory))
    throw new Error("Configure an absolute private MEDIA_DIRECTORY.");
  const match =
    /^images\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp)$/.exec(
      pathname,
    );
  if (!match) throw new Error("Invalid private image key.");
  const contentType = {
    jpg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
  }[match[1]]!;
  return {
    directory: join(directory, "images"),
    filename: join(directory, pathname),
    contentType,
  };
}
function missing(error: unknown) {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}
function etag(bytes: Buffer) {
  return `"${createHash("sha256").update(bytes).digest("hex")}"`;
}

// Originals live outside public/ and are served only through reference/permission checks.
export const privateStorage = {
  async get(pathname: string, ifNoneMatch?: string) {
    const { filename, contentType } = location(pathname);
    let file;
    try {
      file = await open(filename, constants.O_RDONLY | constants.O_NOFOLLOW);
    } catch (error) {
      if (missing(error)) return null;
      throw error;
    }
    try {
      const stat = await file.stat();
      if (!stat.isFile() || stat.size > maximumImageBytes)
        throw new Error("Invalid private original.");
      const bytes = await file.readFile();
      const tag = etag(bytes);
      const notModified = ifNoneMatch === tag;
      return {
        statusCode: notModified ? 304 : 200,
        stream: notModified ? null : new Blob([new Uint8Array(bytes)]).stream(),
        blob: { contentType, size: bytes.length, etag: tag },
      };
    } finally {
      await file.close();
    }
  },
  async del(pathname: string) {
    const { filename } = location(pathname);
    try {
      await unlink(filename);
    } catch (error) {
      if (!missing(error)) throw error;
    }
  },
  async put(pathname: string, bytes: Buffer, contentType: string) {
    const target = location(pathname);
    if (
      contentType !== target.contentType ||
      bytes.length < 1 ||
      bytes.length > maximumImageBytes
    )
      throw new Error("Invalid private original.");
    await mkdir(target.directory, { recursive: true, mode: 0o700 });
    const temporary = join(target.directory, `.upload-${randomUUID()}`);
    const file = await open(temporary, "wx", 0o600);
    try {
      await file.writeFile(bytes);
      await file.sync();
    } catch (error) {
      await unlink(temporary);
      throw error;
    } finally {
      await file.close();
    }
    try {
      // Atomic publication, with no overwrite even when uploads race.
      await link(temporary, target.filename);
    } finally {
      await unlink(temporary);
    }
    return { pathname, contentType, size: bytes.length, etag: etag(bytes) };
  },
};
