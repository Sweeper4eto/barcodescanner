/** Gemini chat for the in-app assistant. Read-only tools, compact context. */

import type { Locale } from "@/i18n";
import type { AssistantAccess } from "@/lib/assistant-access";
import {
  loadAssistantOverview,
  readAssistantSection,
  type AssistantOverview,
} from "@/lib/assistant-data";
import { listAssistantHelpTopics } from "@/lib/assistant-help";
import {
  ASSISTANT_REPLY_MAX,
  ASSISTANT_TOOL_ROUNDS_MAX,
  clipAssistantText,
  parseAssistantReadArgs,
  type AssistantChatTurn,
} from "@/lib/assistant-shared";

/** Free-tier cascade only. Paid key is never used for the assistant. */
export const ASSISTANT_FREE_MODELS = [
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;
const FETCH_TIMEOUT_MS = 45_000;

type GeminiPart = {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { name?: string; args?: unknown; id?: string };
};

type GeminiResponse = {
  error?: { message?: string; status?: string };
  promptFeedback?: { blockReason?: string };
  candidates?: Array<{
    finishReason?: string;
    content?: { role?: string; parts?: GeminiPart[] };
  }>;
};

export function assistantFreeGeminiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() || "";
}

export function isAssistantAiConfigured(): boolean {
  return Boolean(assistantFreeGeminiKey());
}

export function shouldMockAssistant(): boolean {
  if (process.env.ASSISTANT_MOCK === "1") return true;
  if (process.env.ASSISTANT_MOCK === "0") return false;
  return process.env.TEST_MODE === "1";
}

function assistantApiKey(): string {
  const key = assistantFreeGeminiKey();
  if (!key) throw new Error("ASSISTANT_UNAVAILABLE");
  return key;
}

function helpIndex(access: AssistantAccess, locale: Locale): string {
  return listAssistantHelpTopics(access, locale)
    .map((topic) => topic.id)
    .join(", ");
}

export function buildAssistantSystemPrompt(
  access: AssistantAccess,
  locale: Locale,
  overview: AssistantOverview,
): string {
  const language = locale === "bg" ? "Bulgarian" : "English";
  const name = locale === "bg" ? "Изтекла горчица" : "Expired Mustard";
  return [
    `You are ${name}, the expire365 in-app assistant.`,
    `If asked for your name, say ${name}.`,
    `Answer in ${language}. Keep answers short and concrete.`,
    "Write plain text only. No markdown, no asterisks, no tables.",
    `Today is ${overview.today} in ${overview.timeZone}. Use this date for today, days left, and questions such as expires within 10 days.`,
    "Never say the current system date is missing. The overview today field is the current date.",
    `Support phone is ${overview.support.phone}. It is shown on Support, named ${overview.support.screenBg} in Bulgarian. Never say the support phone is missing.`,
    "Read the matching screen for the question: expiry, tasks, temperature, incoming, healthBooks, ddd, writeOffs, team, schedule, analytics, billing, activity, notifications, settings, support, buyList.",
    overview.notifications
      ? `Alerts are on ${overview.notifications.screenBg}. Early ${overview.notifications.earlyEnabled ? overview.notifications.earlyDays : "off"} days, urgent ${overview.notifications.urgentEnabled ? overview.notifications.urgentDays : "off"} days.`
      : "Alerts settings are in the notifications section.",
    "Home has no Write-offs or Бракувани tile. Write-off ranking is on Statistics, named Статистика in Bulgarian.",
    "When asked what is written off most, answer with product names and quantities from overview writeOffs or analytics topWasteProducts.",
    "Name only real screens this user can open. Never invent a Home tile.",
    "Answer fact questions from the data. Name a screen when the user asks where to look or how to do something.",
    "You can read only what this signed-in user can already open in the app.",
    "You can also explain how current screens and actions work.",
    "You cannot save, delete, mark done, or change any record.",
    "Use only the overview, help topics, and read_section results. If data is missing, say so.",
    "Products have names, not categories. For dairy questions search expiry with short words such as milk, мляко, сирене, кисело, yogurt.",
    "Do not invent products, people, temperatures, completed checks, phone numbers, or menu sections.",
    "HACCP or legal questions: explain the app steps, and say this is not legal advice.",
    `Readable sections: ${access.sections.join(", ")}.`,
    `Help topic ids: ${helpIndex(access, locale)}.`,
    "Call read_section when the overview is not enough.",
    "For how-to questions call read_section with section help and a short query.",
    `Overview JSON: ${JSON.stringify(overview)}`,
  ].join("\n");
}

