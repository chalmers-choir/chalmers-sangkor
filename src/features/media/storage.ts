import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { CheckError } from "@chalmers-choir/maintenance/checks";

// The site's private bucket on the CSK storage service (S3-compatible; csk-infra ADR 1).
// This is the entire storage boundary; tests replace storage, never authorization.
let connection: { client: S3Client; bucket: string } | undefined;
function s3() {
  if (connection) return connection;
  const {
    S3_ENDPOINT,
    S3_REGION,
    S3_BUCKET,
    S3_ACCESS_KEY_ID,
    S3_SECRET_ACCESS_KEY,
  } = process.env;
  if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY)
    throw new Error("Object storage is not configured");
  const client = new S3Client({
    endpoint: S3_ENDPOINT,
    region: S3_REGION || "garage",
    forcePathStyle: true,
    credentials: {
      accessKeyId: S3_ACCESS_KEY_ID,
      secretAccessKey: S3_SECRET_ACCESS_KEY,
    },
    // Send only the checksums S3 requires, so presigned URLs carry none the browser must match.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  connection = { client, bucket: S3_BUCKET };
  return connection;
}

/** Rejects when the bucket can't be read with the site's key. */
export async function checkStorage(abortSignal?: AbortSignal) {
  const { client, bucket } = s3();
  try {
    await client.send(
      new ListObjectsV2Command({ Bucket: bucket, MaxKeys: 1 }),
      { abortSignal },
    );
  } catch (error) {
    // The name is S3's error code, such as NoSuchBucket.
    if (error instanceof S3ServiceException) throw new CheckError(error.name);
    throw error;
  }
}

const status = (error: unknown) =>
  error instanceof S3ServiceException
    ? error.$metadata.httpStatusCode
    : undefined;

export const privateStorage = {
  async get(pathname: string, ifNoneMatch?: string) {
    const { client, bucket } = s3();
    try {
      const object = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: pathname,
          IfNoneMatch: ifNoneMatch,
        }),
      );
      return {
        statusCode: 200,
        stream:
          object.Body!.transformToWebStream() as ReadableStream<Uint8Array>,
        blob: {
          contentType: object.ContentType ?? null,
          size: object.ContentLength ?? null,
          etag: object.ETag!,
        },
      };
    } catch (error) {
      if (status(error) === 304)
        return {
          statusCode: 304,
          stream: null,
          blob: { contentType: null, etag: ifNoneMatch! },
        };
      if (status(error) === 404) return null;
      throw error;
    }
  },
  async del(pathname: string) {
    const { client, bucket } = s3();
    await client.send(
      new DeleteObjectCommand({ Bucket: bucket, Key: pathname }),
    );
  },
  async put(pathname: string, bytes: Buffer, contentType: string) {
    const { client, bucket } = s3();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: pathname,
        Body: bytes,
        ContentType: contentType,
      }),
    );
  },
} satisfies ImageStorage;

/**
 * A URL the owner's browser uploads one original to, valid for `seconds` and for this key only.
 * Browsers write only upload keys, never a published one (`uploadPathname`). Storage may not
 * enforce the content type; `complete` decodes the bytes and checks it.
 */
export async function presignUpload(
  pathname: string,
  contentType: string,
  seconds: number,
) {
  const { client, bucket } = s3();
  return getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: bucket,
      Key: pathname,
      ContentType: contentType,
    }),
    { expiresIn: seconds },
  );
}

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
