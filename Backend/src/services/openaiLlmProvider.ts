import { LLMProvider, LLMMessage, ToolDefinition, ToolCall } from "./aiProvider.js";

/**
 * Real LLM provider backed by any OpenAI-compatible chat-completions API.
 * Configure via env: LLM_BASE_URL, LLM_API_KEY, LLM_MODEL.
 */
export class OpenAILLMProvider implements LLMProvider {
  private baseUrl: string;
  private apiKey: string;
  private model: string;

  constructor() {
    this.baseUrl = (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/+$/, "");
    this.apiKey = process.env.LLM_API_KEY ?? "";
    this.model = process.env.LLM_MODEL ?? "gpt-4o-mini";
  }

  private headers() {
    return {
      "Content-Type": "application/json",
      ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
    };
  }

  async chat(messages: LLMMessage[]): Promise<{ content: string }> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: this.model,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        temperature: 0.7,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`LLM API error (${res.status}): ${text}`);
    }

    const data = await res.json();
    return {
      content: data.choices?.[0]?.message?.content ?? "",
    };
  }

  async agentCall(
    messages: LLMMessage[],
    tools: ToolDefinition[],
  ): Promise<{ content: string; reasoning: string; toolCall: ToolCall | null }> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: this.model,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        tools: tools.map((t) => ({
          type: "function",
          function: { name: t.name, description: t.description, parameters: t.parameters },
        })),
        tool_choice: "auto",
        temperature: 0.3,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`LLM API error (${res.status}): ${text}`);
    }

    const data = await res.json();
    const choice = data.choices?.[0]?.message;
    const toolCalls = choice.tool_calls;

    if (toolCalls && toolCalls.length > 0) {
      const tc = toolCalls[0];
      const args =
        typeof tc.function.arguments === "string"
          ? JSON.parse(tc.function.arguments)
          : tc.function.arguments;
      return {
        content: choice.content ?? "",
        reasoning: choice.content ?? "I'll use a tool to handle this request.",
        toolCall: {
          id: tc.id,
          name: tc.function.name,
          arguments: args,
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