function toolDeclaration() {
  return {
    functionDeclarations: [
      {
        name: "read_section",
        description:
          "Read one section the user can already see, or help for how a current feature works.",
        parameters: {
          type: "object",
          properties: {
            section: {
              type: "string",
              description:
                "stores, expiry, buyList, tasks, temperature, incoming, healthBooks, ddd, writeOffs, team, schedule, analytics, billing, activity, notifications, settings, support, regulatory, help",
            },
            storeId: { type: "string" },
            query: { type: "string" },
            date: { type: "string", description: "YYYY-MM-DD" },
            month: { type: "string", description: "YYYY-MM" },
          },
          required: ["section"],
        },
      },
    ],
  };
}

function historyContents(history: AssistantChatTurn[], message: string) {
  const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> =
    [];
  for (const turn of history) {
    contents.push({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.text }],
    });
  }
  contents.push({ role: "user", parts: [{ text: message }] });
  return contents;
}

function extractText(parts: GeminiPart[] | undefined): string {
  return (
    parts
      ?.filter((part) => part.text && !part.thought)
      .map((part) => part.text ?? "")
      .join("\n")
      .trim() ?? ""
  );
}

function extractFunctionCall(parts: GeminiPart[] | undefined) {
  return parts?.find((part) => part.functionCall?.name)?.functionCall ?? null;
}

async function generateGemini(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
): Promise<GeminiResponse> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("ASSISTANT_TIMEOUT");
  }
  const data = (await response.json().catch(() => null)) as GeminiResponse | null;
  if (!response.ok) {
    const detail = data?.error?.message || data?.error?.status || "PROVIDER";
    throw new Error(`ASSISTANT_PROVIDER:${response.status}:${detail}`);
  }
  if (!data) throw new Error("ASSISTANT_EMPTY");
  if (data.promptFeedback?.blockReason) {
    throw new Error(`ASSISTANT_EMPTY:${data.promptFeedback.blockReason}`);
  }
  return data;
}

