"use client";

import { useEffect, useRef, useState } from "react";
import { useModels } from "@/hooks/useModels";
import { useChat } from "@/hooks/useChat";
import { STARTERS } from "./constants";

export function Assistant() {
  const { data: models = [], isLoading, isError } = useModels();
  const [model, setModel] = useState("");
  const [draft, setDraft] = useState("");

  const { messages, streaming, ready, send, reset } = useChat(model);

  const threadRef = useRef<HTMLDivElement>(null);

  const online = !isLoading && !isError && models.length > 0;

  const statusText = isLoading
    ? "در حال بررسی اتصال..."
    : online
      ? "اتصال برقرار است"
      : "خطا در اتصال";

  const statusColor = isLoading
    ? "bg-amber-400"
    : online
      ? "bg-emerald-500"
      : "bg-red-500";

  useEffect(() => {
    if (models.length && !models.some((item) => item.name === model)) {
      setModel(models[0].name);
    }
  }, [models, model]);

  useEffect(() => {
    threadRef.current?.scrollTo({
      top: threadRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  function handleSend(text: string) {
    if (!text.trim() || !online || streaming) return;

    void send(text);
    setDraft("");
  }

  return (
    <main
      dir="rtl"
      className="flex h-dvh min-h-0 flex-col overflow-hidden bg-stone-100 text-stone-900 dark:bg-stone-950 dark:text-stone-100"
    >
      <header className="z-10 shrink-0 border-b border-stone-200 bg-stone-100 px-3 py-3 dark:border-stone-800 dark:bg-stone-950 sm:px-5 sm:py-4">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-stone-500 sm:text-sm">
              دستیار نوبیتکس
            </p>
            <p className="text-[11px] text-stone-400">
              پاسخ فقط از دانش و دادهٔ زندهٔ نوبیتکس
            </p>
          </div>

          <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
            {/* Connection Status */}
            <span className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300 sm:text-sm">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${statusColor}`}
              />
              {statusText}
            </span>

            <button
              type="button"
              onClick={reset}
              disabled={!messages.length || streaming}
              className="rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-600 disabled:opacity-40 dark:border-stone-700 dark:text-stone-300"
            >
              گفتگوی جدید
            </button>

            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              disabled={!online || streaming}
              className="w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-stone-500 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-900 sm:w-auto sm:min-w-[190px]"
            >
              {models.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.label.replace(/\s*\(free\)\s*/gi, "").trim()}
                  {item.free ? " · رایگان" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* Chat */}
      <section
        ref={threadRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5 sm:py-6"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          {ready && !messages.length && online && (
            <div className="flex flex-col gap-2 pt-6 sm:pt-10">
              {STARTERS.map((text) => (
                <button
                  key={text}
                  onClick={() => handleSend(text)}
                  disabled={streaming}
                  className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-start text-sm transition hover:border-stone-400 disabled:opacity-50 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-600"
                >
                  {text}
                </button>
              ))}
            </div>
          )}

          {messages.map((message, index) => (
            <article
              key={index}
              className={`max-w-[90%] break-words whitespace-pre-wrap rounded-2xl px-3 py-3 text-sm leading-7 sm:max-w-[85%] sm:px-4 ${
                message.role === "user"
                  ? "self-end bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
                  : "self-start border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
              }`}
            >
              <p className="mb-1 text-[11px] font-medium opacity-60">
                {message.role === "user" ? "شما" : "دستیار"}
              </p>

              {message.content || (streaming && "در انتظار پاسخ ...")}
            </article>
          ))}
        </div>
      </section>

      {/* Input */}
      <footer className="z-10 shrink-0 border-t border-stone-200 bg-stone-100 px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] dark:border-stone-800 dark:bg-stone-950 sm:px-5 sm:py-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(draft);
          }}
          className="mx-auto w-full max-w-3xl"
        >
          <div className="flex items-end gap-2 sm:gap-3">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(draft);
                }
              }}
              disabled={!online || streaming}
              placeholder="مثلاً: بیت‌کوین در تایم‌فریم یک‌ساعته چه وضعیتی دارد؟"
              rows={2}
              className="min-h-12 min-w-0 flex-1 resize-none rounded-xl border border-stone-300 bg-white px-3 py-3 text-sm leading-6 outline-none transition focus:border-stone-500 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-900 sm:px-4"
            />
          </div>
        </form>
      </footer>
    </main>
  );
}
