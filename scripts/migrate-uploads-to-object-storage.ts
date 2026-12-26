/**
 * Copy local upload files into the configured Hetzner bucket.
 * Does not delete local files. After this, the app reads the bucket only
 * when S3 env is set. Safe to re-run: existing keys are overwritten
 * with the same bytes.
 *
 *   npx tsx scripts/migrate-uploads-to-object-storage.ts
 */
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  isObjectStorageEnabled,
  objectStorageMode,
  putStoredUpload,
} from "../src/lib/object-storage";
import { isSafeUploadFilename } from "../src/lib/upload-path";

function uploadDir(): string {
  const configured = (
    process.env.EXPIRE365_UPLOAD_DIR ?? process.env.MAGAZIN_UPLOAD_DIR
  )?.trim();
  if (configured) return configured;
  return path.join(process.cwd(), "data", "uploads");
}

async function ownerFor(dir: string, filename: string): Promise<string | null> {
  try {
    const owner = (await readFile(path.join(dir, `${filename}.owner`), "utf8")).trim();
    return owner || null;
  } catch {
    return null;
  }
}

async function main() {
  if (!isObjectStorageEnabled() || objectStorageMode() !== "s3") {
    throw new Error(
      "Set EXPIRE365_S3_ENDPOINT, EXPIRE365_S3_BUCKET, EXPIRE365_S3_ACCESS_KEY, EXPIRE365_S3_SECRET_KEY",
    );
  }

  const dir = uploadDir();
  const names = await readdir(dir);
  let copied = 0;
  let skipped = 0;
  for (const name of names) {
    if (!isSafeUploadFilename(name)) {
      skipped += 1;
      continue;
    }
    const body = await readFile(path.join(dir, name));
    const owner = await ownerFor(dir, name);
    await putStoredUpload(name, body, owner);
    copied += 1;
  }
  console.log(`copied ${copied} photos from ${dir}; skipped ${skipped} other files`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
