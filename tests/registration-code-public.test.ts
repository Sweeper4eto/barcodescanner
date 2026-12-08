import assert from "node:assert/strict";
import { test } from "node:test";
import {
  REGISTRATION_SUPPORT_EMAIL,
  REGISTRATION_SUPPORT_PHONE_DISPLAY,
  REGISTRATION_SUPPORT_PHONE_TEL,
  getRegistrationCodeIssue,
  isRegistrationCodeMissing,
  normalizeRegistrationCode,
  shouldShowRegistrationClosedDialog,
} from "../src/lib/registration-code-public";

test("isRegistrationCodeMissing treats blank and spaced codes as missing", () => {
  assert.equal(isRegistrationCodeMissing(""), true);
  assert.equal(isRegistrationCodeMissing("   "), true);
  assert.equal(isRegistrationCodeMissing("12345678"), false);
  assert.equal(isRegistrationCodeMissing(" 12 "), false);
});

test("normalizeRegistrationCode strips spaces", () => {
  assert.equal(normalizeRegistrationCode(" 12 34 56 78 "), "12345678");
});

test("getRegistrationCodeIssue covers missing digits and length", () => {
  assert.equal(getRegistrationCodeIssue(""), "missing");
  assert.equal(getRegistrationCodeIssue("12ab"), "digits");
  assert.equal(getRegistrationCodeIssue("123"), "length");
  assert.equal(getRegistrationCodeIssue("12345678"), null);
});

test("closed-registration dialog only when other fields are valid", () => {
  assert.equal(shouldShowRegistrationClosedDialog(false, ""), false);
  assert.equal(shouldShowRegistrationClosedDialog(true, ""), true);
  assert.equal(shouldShowRegistrationClosedDialog(true, "123"), true);
  assert.equal(shouldShowRegistrationClosedDialog(true, "12345678"), false);
});

test("registration support contacts stay public and dialable", () => {
  assert.equal(REGISTRATION_SUPPORT_PHONE_DISPLAY, "+359 887 628 654");
  assert.equal(REGISTRATION_SUPPORT_PHONE_TEL, "+359887628654");
  assert.equal(REGISTRATION_SUPPORT_EMAIL, "expire365@gmail.com");
});
