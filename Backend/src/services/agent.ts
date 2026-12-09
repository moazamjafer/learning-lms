import { LLMProvider, LLMMessage, ToolDefinition, ToolCall, AgentStep } from "./aiProvider.js";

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
  tools,
  executeTool,
  context,
  maxIterations = 5,
}: {
  provider: LLMProvider;
  systemPrompt: string;
  userMessage: string;
  tools: ToolDefinition[];
  executeTool: ToolExecutor;
  context?: AgentContext;
  maxIterations?: number;
}): Promise<{ steps: AgentStep[]; finalContent: string }> {
  const messages: LLMMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userMessage },
  ];

  const steps: AgentStep[] = [];

  for (let i = 0; i < maxIterations; i++) {
    const response = await provider.agentCall(messages, tools);

    // Record the LLM's reasoning
    if (response.reasoning) {
      steps.push({ type: "reasoning", content: response.reasoning });
    }

    // No tool call → the LLM has a final answer
    if (!response.toolCall) {
      steps.push({ type: "reasoning", content: response.content || "I'm not sure how to help with that." });
      messages.push({ role: "assistant", content: response.content || "" });
      return { steps, finalContent: response.content || "I couldn't complete that task." };
    }

    // Record the tool call
    steps.push({ type: "tool_call", toolCall: response.toolCall });
    messages.push({
      role: "assistant",
      content: response.content || "",
      toolCallId: response.toolCall.id,
    } as unknown as LLMMessage);

    // Execute the tool
    let result = "";
    try {
      result = await executeTool(response.toolCall, context ?? {});
    } catch (err) {
      result = `Tool error: ${err instanceof Error ? err.message : String(err)}`;
    }

    // Record the tool result and feed it back to the LLM
    steps.push({ type: "tool_result", toolCall: response.toolCall, result });
    messages.push({
      role: "tool",
      content: result,
      toolCallId: response.toolCall.id,
    } as unknown as LLMMessage);
  }

  return {
    steps,
    finalContent: "I've reached the maximum number of reasoning steps. Here's what I found so far.",
  };
}