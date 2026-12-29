import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compareHealthBookPeople,
  formatHealthBookPersonName,
  formatHealthBookStoreCardLabel,
  formatHealthBookStoreNames,
  healthBookDraftCanSave,
  healthBookSheetMaxHeight,
  healthBookListedName,
  isHealthBookDateAllowed,
  isHealthBookDatePast,
  healthBookUserDisplayName,
  isHealthBookPersonInScope,
  isValidHealthBookYmd,
  normalizeHealthBookName,
} from "../src/lib/health-books-shared";

test("healthBookUserDisplayName uses display name then username", () => {
  assert.equal(healthBookUserDisplayName("Ivan Petrov", "ivan"), "Ivan Petrov");
  assert.equal(healthBookUserDisplayName("  ", "maria"), "maria");
});

test("healthBookListedName keeps typed names for people without an account", () => {
  assert.equal(
    healthBookListedName({
      userId: null,
      firstName: "Petya Georgieva",
      lastName: "",
    }),
    "Petya Georgieva",
  );
});

test("healthBookListedName keeps the stored book name even for team people", () => {
  assert.equal(
    healthBookListedName({
      userId: "u1",
      firstName: "Алекс Демо",
      lastName: "",
      displayName: "Алекс",
      username: "alex_demo",
    }),
    "Алекс Демо",
  );
  assert.equal(
    healthBookListedName({
      userId: "u2",
      firstName: "",
      lastName: "",
      displayName: "  ",
      username: "hb_staff1",
    }),
    "hb_staff1",
  );
});

test("formatHealthBookPersonName joins first and last name", () => {
  assert.equal(formatHealthBookPersonName("Ivan", "Petrov"), "Ivan Petrov");
  assert.equal(formatHealthBookPersonName("maria", ""), "maria");
});

test("normalizeHealthBookName keeps a full name in one field", () => {
  assert.equal(normalizeHealthBookName("  Petya   Georgieva  "), "Petya Georgieva");
});

test("formatHealthBookStoreCardLabel keeps one line with at most two names", () => {
  assert.equal(formatHealthBookStoreCardLabel(["Store A"]), "Store A");
  assert.equal(
    formatHealthBookStoreCardLabel(["Store A", "Store B"]),
    "Store A, Store B",
  );
  assert.equal(
    formatHealthBookStoreCardLabel(["Store A", "Store B", "Store C"]),
    "Store A, Store B, ...",
  );
});

test("healthBookDraftCanSave needs name, date, and locations for a custom person", () => {
  assert.equal(
    healthBookDraftCanSave({
      extraPerson: true,
      name: "",
      expiresOn: "2027-06-15",
      storeIds: ["a"],
    }),
    false,
  );
  assert.equal(
    healthBookDraftCanSave({
      extraPerson: true,
      name: "Petya",
      expiresOn: "",
      storeIds: ["a"],
    }),
    false,
  );
  assert.equal(
    healthBookDraftCanSave({
      extraPerson: false,
      name: "",
      expiresOn: "2027-06-15",
      storeIds: [],
    }),
    false,
  );
  assert.equal(
    healthBookDraftCanSave({
      extraPerson: false,
      name: "Алекс Демо",
      expiresOn: "2027-06-15",
      storeIds: [],
    }),
    true,
  );
  assert.equal(
    healthBookDraftCanSave({
      extraPerson: true,
      name: "Petya Georgieva",
      expiresOn: "2027-06-15",
      storeIds: ["a"],
    }),
    true,
  );
});

test("health book dates allow a recent past day and reject dates outside the picker window", () => {
  assert.equal(isHealthBookDatePast("2026-12-10", "2026-12-25"), true);
  assert.equal(isHealthBookDatePast("2026-12-25", "2026-12-25"), false);
  assert.equal(isHealthBookDateAllowed("2026-12-10"), true);
  assert.equal(isHealthBookDateAllowed("2020-01-01"), false);
  assert.equal(isHealthBookDateAllowed("not-a-date"), false);
});

test("formatHealthBookStoreNames keeps known location names in person order", () => {
  assert.deepEqual(
    formatHealthBookStoreNames(
      ["b", "missing", "a"],
      [
        { id: "a", name: "Store A" },
        { id: "b", name: "Store B" },
      ],
    ),
    ["Store B", "Store A"],
  );
});

test("compareHealthBookPeople sorts by expiry then name, missing dates last", () => {
  const rows = [
    { name: "B Two", expiresOn: null },
    { name: "A One", expiresOn: "2027-02-01" },
    { name: "C Three", expiresOn: "2027-01-15" },
    { name: "D Four", expiresOn: "2027-01-15" },
  ];
  rows.sort(compareHealthBookPeople);
  assert.deepEqual(
    rows.map((row) => row.name),
    ["C Three", "D Four", "A One", "B Two"],
  );
});

test("isHealthBookPersonInScope owner vs manager", () => {
  assert.equal(
    isHealthBookPersonInScope({
      isOwner: true,
      storeIds: [],
      enabledStoreIds: ["a"],
    }),
    true,
  );
  assert.equal(
    isHealthBookPersonInScope({
      isOwner: false,
      storeIds: [],
      enabledStoreIds: ["a"],
    }),
    false,
  );
  assert.equal(
    isHealthBookPersonInScope({
      isOwner: false,
      storeIds: ["b"],
      enabledStoreIds: ["a"],
    }),
    false,
  );
  assert.equal(
    isHealthBookPersonInScope({
      isOwner: false,
      storeIds: ["a", "b"],
      enabledStoreIds: ["a"],
    }),
    true,
  );
});

test("healthBookSheetMaxHeight stays inside the visible viewport", () => {
  assert.equal(healthBookSheetMaxHeight(0), "min(92dvh, 42rem)");
  assert.equal(healthBookSheetMaxHeight(340), "min(42rem, 328px)");
  assert.equal(healthBookSheetMaxHeight(900), "min(42rem, 888px)");
});

test("isValidHealthBookYmd accepts real calendar dates", () => {
  assert.equal(isValidHealthBookYmd("2027-02-28"), true);
  assert.equal(isValidHealthBookYmd("2027-02-29"), false);
  assert.equal(isValidHealthBookYmd("27-02-28"), false);
});
