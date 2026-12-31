export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { apiT, getLocaleFromRequest } from "@/i18n";
import { resolveAssistantAccess } from "@/lib/assistant-access";
import {
  answerAssistantQuestion,
  isAssistantAiConfigured,
  shouldMockAssistant,
} from "@/lib/assistant-ai";
import { takeAssistantSlot } from "@/lib/assistant-rate-limit";
import {
  ASSISTANT_MESSAGE_MAX,
  clipAssistantText,
  parseAssistantChatTurns,
} from "@/lib/assistant-shared";

const bodySchema = z.object({
  storeId: z.string().min(1),
  message: z.string().trim().min(1).max(ASSISTANT_MESSAGE_MAX),
  history: z.unknown().optional(),
});

function sessionError(request: Request, error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "MISSING_STORE") {
    return NextResponse.json(
      { error: apiT(request, "errors.missingStoreId") },
      { status: 400 },
    );
  }
  if (message === "FORBIDDEN") {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }
  return NextResponse.json(
    { error: apiT(request, "errors.unauthorized") },
    { status: 401 },
  );
}

function publicAssistantError(request: Request): string {
  return apiT(request, "errors.assistantUnavailable");
}

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }
  const history = parseAssistantChatTurns(parsed.data.history);
  if (!history) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  let access;
  try {
    access = await resolveAssistantAccess(parsed.data.storeId);
  } catch (error) {
    return sessionError(request, error);
  }

  if (!shouldMockAssistant() && !isAssistantAiConfigured()) {
    return NextResponse.json(
      { error: apiT(request, "errors.assistantUnavailable") },
      { status: 503 },
    );
  }

  const retryAfterMs = takeAssistantSlot(access.userId);
  if (retryAfterMs != null) {
    return NextResponse.json(
      { error: apiT(request, "errors.assistantRateLimited") },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) },
      },
    );
  }

  try {
    const reply = await answerAssistantQuestion({
      access,
      locale: getLocaleFromRequest(request),
      message: clipAssistantText(parsed.data.message, ASSISTANT_MESSAGE_MAX),
      history,
    });
    return NextResponse.json({ reply });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ASSISTANT_FAILED";
    console.error("[assistant]", message.slice(0, 300));
    return NextResponse.json(
      { error: publicAssistantError(request) },
      { status: 502 },
    );
  }
}
