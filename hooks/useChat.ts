"use client";

import { Message } from "@/components/assistant.type";
import { useEffect, useState } from "react";

const STORAGE_KEY = "nobitex-chat";

function isMessage(value: unknown): value is Message {
  if (!value || typeof value !== "object") return false;
  const message = value as Message;
  return (
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string"
  );
}

export function useChat(model: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) setMessages(parsed.filter(isMessage));
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  }, [messages, ready]);

  function reset() {
    if (streaming) return;
    setMessages([]);
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || streaming) return;

    const history: Message[] = [...messages, { role: "user", content }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setStreaming(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages: history }),
      });

      if (!response.ok || !response.body) {
        let message = "در دریافت پاسخ مشکلی پیش آمد.";
        try {
          const data = (await response.json()) as { error?: string };
          if (typeof data.error === "string") message = data.error;
        } catch {
          // پاسخ خطا JSON نبود.
        }
        throw new Error(message);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages([...history, { role: "assistant", content: answer }]);
      }

      answer += decoder.decode();
      setMessages([...history, { role: "assistant", content: answer }]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "در دریافت پاسخ مشکلی پیش آمد.";
      setMessages([...history, { role: "assistant", content: message }]);
    } finally {
      setStreaming(false);
    }
  }

  return { messages, streaming, ready, send, reset };
}
