import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assistantComposerHeight,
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
  buildAssistantSystemPrompt,
  mockAssistantReply,
} from "../src/lib/assistant-ai";
import {
  assistantCalendarToday,
  assistantDaysLeft,
  assistantExpiryQueryMatches,
  rankAssistantWriteOffs,
} from "../src/lib/assistant-data";
import { readAssistantHelp } from "../src/lib/assistant-help";
import type { AssistantAccess } from "../src/lib/assistant-access";
import { REGISTRATION_SUPPORT_PHONE_DISPLAY } from "../src/lib/registration-code-public";

const support = {
  screenEn: "Support",
  screenBg: "Поддръжка",
  phone: REGISTRATION_SUPPORT_PHONE_DISPLAY,
};

test("assistant chat history accepts short user and assistant turns", () => {
  const turns = parseAssistantChatTurns([
    { role: "user", text: "What expires soon?" },
    { role: "assistant", text: "Milk tomorrow." },
  ]);
  assert.equal(turns?.length, 2);
  assert.equal(parseAssistantChatTurns([{ role: "system", text: "no" }]), null);
});

test("assistant composer grows with typed text and then stops", () => {
  assert.equal(assistantComposerHeight(40), 72);
  assert.equal(assistantComposerHeight(110), 110);
  assert.equal(assistantComposerHeight(240), 160);
});

test("read_section args accept help and reject unknown sections", () => {
  assert.deepEqual(parseAssistantReadArgs({ section: "help", query: "temperature" }), {
    section: "help",
    query: "temperature",
  });
  assert.equal(parseAssistantReadArgs({ section: "passwords" }), null);
  assert.deepEqual(parseAssistantReadArgs({ section: "notifications" }), {
    section: "notifications",
  });
  assert.deepEqual(parseAssistantReadArgs({ section: "settings" }), {
    section: "settings",
  });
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
    today: "2026-12-31",
    timeZone: "Europe/Sofia",
    user: { username: "ana", role: "OWNER", homeUser: false },
    selectedStore: { id: "s1", name: "Main" },
    stores: [{ id: "s1", name: "Main" }],
    sections: ["stores", "help", "expiry"] as const,
    support,
    expiry: {
      total: 2,
      expired: 0,
      soon: [
        {
          name: "Прясно мляко",
          quantity: 3,
          expiryDate: "2027-01-05",
          daysLeft: 5,
        },
      ],
    },
  };
  const fact = mockAssistantReply({
    message: "What expires soon?",
    locale: "en",
    overview: { ...overview, sections: [...overview.sections] },
    helpTitles: ["Expiry"],
  });
  assert.match(fact, /Прясно мляко/);
  const how = mockAssistantReply({
    message: "How do I mark a temperature?",
    locale: "en",
    overview: { ...overview, sections: [...overview.sections] },
    helpTitles: ["Temperature log", "Expiry"],
  });
  assert.match(how, /Temperature log/);
  const dairy = mockAssistantReply({
    message: "кажи ми всички млечни които изтичат до 10 дни",
    locale: "bg",
    overview: { ...overview, sections: [...overview.sections] },
    helpTitles: ["Годност"],
  });
  assert.match(dairy, /2026-12-31/);
  assert.match(dairy, /Прясно мляко/);
  assert.doesNotMatch(dairy, /системн|нямам|не разполага/i);
});

test("assistant overview date helpers use the Sofia calendar day", () => {
  assert.equal(assistantDaysLeft("2027-01-10", "2026-12-31"), 10);
  assert.equal(assistantDaysLeft("2026-12-30", "2026-12-31"), -1);
  assert.match(assistantCalendarToday(), /^\d{4}-\d{2}-\d{2}$/);
});

test("dairy expiry query matches milk and cheese names", () => {
  assert.equal(assistantExpiryQueryMatches("Прясно мляко", "млечни"), true);
  assert.equal(assistantExpiryQueryMatches("Кашкавал", "млечни"), true);
  assert.equal(assistantExpiryQueryMatches("Хляб", "млечни"), false);
});

test("assistant system prompt includes today's Sofia date", () => {
  const prompt = buildAssistantSystemPrompt(
    {
      sections: ["stores", "help", "expiry"],
    } as AssistantAccess,
    "bg",
    {
      today: "2026-12-31",
      timeZone: "Europe/Sofia",
      user: { username: "ana", role: "OWNER", homeUser: false },
      selectedStore: { id: "s1", name: "Main" },
      stores: [{ id: "s1", name: "Main" }],
      sections: ["stores", "help", "expiry"],
      support,
    },
  );
  assert.match(prompt, /You are AI асистент/);
  assert.match(prompt, /Today is 2026-12-31 in Europe\/Sofia/);
  assert.match(prompt, /Never say the current system date is missing/);
  assert.match(prompt, /\+359 887 628 654/);
  assert.match(prompt, /Home has no Write-offs or Бракувани tile/);
});

