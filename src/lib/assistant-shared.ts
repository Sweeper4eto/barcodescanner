/** Client-safe AI assistant types and limits. */

export const ASSISTANT_MESSAGE_MAX = 1000;
export const ASSISTANT_HISTORY_MAX = 8;
export const ASSISTANT_REPLY_MAX = 4000;
export const ASSISTANT_LIST_CAP = 40;
export const ASSISTANT_TOOL_ROUNDS_MAX = 4;
export const ASSISTANT_COMPOSER_MIN_PX = 72;
export const ASSISTANT_COMPOSER_MAX_PX = 160;

export function assistantComposerHeight(scrollHeight: number): number {
  const height = Number.isFinite(scrollHeight) ? scrollHeight : ASSISTANT_COMPOSER_MIN_PX;
  return Math.min(
    ASSISTANT_COMPOSER_MAX_PX,
    Math.max(ASSISTANT_COMPOSER_MIN_PX, Math.ceil(height)),
  );
}

export const ASSISTANT_SECTIONS = [
  "stores",
  "expiry",
  "buyList",
  "tasks",
  "temperature",
  "incoming",
  "healthBooks",
  "ddd",
  "writeOffs",
  "team",
  "schedule",
  "analytics",
  "billing",
  "activity",
  "notifications",
  "settings",
  "support",
  "regulatory",
  "help",
] as const;

export type AssistantSection = (typeof ASSISTANT_SECTIONS)[number];

export type AssistantChatTurn = {
  role: "user" | "assistant";
  text: string;
};

export type AssistantReadArgs = {
  section: AssistantSection;
  storeId?: string;
  query?: string;
  date?: string;
  month?: string;
};

export function isAssistantSection(value: unknown): value is AssistantSection {
  return (
    typeof value === "string" &&
    (ASSISTANT_SECTIONS as readonly string[]).includes(value)
  );
}

export function clipAssistantText(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return trimmed.slice(0, max);
}

export function parseAssistantChatTurns(
  value: unknown,
): AssistantChatTurn[] | null {
  if (value == null) return [];
  if (!Array.isArray(value)) return null;
  if (value.length > ASSISTANT_HISTORY_MAX) return null;
  const turns: AssistantChatTurn[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if (role !== "user" && role !== "assistant") return null;
    if (typeof text !== "string") return null;
    const clipped = clipAssistantText(text, ASSISTANT_MESSAGE_MAX);
    if (!clipped) return null;
    turns.push({ role, text: clipped });
  }
  return turns;
}

export function parseAssistantReadArgs(
  value: unknown,
): AssistantReadArgs | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (!isAssistantSection(raw.section)) return null;
  const args: AssistantReadArgs = { section: raw.section };
  if (typeof raw.storeId === "string" && raw.storeId.trim()) {
    args.storeId = raw.storeId.trim();
  }
  if (typeof raw.query === "string" && raw.query.trim()) {
    args.query = clipAssistantText(raw.query, 120);
  }
  if (typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)) {
    args.date = raw.date;
  }
  if (typeof raw.month === "string" && /^\d{4}-\d{2}$/.test(raw.month)) {
    args.month = raw.month;
  }
  return args;
}
