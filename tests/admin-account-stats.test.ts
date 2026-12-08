import assert from "node:assert/strict";
import { test } from "node:test";
import {
  countBillableBusinessAccounts,
  countBillableLiveLocations,
  filterClientsByActiveStatus,
  isBillableActiveBusinessClient,
} from "../src/lib/admin-account-stats";

const sample = [
  {
    id: "a",
    homeUser: false,
    active: true,
    paymentsRequired: true,
    activeStoreCount: 2,
  },
  {
    id: "b",
    homeUser: false,
    active: true,
    paymentsRequired: false,
    activeStoreCount: 5,
  },
  {
    id: "c",
    homeUser: false,
    active: false,
    paymentsRequired: true,
    activeStoreCount: 3,
  },
  {
    id: "d",
    homeUser: true,
    active: true,
    paymentsRequired: false,
    activeStoreCount: 1,
  },
];

test("filterClientsByActiveStatus defaults paths", () => {
  assert.deepEqual(
    filterClientsByActiveStatus(sample, "active").map((c) => c.id),
    ["a", "b", "d"],
  );
  assert.deepEqual(
    filterClientsByActiveStatus(sample, "inactive").map((c) => c.id),
    ["c"],
  );
  assert.equal(filterClientsByActiveStatus(sample, "all").length, 4);
});

test("billable active business requires active + payments on", () => {
  assert.equal(isBillableActiveBusinessClient(sample[0]!), true);
  assert.equal(isBillableActiveBusinessClient(sample[1]!), false);
  assert.equal(isBillableActiveBusinessClient(sample[2]!), false);
  assert.equal(isBillableActiveBusinessClient(sample[3]!), false);
});

test("header counters ignore inactive and payments-off accounts", () => {
  assert.equal(countBillableBusinessAccounts(sample), 1);
  assert.equal(countBillableLiveLocations(sample), 2);
  // Payments-off account with 5 active stores must not add to live locations.
  assert.equal(
    countBillableLiveLocations([
      {
        homeUser: false,
        active: true,
        paymentsRequired: false,
        activeStoreCount: 5,
      },
    ]),
    0,
  );
});
