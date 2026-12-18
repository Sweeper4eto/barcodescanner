import test from "node:test";
import assert from "node:assert/strict";
import { isCapacitorNativeApp } from "../src/lib/capacitor-camera";

test("isCapacitorNativeApp is false outside a Capacitor WebView", () => {
  assert.equal(isCapacitorNativeApp(), false);
});
