import { LLMProvider, LLMMessage, ToolDefinition, ToolCall } from "./aiProvider.js";

/**
 * Mock LLM provider for development/demo.
 * Works without any API key. Uses simple keyword matching to simulate
 * tool selection so the Agent mode is fully testable out of the box.
 *
 * The provider tracks whether it has already invoked a tool in the current
 * conversation. Once a tool result comes back (role === "tool"), it yields
 * a final answer instead of re-triggering the same tool, preventing loops.
 */
export class MockLLMProvider implements LLMProvider {
  private toolAlreadyCalled = false;

  async chat(messages: LLMMessage[]): Promise<{ content: string }> {
    const userText = messages
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join(" ")
      .toLowerCase();
    const last = messages[messages.length - 1]?.content || "";

    if (userText.includes("hello") || userText.includes("hi")) {
      return {
        content:
          "Hello! I'm Lern, your course assistant. Ask me anything about the course, or switch to Agent mode to solve numericals and get analogy-based explanations.",
      };
    }
    if (userText.includes("analogy")) {
      return {
        content:
          "I can explain concepts with analogies! Switch to Agent mode and tell me which concept you'd like me to explain.",
      };
    }
    if (userText.includes("numerical") || userText.includes("solve") || userText.includes("calculate")) {
      return {
        content:
          "I can solve numerical problems step by step! Switch to Agent mode and share the problem you'd like me to work through.",
      };
    }

    return {
      content: `You said: "${last}". I'm running in mock mode (no LLM API key configured). Ask me about the course, or switch to Agent mode for numerical tasks!`,
    };
  }

  async agentCall(
    messages: LLMMessage[],
    _tools: ToolDefinition[],
  ): Promise<{ content: string; reasoning: string; toolCall: ToolCall | null }> {
    const hasToolResult = messages.some((m) => m.role === "tool");

    // If a tool result was already fed back, provide a final answer (no loop).
    if (hasToolResult && this.toolAlreadyCalled) {
      this.toolAlreadyCalled = false;
      const lastToolResult = messages
        .filter((m) => m.role === "tool")
        .map((m) => m.content)
        .join(" ");
      return {
        content: `Based on the step-by-step computation above, here is the answer: ${lastToolResult.slice(0, 300)}`,
        reasoning: "Tool result was returned. Providing final answer to the user.",
        toolCall: null,
      };
    }

    const lastUserMsg = messages
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join(" ")
      .toLowerCase();

    if (
      lastUserMsg.includes("numerical") ||
      lastUserMsg.includes("solve") ||
      lastUserMsg.includes("calculate")
    ) {
      const problem = messages[messages.length - 1]?.content || "";
      this.toolAlreadyCalled = true;
      return {
        content: "",
        reasoning: "The user is asking me to solve a numerical problem. I'll use the solve_numerical tool to work through it step by step.",
        toolCall: {
          id: "call_mock_1",
          name: "solve_numerical",
          arguments: { problem, context: "course content" },
        },
      };
    }

    if (lastUserMsg.includes("analogy")) {
      const concept = messages[messages.length - 1]?.content || "";
      this.toolAlreadyCalled = true;
      return {
        content: "",
        reasoning: "The user wants an analogy-based explanation. I'll use the explain_with_analogy tool.",
        toolCall: {
          id: "call_mock_2",
          name: "explain_with_analogy",
          arguments: { concept, audienceLevel: "student" },
        },
      };
    }

    if (
      lastUserMsg.includes("practice") ||
      lastUserMsg.includes("quiz") ||
      lastUserMsg.includes("problem")
    ) {
      const topic = messages[messages.length - 1]?.content || "";
      this.toolAlreadyCalled = true;
      return {
        content: "",
        reasoning: "The user wants a practice problem. I'll use the generate_practice_problem tool.",
        toolCall: {
          id: "call_mock_3",
          name: "generate_practice_problem",
          arguments: { topic, difficulty: "medium" },
        },
      };
    }

    return {
      content: "I'm not sure which tool to use for that request. Try asking me to solve a numerical problem, explain a concept with an analogy, or generate a practice problem.",
      reasoning: "No matching tool detected for the user's request.",
      toolCall: null,
    };
  }
}