import { env } from "../config/env.js";
import type { LLMMessage, LLMProvider, ToolCall, ToolDefinition } from "./aiProvider.js";

interface WireToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
  extra_content?: Record<string, unknown>;
}

interface WireMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: WireToolCall[];
  tool_call_id?: string;
}

const REQUEST_TIMEOUT_MS = 60_000;

/**
 * Real LLM provider backed by any OpenAI-compatible chat-completions API.
 * Configure via env: LLM_BASE_URL, LLM_API_KEY, LLM_MODEL.
 */
export class OpenAILLMProvider implements LLMProvider {
  private baseUrl = env.llm.baseUrl;
  private apiKey = env.llm.apiKey;
  private model = env.llm.model;

  private headers(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
    };
  }

  private toWireMessages(messages: LLMMessage[]): WireMessage[] {
    return messages.map((message) => {
      if (message.role === "assistant" && message.toolCalls?.length) {
        return {
          role: "assistant" as const,
          content: message.content || null,
          tool_calls: message.toolCalls.map((call) => ({
            id: call.id,
            type: "function" as const,
            function: {
              name: call.name,
              arguments: JSON.stringify(call.arguments ?? {}),
            },
            // Echo provider-specific data (e.g. Gemini thought_signature) verbatim.
            ...(call.extraContent ? { extra_content: call.extraContent } : {}),
          })),
        };
      }
      if (message.role === "tool") {
        return {
          role: "tool" as const,
          content: message.content,
          tool_call_id: message.toolCallId ?? "",
        };
      }
      return { role: message.role, content: message.content };
    });
  }

  private async postOnce(body: unknown): Promise<Record<string, unknown>> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (res.ok) {
      return (await res.json()) as Record<string, unknown>;
    }

    const text = await res.text().catch(() => "");
    const error = new Error(`LLM API error (${res.status}): ${text.slice(0, 500)}`);
    (error as Error & { retryable?: boolean }).retryable =
      res.status === 429 || res.status === 500 || res.status === 502 || res.status === 503;

    throw error;
  }

  /**
   * POSTs with a short bounded retry. Providers return 429/503 for transient
   * capacity ("high demand"), which should not be shown to a learner as a
   * hard failure when one more attempt usually succeeds.
   */
  private async post(body: unknown): Promise<Record<string, unknown>> {
    if (!this.apiKey) {
      throw new Error("LLM_API_KEY is not configured");
    }

    const attempts = 3;
    let lastError: unknown;

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        return await this.postOnce(body);
      } catch (err) {
        lastError = err;
        const retryable = Boolean((err as { retryable?: boolean }).retryable);
        if (!retryable || attempt === attempts) break;
        // 400ms, then 900ms — brief enough to stay inside the request budget.
        await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
      }
    }

    throw lastError;
  }

  async chat(messages: LLMMessage[]): Promise<{ content: string }> {
    const data = await this.post({
      model: this.model,
      messages: this.toWireMessages(messages),
      temperature: 0.7,
      max_tokens: env.llm.maxOutputTokens,
    });

    const choices = data.choices as Array<{ message?: { content?: string } }> | undefined;
    return { content: choices?.[0]?.message?.content ?? "" };
  }

  async agentCall(
    messages: LLMMessage[],
    tools: ToolDefinition[],
  ): Promise<{ content: string; reasoning: string; toolCall: ToolCall | null }> {
    const data = await this.post({
      model: this.model,
      messages: this.toWireMessages(messages),
      tools: tools.map((tool) => ({
        type: "function",
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        },
      })),
      tool_choice: "auto",
      temperature: 0.3,
      max_tokens: env.llm.maxOutputTokens,
    });

    const choices = data.choices as
      | Array<{
          message?: {
            content?: string | null;
            tool_calls?: Array<{
              id: string;
              function: { name: string; arguments: string | Record<string, unknown> };
              extra_content?: Record<string, unknown>;
            }>;
          };
        }>
      | undefined;
    const choice = choices?.[0]?.message;
    if (!choice) {
      throw new Error("LLM API returned an empty response");
    }

    const firstCall = choice.tool_calls?.[0];
    if (firstCall) {
      let parsedArguments: Record<string, unknown> = {};
      if (typeof firstCall.function.arguments === "string") {
        try {
          parsedArguments = JSON.parse(firstCall.function.arguments) as Record<string, unknown>;
        } catch {
          parsedArguments = {};
        }
      } else if (firstCall.function.arguments) {
        parsedArguments = firstCall.function.arguments;
      }

      return {
        content: choice.content ?? "",
        reasoning: choice.content ?? "I'll use a tool to handle this request.",
        toolCall: {
          id: firstCall.id,
          name: firstCall.function.name,
          arguments: parsedArguments,
          ...(firstCall.extra_content ? { extraContent: firstCall.extra_content } : {}),
        },
      };
    }

    return {
      content: choice.content ?? "",
      reasoning: choice.content ?? "",
      toolCall: null,
    };
  }
}
