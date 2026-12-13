import assert from "node:assert/strict";
import { test } from "node:test";
import {
  expiryListHref,
  isHubFlowRootPath,
  isScanSubflowPath,
  shouldShowAppBottomNav,
} from "../src/lib/app-navigation";

test("hides bottom nav on home hub and other launcher screens", () => {
  assert.equal(shouldShowAppBottomNav("/app"), false);
  assert.equal(shouldShowAppBottomNav("/app/"), false);
  assert.equal(shouldShowAppBottomNav("/app/team"), false);
  assert.equal(shouldShowAppBottomNav("/app/contact"), false);
  assert.equal(shouldShowAppBottomNav("/app/billing"), false);
  assert.equal(shouldShowAppBottomNav("/app/schedule"), false);
  assert.equal(shouldShowAppBottomNav("/app/settings"), false);
  assert.equal(shouldShowAppBottomNav("/app/settings/notifications"), false);
});

test("shows bottom nav inside the expiry work flow", () => {
  assert.equal(shouldShowAppBottomNav("/app/expiry"), true);
  assert.equal(shouldShowAppBottomNav("/app/scan"), true);
  assert.equal(shouldShowAppBottomNav("/app/add-product"), true);
  assert.equal(shouldShowAppBottomNav("/app/orders"), true);
  assert.equal(shouldShowAppBottomNav("/app/buy-list"), true);
  assert.equal(shouldShowAppBottomNav("/app/add-document"), true);
});

test("hub flow root: expiry list backs to home; nested expiry screens do not", () => {
  assert.equal(isHubFlowRootPath("/app/expiry"), true);
  assert.equal(isHubFlowRootPath("/app/expiry/"), true);
  assert.equal(isHubFlowRootPath("/app/scan"), false);
  assert.equal(isHubFlowRootPath("/app/settings/notifications"), true);
  assert.equal(isHubFlowRootPath("/app/contact"), true);
  assert.equal(isHubFlowRootPath("/app/team"), true);
  assert.equal(isHubFlowRootPath("/app/analytics"), true);
  assert.equal(isHubFlowRootPath("/app"), false);
});

test("expiry subflow paths exit to expiry list", () => {
  assert.equal(isScanSubflowPath("/app/scan"), true);
  assert.equal(isScanSubflowPath("/app/add-product"), true);
  assert.equal(isScanSubflowPath("/app/add-document"), true);
  assert.equal(isScanSubflowPath("/app/expiry"), false);
  assert.equal(expiryListHref("store1"), "/app/expiry?storeId=store1");
  assert.equal(expiryListHref(null), "/app/expiry");
});
