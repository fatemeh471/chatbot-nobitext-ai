import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createNobitexServer } from "@/lib/nobitex/mcp-server";

async function main() {
  const server = createNobitexServer();
  await server.connect(new StdioServerTransport());
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
