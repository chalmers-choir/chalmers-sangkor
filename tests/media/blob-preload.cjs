/* eslint-disable @typescript-eslint/no-require-imports -- Node preload must intercept CommonJS SDK loading. */
// Test-only external SDK boundary. Never imported by application code or shipped.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const directory = process.env.TEST_BLOB_DIRECTORY;
if (
  process.env.CHOIR_DISPOSABLE_DATABASE !== "true" ||
  !directory ||
  !path.resolve(directory).startsWith(path.resolve(os.tmpdir()) + path.sep)
) {
  throw new Error(
    "Blob fixture requires an explicitly selected disposable test directory.",
  );
}
fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
const filename = (key) =>
  path.join(directory, crypto.createHash("sha256").update(key).digest("hex"));
const original = require("@vercel/blob");
const replacement = {
  ...original,
  async put(key, input, options) {
    const bytes = Buffer.from(input);
    const record = {
      pathname: key,
      contentType: options.contentType,
      size: bytes.length,
      etag: '"' + crypto.createHash("sha256").update(bytes).digest("hex") + '"',
    };
    fs.writeFileSync(filename(key) + ".json", JSON.stringify(record), {
      flag: "wx",
      mode: 0o600,
    });
    fs.writeFileSync(filename(key), bytes, { flag: "wx", mode: 0o600 });
    return {
      ...record,
      url: "https://fixture.private.blob.vercel-storage.com/" + key,
      downloadUrl: "https://fixture.invalid/" + key,
      contentDisposition: "inline",
    };
  },
  async del(key) {
    fs.rmSync(filename(key), { force: true });
    fs.rmSync(filename(key) + ".json", { force: true });
  },
  async get(key, options = {}) {
    let record;
    try {
      record = JSON.parse(fs.readFileSync(filename(key) + ".json", "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
    const notModified = options.ifNoneMatch === record.etag;
    return {
      statusCode: notModified ? 304 : 200,
      stream: notModified
        ? null
        : new Blob([fs.readFileSync(filename(key))]).stream(),
      headers: new Headers(),
      blob: record,
    };
  },
};
require.cache[require.resolve("@vercel/blob")].exports = replacement;
if (globalThis.Bun)
  require("bun:test").mock.module("@vercel/blob", () => replacement);
module.exports = replacement;
