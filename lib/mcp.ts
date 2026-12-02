import { OPENROUTER_BASE, openRouterHeaders } from "@/lib/openrouter";
import { ChatMessage, type Mcp, Tool, ToolCall } from "./mcp.type";

const MAX_ROUNDS = 5;

export function streamText(text: string) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
}
// ── OpenRouter ────────────────────────────────────

async function chat(
  model: string,
  messages: ChatMessage[],
  tools?: Tool[],
  stream = false,
  signal?: AbortSignal,
  toolChoice: "auto" | "required" = "auto",
) {
  return fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: "POST",
    headers: openRouterHeaders(),
    signal,
    body: JSON.stringify({
      model,
      messages,
      stream,
      ...(tools?.length && {
        tools,
        tool_choice: toolChoice,
      }),
    }),
  });
}

// ── Agent ──────────────────────────────────────────

export async function runToolAgentLoop({
  model,
  messages: initialMessages,
  mcp,
  toolChoiceFirst = "required",
}: {
  model: string;
  messages: ChatMessage[];
  mcp: Mcp;
  toolChoiceFirst?: "auto" | "required";
}): Promise<{ content: string; error?: string }> {
  const messages = [...initialMessages];

  try {
    for (let i = 0; i < MAX_ROUNDS; i++) {
      const response = await chat(
        model,
        messages,
        mcp.tools,
        false,
        undefined,
        i === 0 ? toolChoiceFirst : "auto",
      );

      if (!response.ok) {
        return { content: "", error: "AI request failed" };
      }

      const message = (await response.json()).choices?.[0]?.message;

      if (!message) {
        return { content: "", error: "Empty response" };
      }

      const calls: ToolCall[] = message.tool_calls ?? [];

      if (!calls.length) {
        return { content: message.content ?? "" };
      }

      messages.push({
        role: "assistant",
        content: message.content ?? null,
        tool_calls: calls,
      });

      for (const call of calls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}");
        } catch {
          args = {};
        }

        const result = await mcp.callTool(call.function.name, args);

        messages.push({
          role: "tool",
          tool_call_id: call.id,
          name: call.function.name,
          content: result,
        });
      }
    }

    return { content: "Tool call limit reached." };
  } catch {
    return {
      content: "",
      error: "Request failed",
    };
  }
}

// ── Text Streaming ─────────────────────────────────

export async function streamOpenRouterText({
  model,
  messages,
}: {
  model: string;
  messages: ChatMessage[];
}): Promise<Response> {
  const response = await chat(model, messages, undefined, true);

  if (!response.ok || !response.body) {
    return Response.json({ error: "AI request failed" }, { status: 500 });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) break;

          const text = decoder.decode(value, { stream: true });
          const lines = text.split("\n");

          for (const line of lines) {
            if (!line.startsWith("data:")) continue;

            const data = line.slice(5).trim();

            if (!data || data === "[DONE]") continue;

            try {
              const chunk = JSON.parse(data);
              const content = chunk.choices?.[0]?.delta?.content;

              if (content) {
                controller.enqueue(new TextEncoder().encode(content));
              }
            } catch {}
          }
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}