test("write-off ranking sorts products by quantity this period", () => {
  assert.deepEqual(
    rankAssistantWriteOffs([
      { name: "Хляб", writeOffQuantity: 1 },
      { name: "Кисело мляко", writeOffQuantity: 4 },
      { name: "Хляб", writeOffQuantity: 2 },
    ]),
    [
      { name: "Кисело мляко", writeOffQty: 4 },
      { name: "Хляб", writeOffQty: 3 },
    ],
  );
});

test("mock assistant gives the support phone and top write-off from Statistics", () => {
  const overview = {
    today: "2026-12-31",
    timeZone: "Europe/Sofia",
    user: { username: "ana", role: "OWNER", homeUser: false },
    selectedStore: { id: "s1", name: "Main" },
    stores: [{ id: "s1", name: "Main" }],
    sections: ["stores", "help", "expiry", "writeOffs", "analytics"],
    support,
    writeOffs: {
      screenEn: "Statistics",
      screenBg: "Статистика",
      period: "thisMonth" as const,
      top: [{ name: "Кисело мляко Балкан 400г", writeOffQty: 6 }],
    },
  };
  const phone = mockAssistantReply({
    message: "дай ми телефона на поддръжката",
    locale: "bg",
    overview,
    helpTitles: ["Поддръжка"],
  });
  assert.match(phone, /\+359 887 628 654/);
  assert.match(phone, /Поддръжка/);
  assert.doesNotMatch(phone, /няма телефон|не разполага/i);

  const waste = mockAssistantReply({
    message: "кое бракуваме най-много",
    locale: "bg",
    overview,
    helpTitles: ["Статистика"],
  });
  assert.match(waste, /Кисело мляко Балкан 400г/);
  assert.match(waste, /Статистика/);
  assert.doesNotMatch(waste, /главното меню|секцията бракувани|плочка Бракувани/i);
});

test("help matches write-off questions to Statistics and phone questions to Support", () => {
  const owner = {
    regulatory: false,
    managerLike: true,
    homeUser: false,
    sections: ["stores", "help", "expiry", "writeOffs", "analytics"],
  } as AssistantAccess;
  const wasteHelp = readAssistantHelp(owner, "bg", "бракуваме");
  assert.equal(
    wasteHelp.topics.some((topic) => topic.id === "analytics"),
    true,
  );
  assert.match(
    wasteHelp.topics.find((topic) => topic.id === "analytics")?.steps.join(" ") ??
      "",
    /Статистика|Най-бракувани/,
  );
  const phoneHelp = readAssistantHelp(owner, "bg", "телефона на поддръжката");
  assert.equal(
    phoneHelp.topics.some((topic) => topic.id === "support"),
    true,
  );
  assert.match(
    phoneHelp.topics.find((topic) => topic.id === "support")?.steps.join(" ") ??
      "",
    /\+359 887 628 654/,
  );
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

test("staff help includes Alerts and hides Settings", () => {
  const staff = {
    regulatory: false,
    managerLike: false,
    homeUser: false,
    sections: ["stores", "help", "expiry", "notifications", "support", "tasks"],
  } as AssistantAccess;
  const help = readAssistantHelp(staff, "bg", "известия");
  assert.equal(
    help.topics.some((topic) => topic.id === "notifications"),
    true,
  );
  assert.equal(
    help.topics.some((topic) => topic.id === "settings"),
    false,
  );
});

test("mock assistant answers alert day settings", () => {
  const reply = mockAssistantReply({
    message: "колко дни преди срока са известията",
    locale: "bg",
    overview: {
      today: "2026-12-31",
      timeZone: "Europe/Sofia",
      user: { username: "ana", role: "OWNER", homeUser: false },
      selectedStore: { id: "s1", name: "Main" },
      stores: [{ id: "s1", name: "Main" }],
      sections: ["stores", "help", "expiry", "notifications", "support"],
      support,
      notifications: {
        screenEn: "Alerts",
        screenBg: "Известия",
        earlyEnabled: true,
        earlyDays: 7,
        urgentEnabled: true,
        urgentDays: 2,
        time1: "09:00",
        time2: "15:00",
      },
    },
    helpTitles: ["Известия"],
  });
  assert.match(reply, /7 дни/);
  assert.match(reply, /2 дни/);
  assert.match(reply, /Известия/);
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
  const bgHelp = readAssistantHelp(staff, "bg", "асистент");
  assert.equal(
    bgHelp.topics.find((topic) => topic.id === "assistant")?.title,
    "AI асистент",
  );
});
