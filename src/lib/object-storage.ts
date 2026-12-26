/**
 * Private photo storage. Local disk stays the default.
 * When Hetzner S3 env is set, photos are read and written in the bucket only.
 */

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export type StoredObject = {
  body: Buffer;
  ownerUserId: string | null;
};

type ObjectStore = {
  put(key: string, body: Buffer, ownerUserId: string | null): Promise<void>;
  get(key: string): Promise<StoredObject | null>;
  delete(key: string): Promise<void>;
};

const memoryObjects = new Map<string, StoredObject>();

const memoryStore: ObjectStore = {
  async put(key, body, ownerUserId) {
    memoryObjects.set(key, {
      body: Buffer.from(body),
      ownerUserId: ownerUserId?.trim() || null,
    });
  },
  async get(key) {
    const stored = memoryObjects.get(key);
    if (!stored) return null;
    return {
      body: Buffer.from(stored.body),
      ownerUserId: stored.ownerUserId,
    };
  },
  async delete(key) {
    memoryObjects.delete(key);
  },
};

let s3Client: S3Client | null = null;
let s3Bucket = "";

function trimEnv(name: string): string {
  return process.env[name]?.trim() ?? "";
}

export function objectStorageMode(): "off" | "memory" | "s3" {
  if (trimEnv("EXPIRE365_OBJECT_STORAGE") === "memory") return "memory";
  if (
    trimEnv("EXPIRE365_S3_ENDPOINT") &&
    trimEnv("EXPIRE365_S3_BUCKET") &&
    trimEnv("EXPIRE365_S3_ACCESS_KEY") &&
    trimEnv("EXPIRE365_S3_SECRET_KEY")
  ) {
    return "s3";
  }
  return "off";
}

export function isObjectStorageEnabled(): boolean {
  return objectStorageMode() !== "off";
}

export function objectKeyForUpload(filename: string): string {
  return `uploads/${filename}`;
}

function s3Region(): string {
  return trimEnv("EXPIRE365_S3_REGION") || "nbg1";
}

function getS3(): { client: S3Client; bucket: string } {
  if (!s3Client) {
    s3Client = new S3Client({
      region: s3Region(),
      endpoint: trimEnv("EXPIRE365_S3_ENDPOINT"),
      forcePathStyle: false,
      credentials: {
        accessKeyId: trimEnv("EXPIRE365_S3_ACCESS_KEY"),
        secretAccessKey: trimEnv("EXPIRE365_S3_SECRET_KEY"),
      },
    });
    s3Bucket = trimEnv("EXPIRE365_S3_BUCKET");
  }
  return { client: s3Client, bucket: s3Bucket };
}

async function bodyToBuffer(body: unknown): Promise<Buffer | null> {
  if (!body) return null;
  if (Buffer.isBuffer(body)) return body;
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (typeof body === "object" && body !== null && "transformToByteArray" in body) {
    const bytes = await (
      body as { transformToByteArray: () => Promise<Uint8Array> }
    ).transformToByteArray();
    return Buffer.from(bytes);
  }
  return null;
}

const s3Store: ObjectStore = {
  async put(key, body, ownerUserId) {
    const { client, bucket } = getS3();
    const owner = ownerUserId?.trim() || "";
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: "application/octet-stream",
        Metadata: owner ? { owneruserid: owner } : undefined,
      }),
    );
  },
  async get(key) {
    const { client, bucket } = getS3();
    try {
      const result = await client.send(
        new GetObjectCommand({ Bucket: bucket, Key: key }),
      );
      const body = await bodyToBuffer(result.Body);
      if (!body) return null;
      const owner = result.Metadata?.owneruserid?.trim() || null;
      return { body, ownerUserId: owner };
    } catch (error) {
      if (isS3Missing(error)) return null;
      throw error;
    }
  },
  async delete(key) {
    const { client, bucket } = getS3();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  },
};

function s3ErrorStatus(error: unknown): { name: string; status: number } {
  const name = error instanceof Error ? error.name : "";
  const status =
    typeof error === "object" &&
    error !== null &&
    "$metadata" in error &&
    typeof (error as { $metadata?: { httpStatusCode?: number } }).$metadata
      ?.httpStatusCode === "number"
      ? (error as { $metadata: { httpStatusCode: number } }).$metadata
          .httpStatusCode
      : 0;
  return { name, status };
}

function isS3Missing(error: unknown): boolean {
  const { name, status } = s3ErrorStatus(error);
  return name === "NoSuchKey" || name === "NotFound" || status === 404;
}

function activeStore(): ObjectStore | null {
  const mode = objectStorageMode();
  if (mode === "memory") return memoryStore;
  if (mode === "s3") return s3Store;
  return null;
}

export async function putStoredUpload(
  filename: string,
  body: Buffer,
  ownerUserId?: string | null,
): Promise<boolean> {
  const store = activeStore();
  if (!store) return false;
  await store.put(objectKeyForUpload(filename), body, ownerUserId ?? null);
  return true;
}

export async function getStoredUpload(
  filename: string,
): Promise<StoredObject | null> {
  const store = activeStore();
  if (!store) return null;
  return store.get(objectKeyForUpload(filename));
}

export async function storedUploadExists(filename: string): Promise<boolean> {
  const mode = objectStorageMode();
  if (mode === "off") return false;
  if (mode === "memory") return memoryObjects.has(objectKeyForUpload(filename));
  const { client, bucket } = getS3();
  try {
    await client.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: objectKeyForUpload(filename),
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export async function deleteStoredUpload(filename: string): Promise<boolean> {
  const store = activeStore();
  if (!store) return false;
  const existed = await storedUploadExists(filename);
  await store.delete(objectKeyForUpload(filename));
  return existed;
}

export async function readStoredUploadOwner(
  filename: string,
): Promise<string | null> {
  const mode = objectStorageMode();
  if (mode === "off") return null;
  if (mode === "memory") {
    return memoryObjects.get(objectKeyForUpload(filename))?.ownerUserId ?? null;
  }
  const { client, bucket } = getS3();
  try {
    const head = await client.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: objectKeyForUpload(filename),
      }),
    );
    return head.Metadata?.owneruserid?.trim() || null;
  } catch (error) {
    if (isS3Missing(error)) return null;
    throw error;
  }
}

/** Test helper. */
export function resetMemoryObjectStorage(): void {
  memoryObjects.clear();
  s3Client = null;
  s3Bucket = "";
}
