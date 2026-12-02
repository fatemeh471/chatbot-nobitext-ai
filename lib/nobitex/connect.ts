import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { Mcp, Tool } from "@/lib/mcp.type";
import { createNobitexServer } from "@/lib/nobitex/mcp-server";

export async function connectNobitex(): Promise<Mcp> {
  const server = createNobitexServer();
  const client = new Client({ name: "namad-ai", version: "0.1.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  await server.connect(serverTransport);
  await client.connect(clientTransport);

  const listed = await client.listTools();
  const tools: Tool[] = listed.tools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description ?? "",
      parameters: (tool.inputSchema ?? {
        type: "object",
        properties: {},
      }) as Record<string, unknown>,
    },
  }));

  return {
    tools,
    async callTool(name, args) {
      try {
        const result = await client.callTool({ name, arguments: args });
        const content = Array.isArray(result.content) ? result.content : [];
        const parts = content.flatMap((item) =>
          item.type === "text" ? [item.text] : [],
        );
        const body = parts.join("\n") || "ابزار نوبیتکس پاسخی نداد.";
        return result.isError === true ? `خطا: ${body}` : body;
      } catch (error) {
        const message = error instanceof Error ? error.message : "خطای ابزار";
        return `خواندن از سرور MCP نوبیتکس ناموفق بود: ${message}. قیمت نساز.`;
      }
    },
    async close() {
      await client.close();
      await server.close();
    },
  };
}
