import { CreateBucketCommand, DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { z } from "zod";

export const StorageEnvSchema = z.object({
  S3_ENDPOINT: z.url(),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  S3_REGION: z.string().default("us-east-1"),
});
export type StorageEnv = z.infer<typeof StorageEnvSchema>;

/** Where attachment bytes live. Tests pass an in-memory one. */
export type Storage = {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<{ body: Uint8Array; contentType: string } | null>;
  delete(key: string): Promise<void>;
  /** Everything under a prefix, a page at a time. Deleting what a page returned doesn't upset the next one. */
  list(prefix: string): AsyncIterable<StoredFile[]>;
};

/** `modifiedAt` is the storage server's clock. */
export type StoredFile = { key: string; modifiedAt: Date };

/** S3-compatible storage (RustFS locally, R2/S3 in production). */
export function createS3Storage(env: StorageEnv): Storage & { ensureBucket(): Promise<void> } {
  const client = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    // RustFS / MinIO style servers need path-style URLs (endpoint/bucket/key).
    forcePathStyle: true,
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
  });
  const Bucket = env.S3_BUCKET;
  return {
    async ensureBucket() {
      try {
        await client.send(new HeadBucketCommand({ Bucket }));
      } catch {
        await client.send(new CreateBucketCommand({ Bucket }));
      }
    },
    async put(key, body, contentType) {
      await client.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
    },
    async get(key) {
      try {
        const res = await client.send(new GetObjectCommand({ Bucket, Key: key }));
        const body = await res.Body?.transformToByteArray();
        return body ? { body, contentType: res.ContentType ?? "application/octet-stream" } : null;
      } catch {
        return null;
      }
    },
    async delete(key) {
      await client.send(new DeleteObjectCommand({ Bucket, Key: key }));
    },
    async *list(prefix) {
      // StartAfter rather than a continuation token: it stays right while files are being deleted.
      let after: string | undefined;
      for (;;) {
        const page = await client.send(new ListObjectsV2Command({ Bucket, Prefix: prefix, ...(after ? { StartAfter: after } : {}) }));
        const files = (page.Contents ?? []).flatMap((f) => (f.Key && f.LastModified ? [{ key: f.Key, modifiedAt: f.LastModified }] : []));
        if (files.length) yield files;
        const last = page.Contents?.at(-1)?.Key;
        if (!page.IsTruncated || !last) return;
        if (last === after) throw new Error("storage keeps listing the same page");
        after = last;
      }
    },
  };
}

/** In-memory storage for tests. `clock` dates the files put into it. */
export function memoryStorage(clock: () => Date = () => new Date()): Storage {
  const files = new Map<string, { body: Uint8Array; contentType: string; modifiedAt: Date }>();
  return {
    async put(key, body, contentType) {
      files.set(key, { body, contentType, modifiedAt: clock() });
    },
    async get(key) {
      return files.get(key) ?? null;
    },
    async delete(key) {
      files.delete(key);
    },
    async *list(prefix) {
      yield [...files].filter(([key]) => key.startsWith(prefix)).map(([key, f]) => ({ key, modifiedAt: f.modifiedAt }));
    },
  };
}
