"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { LoadingSpinnerPage } from "@/components/loading-spinner";
import {
  MobilePageHeader,
  listPageShellClassName,
} from "@/components/mobile-page-header";
import { useT } from "@/components/i18n-provider";
import { useAppStoreId } from "@/hooks/use-app-store-id";
import {
  appButtonNeutral,
  appButtonPrimary,
  appFormInput,
} from "@/lib/app-ui";
import {
  ASSISTANT_COMPOSER_MIN_PX,
  ASSISTANT_HISTORY_MAX,
  ASSISTANT_MESSAGE_MAX,
  assistantComposerHeight,
  type AssistantChatTurn,
} from "@/lib/assistant-shared";

export default function AssistantPage() {
  const { t } = useT();
  const { storeId, ready } = useAppStoreId();
  const [turns, setTurns] = useState<AssistantChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
  }, [turns, busy, error]);

  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;
    composer.style.height = `${ASSISTANT_COMPOSER_MIN_PX}px`;
    composer.style.height = `${assistantComposerHeight(composer.scrollHeight)}px`;
  }, [draft]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || !storeId || busy) return;
    setBusy(true);
    setError(null);
    setDraft("");
    const history = turns.slice(-ASSISTANT_HISTORY_MAX);
    setTurns((prev) => [...prev, { role: "user", text: message }]);
    try {
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ storeId, message, history }),
      });
      const data = (await response.json().catch(() => null)) as {
        reply?: string;
        error?: string;
      } | null;
      if (!response.ok || !data?.reply) {
        setError(data?.error || t("assistant.unavailable"));
        return;
      }
      setTurns((prev) => [...prev, { role: "assistant", text: data.reply! }]);
    } catch {
      setError(t("assistant.unavailable"));
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }

  if (!ready) return <LoadingSpinnerPage />;

  return (
    <div className={`${listPageShellClassName} overflow-hidden`}>
      <div className="shrink-0">
        <MobilePageHeader title={t("assistant.title")} />
        <p className="mb-3 text-sm text-muted">{t("assistant.hint")}</p>
      </div>

      <div
        ref={listRef}
        data-testid="assistant-messages"
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-y-contain pb-3"
      >
        {turns.length === 0 ? (
          <div className="rounded-2xl border border-card-border p-3">
            <p className="text-sm text-muted">{t("assistant.empty")}</p>
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                className={appButtonNeutral}
                onClick={() => void send(t("assistant.suggestExpiry"))}
              >
                {t("assistant.suggestExpiry")}
              </button>
              <button
                type="button"
                className={appButtonNeutral}
                onClick={() => void send(t("assistant.suggestHow"))}
              >
                {t("assistant.suggestHow")}
              </button>
            </div>
          </div>
        ) : null}

        {turns.map((turn, index) => (
          <div
            key={`${turn.role}-${index}`}
            className={
              turn.role === "user"
                ? "ml-8 whitespace-pre-wrap rounded-2xl border border-primary/40 px-3 py-2 text-sm text-foreground"
                : "mr-8 whitespace-pre-wrap rounded-2xl border border-card-border px-3 py-2 text-sm text-foreground"
            }
          >
            {turn.text}
          </div>
        ))}
        {busy ? (
          <p className="text-sm text-muted">{t("assistant.thinking")}</p>
        ) : null}
        {error ? (
          <p className="rounded-2xl border border-danger-border bg-danger/10 p-3 text-sm text-error">
            {error}
          </p>
        ) : null}
      </div>

      <form
        onSubmit={onSubmit}
        data-testid="assistant-composer"
        className="flex shrink-0 flex-col gap-2 border-t border-card-border bg-background pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))]"
      >
        <textarea
          ref={composerRef}
          className={`${appFormInput} resize-none overflow-y-auto`}
          style={{ height: ASSISTANT_COMPOSER_MIN_PX }}
          value={draft}
          maxLength={ASSISTANT_MESSAGE_MAX}
          placeholder={t("assistant.placeholder")}
          onChange={(event) => setDraft(event.target.value)}
          disabled={busy || !storeId}
        />
        <button
          type="submit"
          className={appButtonPrimary}
          disabled={busy || !storeId || !draft.trim()}
        >
          {t("assistant.send")}
        </button>
      </form>
    </div>
  );
}
