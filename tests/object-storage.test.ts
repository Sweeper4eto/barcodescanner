import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import {
  isObjectStorageEnabled,
  objectStorageMode,
  putStoredUpload,
  readStoredUploadOwner,
  resetMemoryObjectStorage,
} from "../src/lib/object-storage";
import {
  deleteLocalUpload,
  readUploadBuffer,
  readUploadOwner,
  resolveLocalUploadPath,
  saveDataUrl,
} from "../src/lib/upload";

const tinyJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const dataUrl = `data:image/jpeg;base64,${tinyJpeg.toString("base64")}`;

test.afterEach(() => {
  delete process.env.EXPIRE365_OBJECT_STORAGE;
  resetMemoryObjectStorage();
});

test("object storage stays off without S3 keys", () => {
  delete process.env.EXPIRE365_OBJECT_STORAGE;
  assert.equal(objectStorageMode(), "off");
  assert.equal(isObjectStorageEnabled(), false);
});

test("new photos go to object storage and stay readable", async () => {
  process.env.EXPIRE365_OBJECT_STORAGE = "memory";
  resetMemoryObjectStorage();

  const saved = await saveDataUrl(dataUrl, "user-store");
  assert.match(saved, /^\/uploads\/\d+-[a-f0-9]+\.jpg$/);
  assert.equal(await resolveLocalUploadPath(saved), null);

  const bytes = await readUploadBuffer(saved);
  assert.ok(bytes);
  assert.deepEqual(bytes, tinyJpeg);
  assert.equal(
    await readUploadOwner(saved.slice("/uploads/".length)),
    "user-store",
  );

  assert.equal(await deleteLocalUpload(saved), true);
  assert.equal(await readUploadBuffer(saved), null);
  assert.equal(
    await readUploadOwner(saved.slice("/uploads/".length)),
    null,
  );
});

test("object storage ignores leftover disk photos until they are copied", async () => {
  delete process.env.EXPIRE365_OBJECT_STORAGE;
  const saved = await saveDataUrl(dataUrl, "legacy-user");
  const filename = saved.slice("/uploads/".length);
  const absolute = await resolveLocalUploadPath(saved);
  assert.ok(absolute);
  await access(absolute!);

  process.env.EXPIRE365_OBJECT_STORAGE = "memory";
  resetMemoryObjectStorage();

  assert.equal(await readUploadBuffer(saved), null);
  assert.equal(await readUploadOwner(filename), null);

  const diskBytes = await readFile(absolute!);
  await putStoredUpload(filename, diskBytes, "legacy-user");

  const bytes = await readUploadBuffer(saved);
  assert.ok(bytes);
  assert.deepEqual(bytes, tinyJpeg);
  assert.equal(await readUploadOwner(filename), "legacy-user");
  assert.equal(await deleteLocalUpload(saved), true);
});

test("object storage owner is read without loading the photo bytes", async () => {
  process.env.EXPIRE365_OBJECT_STORAGE = "memory";
  resetMemoryObjectStorage();

  const saved = await saveDataUrl(dataUrl, "owner-only");
  const filename = saved.slice("/uploads/".length);

  assert.equal(await readStoredUploadOwner(filename), "owner-only");
  assert.equal(await readUploadOwner(filename), "owner-only");
  assert.equal(await readStoredUploadOwner("missing-owner.jpg"), null);

  const bytes = await readUploadBuffer(saved);
  assert.ok(bytes);
  assert.deepEqual(bytes, tinyJpeg);
  assert.equal(await deleteLocalUpload(saved), true);
});