async function generateWithFallback(
  apiKey: string,
  body: Record<string, unknown>,
): Promise<GeminiResponse> {
  for (const model of ASSISTANT_FREE_MODELS) {
    try {
      return await generateGemini(apiKey, model, body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "ASSISTANT_FAILED";
      console.error("[assistant]", model, message.slice(0, 200));
    }
  }
  throw new Error("ASSISTANT_UNAVAILABLE");
}

export function mockAssistantReply(input: {
  message: string;
  locale: Locale;
  overview: AssistantOverview;
  helpTitles: string[];
}): string {
  const q = input.message.toLowerCase();
  const support = input.overview.support;
  if (
    /телефон|phone|поддръж|support/.test(q) &&
    support?.phone
  ) {
    const screen =
      input.locale === "bg" ? support.screenBg : support.screenEn;
    return input.locale === "bg"
      ? `Телефонът на поддръжката е ${support.phone}. Показан е в ${screen}.`
      : `The support phone is ${support.phone}. It is shown on ${screen}.`;
  }
  if (/брак|write.?off|waste|scrap/.test(q)) {
    const top = input.overview.writeOffs?.top ?? [];
    const screen =
      input.locale === "bg"
        ? (input.overview.writeOffs?.screenBg ?? "Статистика")
        : (input.overview.writeOffs?.screenEn ?? "Statistics");
    if (top.length === 0) {
      return input.locale === "bg"
        ? input.overview.writeOffs
          ? `Този месец няма отбелязан брак. Класацията е в ${screen}.`
          : "Нямате достъп до брака. Той се вижда в Статистика от собственик или управител."
        : input.overview.writeOffs
          ? `There is no write-off this month. The ranking is on ${screen}.`
          : "You cannot read write-offs. Owners and managers see them on Statistics.";
    }
    const lines = top
      .slice(0, 5)
      .map((item) => `${item.name} (${item.writeOffQty})`)
      .join(", ");
    return input.locale === "bg"
      ? `Най-много този месец: ${lines}. Класацията е в ${screen}.`
      : `Most written off this month: ${lines}. The ranking is on ${screen}.`;
  }
  if (/извести|alert|notif/.test(q) && input.overview.notifications) {
    const alerts = input.overview.notifications;
    const screen = input.locale === "bg" ? alerts.screenBg : alerts.screenEn;
    return input.locale === "bg"
      ? `${screen}: ранно ${alerts.earlyEnabled ? `${alerts.earlyDays} дни` : "изключено"}, спешно ${alerts.urgentEnabled ? `${alerts.urgentDays} дни` : "изключено"}.`
      : `${screen}: early ${alerts.earlyEnabled ? `${alerts.earlyDays} days` : "off"}, urgent ${alerts.urgentEnabled ? `${alerts.urgentDays} days` : "off"}.`;
  }
  if (/дата|date|днес|today/.test(q) && !/изтич|expir|млеч|milk|dairy/.test(q)) {
    return input.locale === "bg"
      ? `Днес е ${input.overview.today}.`
      : `Today is ${input.overview.today}.`;
  }
  const howTo =
    /(?:^|[^\p{L}])(?:как|how|къде|where|отвор|open|направ|mark|маркир|добав|add)(?:[^\p{L}]|$)/u.test(
      q,
    );
  if (howTo) {
    const titles = input.helpTitles.slice(0, 6).join(", ");
    return input.locale === "bg"
      ? `Мога да обясня текущите екрани: ${titles}. Кажете кой екран ви трябва.`
      : `I can explain the current screens: ${titles}. Tell me which screen you need.`;
  }
  const windowMatch = q.match(/(\d+)\s*(?:дни|days)/);
  const windowDays = windowMatch ? Number(windowMatch[1]) : null;
  const dairy = /млеч|milk|dairy|сирен|кисел|yogurt|yogurt/.test(q);
  const soonRows = (input.overview.expiry?.soon ?? []).filter((item) => {
    if (windowDays != null && item.daysLeft > windowDays) return false;
    if (!dairy) return true;
    return /мляк|milk|сирен|cheese|кисел|yogurt|dairy|кашкавал/.test(
      item.name.toLowerCase(),
    );
  });
  if (soonRows.length > 0) {
    const lines = soonRows
      .slice(0, 12)
      .map((item) => `${item.name} (${item.expiryDate}, ${item.daysLeft})`)
      .join(", ");
    return input.locale === "bg"
      ? `Днес е ${input.overview.today}. ${lines}.`
      : `Today is ${input.overview.today}. ${lines}.`;
  }
  const soon = input.overview.expiry?.soon?.[0];
  if (soon) {
    return input.locale === "bg"
      ? `В ${input.overview.selectedStore.name} има ${input.overview.expiry?.total ?? 0} записа в Годност. Най-близък срок: ${soon.name} (${soon.expiryDate}).`
      : `${input.overview.selectedStore.name} has ${input.overview.expiry?.total ?? 0} expiry rows. Soonest: ${soon.name} (${soon.expiryDate}).`;
  }
  if (input.overview.tasks) {
    return input.locale === "bg"
      ? `Днес има ${input.overview.tasks.open} отворени задачи от ${input.overview.tasks.due}.`
      : `Today ${input.overview.tasks.open} of ${input.overview.tasks.due} tasks are still open.`;
  }
  return input.locale === "bg"
    ? `Мога да чета: ${input.overview.sections.join(", ")}.`
    : `I can read: ${input.overview.sections.join(", ")}.`;
}

export async function answerAssistantQuestion(input: {
  access: AssistantAccess;
  locale: Locale;
  message: string;
  history: AssistantChatTurn[];
}): Promise<string> {
  const overview = await loadAssistantOverview(input.access);
  if (shouldMockAssistant()) {
    return mockAssistantReply({
      message: input.message,
      locale: input.locale,
      overview,
      helpTitles: listAssistantHelpTopics(input.access, input.locale).map(
        (topic) => topic.title,
      ),
    });
  }
  if (!isAssistantAiConfigured()) {
    throw new Error("ASSISTANT_UNAVAILABLE");
  }

  const apiKey = assistantApiKey();
  const contents = historyContents(input.history, input.message);
  const systemInstruction = {
    parts: [{ text: buildAssistantSystemPrompt(input.access, input.locale, overview) }],
  };

  for (let round = 0; round < ASSISTANT_TOOL_ROUNDS_MAX; round += 1) {
    const data = await generateWithFallback(apiKey, {
      systemInstruction,
      contents,
      tools: [toolDeclaration()],
      generationConfig: {
        maxOutputTokens: 1024,
        temperature: 0.3,
      },
    });
    const candidate = data.candidates?.[0]?.content;
    const parts = candidate?.parts;
    const call = extractFunctionCall(parts);
    if (call?.name === "read_section") {
      const args = parseAssistantReadArgs(call.args) ?? {
        section: "help" as const,
        query: input.message,
      };
      const result = await readAssistantSection(
        input.access,
        args,
        input.locale,
      );
      contents.push({
        role: "model",
        parts: (parts ?? [
          { functionCall: { name: "read_section", args: call.args ?? args } },
        ]) as Array<Record<string, unknown>>,
      });
      contents.push({
        role: "user",
        parts: [
          {
            functionResponse: {
              name: "read_section",
              id: call.id,
              response: { result },
            },
          },
        ],
      });
      continue;
    }
    const text = extractText(parts)
      .replace(/\*\*/g, "")
      .replace(/^\s*[\*\-]\s+/gm, "")
      .trim();
    if (text) return clipAssistantText(text, ASSISTANT_REPLY_MAX);
    throw new Error("ASSISTANT_EMPTY");
  }

  throw new Error("ASSISTANT_EMPTY");
}