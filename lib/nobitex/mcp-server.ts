import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { clearMemory, recall, remember } from "@/lib/nobitex/memory";
import { readMarket } from "@/lib/nobitex/ground";
import { retrieveContext } from "@/lib/nobitex/rag";

function text(value: string) {
  return { content: [{ type: "text" as const, text: value }] };
}


export function createNobitexServer() {
  const server = new McpServer({
    name: "nobitex",
    version: "1.0.0",
  });

  server.registerTool(
    "search_knowledge",
    {
      description:
        "بازیابی معنایی از ایندکس RAG نوبیتکس: دانش، حافظه و آخرین آمار بازاری که ایندکس شده. برای قیمت لحظه‌ای اگر در نتیجه نبود از market_data استفاده کن.",
      inputSchema: {
        query: z.string().describe("سؤال کاربر"),
      },
    },
    async ({ query }) => text(await retrieveContext(query)),
  );

  server.registerTool(
    "market_data",
    {
      description:
        "کندل و تایم‌فریم را از API نوبیتکس می‌خواند. اگر قیمت یا جمع‌بندی در بافت RAG نیست، متن همان سؤال کاربر را بفرست.",
      inputSchema: {
        question: z.string().describe("متن همان سؤال کاربر"),
      },
    },
    async ({ question }) => {
      try {
        return text(await readMarket(question));
      } catch (error) {
        const message = error instanceof Error ? error.message : "خطای نامشخص";
        return {
          isError: true,
          ...text(`خواندن API نوبیتکس ناموفق بود: ${message}. هیچ قیمت یا وضعیتی نساز.`),
        };
      }
    },
  );

  server.registerTool(
    "remember",
    {
      description: "یک نکته از کاربر را در حافظه نوبیتکس ذخیره می‌کند.",
      inputSchema: {
        fact: z.string().describe("خود نکته، یا جملهٔ «به خاطر بسپار که ...»"),
      },
    },
    async ({ fact }) => text(await remember(fact)),
  );

  server.registerTool(
    "recall",
    {
      description: "نکته‌های ذخیره‌شدهٔ مرتبط با سؤال را از حافظه برمی‌گرداند.",
      inputSchema: {
        query: z.string().describe("سؤال کاربر"),
      },
    },
    async ({ query }) => {
      const facts = await recall(query);
      if (!facts.length) return text("مورد مرتبطی در حافظه نیست.");
      return text(facts.map((fact) => `- ${fact.text}`).join("\n"));
    },
  );

  server.registerTool(
    "forget",
    {
      description: "همهٔ نکته‌های حافظه را پاک می‌کند.",
      inputSchema: {},
    },
    async () => text(await clearMemory()),
  );

  return server;
}
