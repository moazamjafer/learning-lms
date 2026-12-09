/**
 * Shared types + abstract base for LLM providers.
 * Keeps the LMS agnostic of which AI backend powers "Lern".
 */

export type LLMMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolCallId?: string;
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