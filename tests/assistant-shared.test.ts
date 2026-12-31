import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseAssistantChatTurns,
  parseAssistantReadArgs,
} from "../src/lib/assistant-shared";
import {
  getAssistantRetryAfterMs,
  resetAssistantRateLimitForTests,
  takeAssistantSlot,
} from "../src/lib/assistant-rate-limit";
import {
  ASSISTANT_FREE_MODELS,
  assistantFreeGeminiKey,
  isAssistantAiConfigured,
  mockAssistantReply,
} from "../src/lib/assistant-ai";
import { readAssistantHelp } from "../src/lib/assistant-help";
import type { AssistantAccess } from "../src/lib/assistant-access";

test("assistant chat history accepts short user and assistant turns", () => {
  const turns = parseAssistantChatTurns([
    { role: "user", text: "What expires soon?" },
    { role: "assistant", text: "Milk tomorrow." },
  ]);
  assert.equal(turns?.length, 2);
  assert.equal(parseAssistantChatTurns([{ role: "system", text: "no" }]), null);
});

test("read_section args accept help and reject unknown sections", () => {
  assert.deepEqual(parseAssistantReadArgs({ section: "help", query: "temperature" }), {
    section: "help",
    query: "temperature",
  });
  assert.equal(parseAssistantReadArgs({ section: "passwords" }), null);
});

test("assistant rate limit blocks after the window fills", () => {
  resetAssistantRateLimitForTests();
  for (let i = 0; i < 30; i += 1) {
    assert.equal(takeAssistantSlot("user-a"), null);
  }
  assert.ok((takeAssistantSlot("user-a") ?? 0) > 0);
  assert.ok(getAssistantRetryAfterMs("user-a") > 0);
  resetAssistantRateLimitForTests();
});

test("mock assistant answers store facts and how-to questions", () => {
  const overview = {
    user: { username: "ana", role: "OWNER", homeUser: false },
    selectedStore: { id: "s1", name: "Main" },
    stores: [{ id: "s1", name: "Main" }],
    sections: ["stores", "help", "expiry"] as const,
    expiry: {
      total: 2,
      expired: 0,
      soon: [{ name: "Milk", quantity: 3, expiryDate: "2027-01-02" }],
    },
  };
  const fact = mockAssistantReply({
    message: "What expires soon?",
    locale: "en",
    overview: { ...overview, sections: [...overview.sections] },
    helpTitles: ["Expiry"],
  });
  assert.match(fact, /Milk/);
  const how = mockAssistantReply({
    message: "How do I mark a temperature?",
    locale: "en",
    overview: { ...overview, sections: [...overview.sections] },
    helpTitles: ["Temperature log", "Expiry"],
  });
  assert.match(how, /Temperature log/);
});

test("assistant uses only the free Gemini key and free model cascade", () => {
  const prevFree = process.env.GEMINI_API_KEY;
  const prevPaid = process.env.GEMINI_API_KEY_PAID;
  try {
    delete process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY_PAID = "paid-only-key";
    assert.equal(assistantFreeGeminiKey(), "");
    assert.equal(isAssistantAiConfigured(), false);

    process.env.GEMINI_API_KEY = "  free-test-key  ";
    assert.equal(assistantFreeGeminiKey(), "free-test-key");
    assert.equal(isAssistantAiConfigured(), true);
    assert.deepEqual([...ASSISTANT_FREE_MODELS], [
      "gemini-3.6-flash",
      "gemini-3.8-flash",
      "gemini-3-flash-preview",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
    ]);
  } finally {
    if (prevFree === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevFree;
    if (prevPaid === undefined) delete process.env.GEMINI_API_KEY_PAID;
    else process.env.GEMINI_API_KEY_PAID = prevPaid;
  }
});

test("help topics stay inside what the user can open", () => {
  const staff = {
    regulatory: false,
    managerLike: false,
    homeUser: false,
    sections: ["stores", "help", "expiry", "tasks", "temperature"],
  } as AssistantAccess;
  const staffHelp = readAssistantHelp(staff, "en", "health books");
  assert.equal(
    staffHelp.topics.some((topic) => topic.id === "healthBooks"),
    false,
  );
  assert.equal(
    staffHelp.topics.some((topic) => topic.id === "regulatory"),
    false,
  );
  const bgHelp = readAssistantHelp(staff, "bg", "горчица");
  assert.equal(
    bgHelp.topics.find((topic) => topic.id === "assistant")?.title,
    "Изтекла горчица",
  );
});
