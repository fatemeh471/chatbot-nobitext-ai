import { SYSTEM_PROMPT } from "@/components/constants";
import { connectNobitex } from "@/lib/nobitex/connect";
import { takeMemory } from "@/lib/nobitex/memory";
import { retrieveContext } from "@/lib/nobitex/rag";
import { runToolAgentLoop, streamText } from "@/lib/mcp";
import { DEFAULT_MODEL } from "@/lib/openrouter";
import { ChatMessage } from "../api.type";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const mcp = await connectNobitex();

  try {
    const body = await request.json();
    const model = (typeof body.model === "string" && body.model) || DEFAULT_MODEL;
    const incoming: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];

    const history = incoming
      .filter(
        (message) =>
          (message.role === "user" || message.role === "assistant") &&
          typeof message.content === "string",
      )
      .slice(-16)
      .map((message) => ({
        role: message.role,
        content: message.content,
      }));

    const question = [...history].reverse().find((message) => message.role === "user")?.content ?? "";
    const memoryNote = question ? await takeMemory(question) : "";
    const retrieved = question ? await retrieveContext(question) : "";
    const system = [
      SYSTEM_PROMPT.trim(),
      memoryNote ? `نتیجه حافظه در این درخواست:\n${memoryNote}` : "",
      retrieved ? `بافت بازیابی‌شده RAG:\n${retrieved}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const messages: ChatMessage[] = [
      { role: "system", content: system },
      ...history,
    ];

    const result = await runToolAgentLoop({
      model,
      messages,
      mcp,
      toolChoiceFirst: "auto",
    });

    if (result.error || !result.content) {
      return Response.json({ error: "خطا در خواندن نوبیتکس" }, { status: 500 });
    }

    return new Response(streamText(result.content), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    console.error("[chat]", error);
    return Response.json({ error: "خطا در خواندن نوبیتکس" }, { status: 500 });
  } finally {
    await mcp.close();
  }
}
