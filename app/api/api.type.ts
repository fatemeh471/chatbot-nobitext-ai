
export type ChatRequest = {
  model?: unknown;
  messages?: unknown;
};

export type ChatRole = "system" | "user" | "assistant" | "tool";
export type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};
export type ChatMessage = {
  role: ChatRole;
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
};

export type StreamChunk = {
  choices?: Array<{
    delta?: { content?: string };
  }>;
  error?: { message?: string } | string;
};