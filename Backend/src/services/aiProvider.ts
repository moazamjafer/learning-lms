/**
 * Shared types + abstract base for LLM providers.
 * Keeps the LMS agnostic of which AI backend powers "Lern".
 */

export type LLMMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  /** Set on "tool" messages so the provider can link the result to its call. */
  toolCallId?: string;
  /** Set on "assistant" messages that requested one or more tools. */
  toolCalls?: ToolCall[];
};

export type ToolDefinition = {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema
};

export type ToolCall = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  /**
   * Opaque provider-specific payload that MUST be echoed back verbatim when the
   * assistant tool call is replayed in history. Gemini 3.x requires
   * `google.thought_signature` here; without it, the second step of a ReAct
   * loop fails with INVALID_ARGUMENT.
   */
  extraContent?: Record<string, unknown>;
};

export type AgentStep =
  | { type: "reasoning"; content: string }
  | { type: "tool_call"; toolCall: ToolCall }
  | { type: "tool_result"; toolCall: ToolCall; result: string };

export interface LLMProvider {
  /** Simple chat: direct text response (no tools). */
  chat(messages: LLMMessage[]): Promise<{ content: string }>;

  /** Agent-capable call: may return a tool call instead of final text. */
  agentCall(
    messages: LLMMessage[],
    tools: ToolDefinition[],
  ): Promise<{
    content: string;
    reasoning: string;
    toolCall: ToolCall | null;
  }>;
}
