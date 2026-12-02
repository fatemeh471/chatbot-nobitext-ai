export const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY ?? "";

export const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

export const DEFAULT_MODEL = process.env.OPENROUTER_MODEL ?? "openrouter/free";

export const EMBEDDING_MODEL =
  process.env.OPENROUTER_EMBEDDING_MODEL ?? "openai/text-embedding-3-small";

export function openRouterHeaders() {
  return {
    Authorization: `Bearer ${OPENROUTER_API_KEY}`,
    "Content-Type": "application/json",
    "HTTP-Referer": process.env.OPENROUTER_SITE_URL ?? "http://localhost:3000",
    "X-Title": "Nobitex Assistant",
  };
}
