import assert from "node:assert/strict";
import { test } from "node:test";
import { canScrollMoreDown } from "../src/lib/scroll-more";

test("canScrollMoreDown is true when content continues below the viewport", () => {
  assert.equal(
    canScrollMoreDown({
      scrollTop: 0,
      clientHeight: 700,
      scrollHeight: 1200,
    }),
    true,
  );
});

test("canScrollMoreDown is false when the list fits or is scrolled to the end", () => {
  assert.equal(
    canScrollMoreDown({
      scrollTop: 0,
      clientHeight: 700,
      scrollHeight: 640,
    }),
    false,
  );
  assert.equal(
    canScrollMoreDown({
      scrollTop: 500,
      clientHeight: 700,
      scrollHeight: 1200,
    }),
    false,
  );
});
