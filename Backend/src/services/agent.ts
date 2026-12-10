import type { AgentStep, LLMMessage, LLMProvider, ToolCall, ToolDefinition } from "./aiProvider.js";

/**
 * ReAct (Reason + Act) agent loop.
 *
 * Loop:
 *   1. LLM reasons about the user request and picks a tool (or answers directly).
 *   2. If a tool is chosen, execute it and feed the result back to the LLM.
 *   3. Repeat until the LLM gives a final answer (no tool call) or max iterations reached.
 */

export type ToolExecutor = (toolCall: ToolCall, context: Record<string, unknown>) => Promise<string>;

export interface AgentContext {
  courseId?: string;
  courseTitle?: string;
  userId?: string;
  modules?: unknown[];
  [key: string]: unknown;
}

export async function runAgent({
  provider,
  systemPrompt,
  userMessage,
  history = [],
  tools,
  executeTool,
  context,
  maxIterations = 5,
}: {
  provider: LLMProvider;
  systemPrompt: string;
  userMessage: string;
  /** Prior conversation turns, oldest first. */
  history?: LLMMessage[];
  tools: ToolDefinition[];
  executeTool: ToolExecutor;
  context?: AgentContext;
  maxIterations?: number;
}): Promise<{ steps: AgentStep[]; finalContent: string }> {
  const messages: LLMMessage[] = [
    { role: "system", content: systemPrompt },
    ...history,
    { role: "user", content: userMessage },
  ];

  const steps: AgentStep[] = [];

  for (let i = 0; i < maxIterations; i++) {
    const response = await provider.agentCall(messages, tools);

    if (!response.toolCall) {
      if (response.reasoning && response.reasoning !== response.content) {
        steps.push({ type: "reasoning", content: response.reasoning });
      }
      return { steps, finalContent: response.content || "I couldn't complete that task." };
    }

    if (response.reasoning) {
      steps.push({ type: "reasoning", content: response.reasoning });
    }
    steps.push({ type: "tool_call", toolCall: response.toolCall });

    messages.push({
      role: "assistant",
      content: response.content || "",
      toolCalls: [response.toolCall],
    });

    let result = "";
    try {
      result = await executeTool(response.toolCall, context ?? {});
    } catch (err) {
      result = `Tool error: ${err instanceof Error ? err.message : String(err)}`;
    }

    steps.push({ type: "tool_result", toolCall: response.toolCall, result });
    messages.push({
      role: "tool",
      content: result,
      toolCallId: response.toolCall.id,
    });
  }

  return {
    steps,
    finalContent: "I've reached the maximum number of reasoning steps. Here's what I found so far.",
  };
}
