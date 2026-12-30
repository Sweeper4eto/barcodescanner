import assert from "node:assert/strict";
import { test } from "node:test";
import {
  recordFormSaveEnabled,
  sameIdSet,
  sameStringList,
} from "../src/lib/record-form-save";
import {
  checklistCommentDraftDirty,
  checklistDraftCanSave,
  checklistDraftDirty,
} from "../src/lib/checklist";
import {
  temperatureMeasureDraftDirty,
  temperatureOwnerDraftDirty,
  temperatureSetupDraftCanSave,
} from "../src/lib/temperature";
import { healthBookDraftDirty } from "../src/lib/health-books-shared";
import { teamUserFormDirty } from "../src/lib/team-ui";

test("new Save stays off until required fields are filled", () => {
  assert.equal(
    recordFormSaveEnabled({
      mode: "create",
      requiredReady: false,
      dirty: true,
    }),
    false,
  );
  assert.equal(
    recordFormSaveEnabled({
      mode: "create",
      requiredReady: true,
      dirty: false,
    }),
    true,
  );
});

test("edit Save stays off until the form changes", () => {
  assert.equal(
    recordFormSaveEnabled({
      mode: "edit",
      requiredReady: true,
      dirty: false,
    }),
    false,
  );
  assert.equal(
    recordFormSaveEnabled({
      mode: "edit",
      requiredReady: true,
      dirty: true,
    }),
    true,
  );
  assert.equal(
    recordFormSaveEnabled({
      mode: "edit",
      requiredReady: false,
      dirty: true,
    }),
    false,
  );
});

test("temperature new Save needs a type and a name", () => {
  assert.equal(temperatureSetupDraftCanSave({ title: "", kind: "" }), false);
  assert.equal(
    temperatureSetupDraftCanSave({ title: "Dairy fridge", kind: "" }),
    false,
  );
  assert.equal(
    temperatureSetupDraftCanSave({ title: "  ", kind: "fridge" }),
    false,
  );
  assert.equal(
    temperatureSetupDraftCanSave({ title: "Dairy fridge", kind: "fridge" }),
    true,
  );
});

test("temperature and checklist edit detect a real change", () => {
  const setup = {
    title: "Fridge",
    kind: "fridge",
    note: "",
    minCelsius: "0",
    maxCelsius: "4",
    comment: "",
    celsius: "",
    commentImagePaths: [],
    commentImageDataUrls: [],
  };
  assert.equal(temperatureOwnerDraftDirty(setup, setup), false);
  assert.equal(
    temperatureOwnerDraftDirty(setup, { ...setup, title: "Milk fridge" }),
    true,
  );
  assert.equal(
    temperatureMeasureDraftDirty(setup, { ...setup, celsius: "3" }),
    true,
  );

  const task = {
    title: "Wash hands",
    note: "",
    comment: "",
    commentImagePaths: [],
    commentImageDataUrls: [],
    kind: "general" as const,
    trainer: "",
    recurrence: "daily" as const,
    dueDate: "",
    saveAsFavourite: false,
    assigneeUserId: "everyone",
  };
  assert.equal(checklistDraftCanSave(task), true);
  assert.equal(checklistDraftCanSave({ ...task, title: " " }), false);
  assert.equal(
    checklistDraftCanSave({ ...task, recurrence: "once", dueDate: "" }),
    false,
  );
  assert.equal(checklistDraftDirty(task, task), false);
  assert.equal(
    checklistDraftDirty(task, { ...task, title: "Wash hands twice" }),
    true,
  );
  assert.equal(
    checklistCommentDraftDirty(task, { ...task, comment: "Done" }),
    true,
  );
});

test("health book and team edit stay unchanged until a field changes", () => {
  const book = {
    name: "Petya",
    expiresOn: "2027-06-15",
    storeIds: ["a", "b"],
  };
  assert.equal(healthBookDraftDirty(book, book), false);
  assert.equal(
    healthBookDraftDirty(book, { ...book, storeIds: ["b", "a"] }),
    false,
  );
  assert.equal(healthBookDraftDirty(book, { ...book, name: "Petya G" }), true);

  const user = {
    displayName: "Sweps",
    username: "sweps",
    password: "",
    role: "OWNER",
    canRemoveExpiry: true,
    storeIds: ["s1"],
  };
  assert.equal(teamUserFormDirty(user, user), false);
  assert.equal(teamUserFormDirty(user, { ...user, password: "secret1" }), true);
});

test("sameStringList and sameIdSet compare photo order and store sets", () => {
  assert.equal(sameStringList(["a", "b"], ["a", "b"]), true);
  assert.equal(sameStringList(["a", "b"], ["b", "a"]), false);
  assert.equal(sameIdSet(["a", "b"], ["b", "a"]), true);
  assert.equal(sameIdSet(["a"], ["a", "b"]), false);
});
