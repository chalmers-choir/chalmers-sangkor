import { storage, StorageError, type Storage } from "@chalmers-choir/storage";
let connection: Storage | undefined;
export function mediaStorage() {
  if (connection) return connection;
  const env = process.env;
  const tier = env.ENVIRONMENT;
  const prefix =
    tier === "production" ? "" : tier === "staging" ? "staging-" : "dev-";
  const local = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(
    env.S3_ENDPOINT ?? "",
  );
  if (
    local
      ? ["production", "staging"].includes(tier ?? "")
      : env.S3_ENDPOINT !== "https://" + prefix + "s3.chalmerssangkor.se" ||
        env.S3_BUCKET !== "chalmers-sangkor" ||
        env.S3_REGION !== "garage"
  )
    throw Error("Unexpected media storage binding");
  connection = storage(env);
  return connection;
}
export async function checkStorage(signal?: AbortSignal) {
  signal?.throwIfAborted();
  await mediaStorage().ready();
}
export const privateStorage = {
  async get(pathname: string, ifNoneMatch?: string) {
    const client = mediaStorage();
    try {
      const { type, size, etag } = await client.stat(pathname);
      if (!etag) throw Error("Missing object ETag");
      const tag = etag.startsWith('"') ? etag : '"' + etag + '"';
      const match = ifNoneMatch
        ?.split(",")
        .some(
          (value) =>
            value.trim() === "*" || value.trim().replace(/^W\//, "") === tag,
        );
      return {
        statusCode: match ? 304 : 200,
        stream: match ? null : await client.stream(pathname),
        blob: { contentType: type, size, etag: tag },
      };
    } catch (error) {
      if (error instanceof StorageError && error.kind === "missing")
        return null;
      throw error;
    }
  },
  async del(pathname: string) {
    await mediaStorage().delete(pathname);
  },
  async put(pathname: string, bytes: Buffer, contentType: string) {
    const client = mediaStorage();
    try {
      await client.stat(pathname);
    } catch (error) {
      if (!(error instanceof StorageError && error.kind === "missing"))
        throw error;
      await client.write(pathname, bytes, contentType);
    }
    const info = await client.stat(pathname);
    if (
      info.type !== contentType ||
      info.size !== bytes.length ||
      !Buffer.from(await client.read(pathname)).equals(bytes)
    )
      throw Error("Stored image mismatch");
  },
} satisfies ImageStorage;

export type ImageStorage = {
  del?(pathname: string): Promise<void>;
  /** With put, `complete` promotes a browser upload to the published key after checking it. */
  put?(pathname: string, bytes: Buffer, contentType: string): Promise<void>;
  get(
    pathname: string,
    ifNoneMatch?: string,
  ): Promise<{
    statusCode: number;
    stream: ReadableStream<Uint8Array> | null;
    blob: { contentType: string | null; size?: number | null; etag: string };
  } | null>;
};
