import { ToolCall } from "./aiProvider.js";

export type ToolContext = {
  courseId?: string;
  courseTitle?: string;
  modules?: unknown[];
  userId?: string;
  [key: string]: unknown;
};

/**
 * Tool implementations available to the Lern Agent.
 * Each tool receives its parsed arguments plus the shared context.
 * These are intentionally simple/mock so the feature works without an LLM key;
 * connecting a real LLM API makes them genuinely intelligent.
 */

async function solveNumerical(args: { problem?: string; context?: string }): Promise<string> {
  const problem = args.problem || "No problem provided.";
  return `Numerical Solution (step-by-step):
Problem: ${problem}

Step 1: Identify the given values.
Step 2: Identify the formula needed.
Step 3: Substitute values and calculate.
Step 4: State the final answer with units.

Note: Mock solver. Set LLM_API_KEY for real step-by-step solving.`;
}

async function explainWithAnalogy(args: { concept?: string; audienceLevel?: string }): Promise<string> {
  const concept = args.concept || "No concept provided.";
  const level = args.audienceLevel || "student";
  return `Analogy Explanation for "${concept}" (level: ${level}):

Think of ${concept} like a familiar everyday process. Just as that process works by [simple mechanism], ${concept} works by [parallel mechanism].

Key takeaway: [one-sentence summary].

Note: Mock analogy. Set LLM_API_KEY for rich, course-specific analogies.`;
}

async function generatePracticeProblem(args: { topic?: string; difficulty?: string }): Promise<string> {
  const topic = args.topic || "general";
  const difficulty = args.difficulty || "medium";
  return `Practice Problem (${difficulty}) on ${topic}:

Problem: [A numerical problem related to ${topic}]

Given: ...
Find: ...

Solution:
Step 1: ...
Step 2: ...
Answer: ...

Note: Mock generator. Set LLM_API_KEY for real practice problems.`;
}

const TOOL_REGISTRY: Record<string, (args: Record<string, unknown>) => Promise<string>> = {
  solve_numerical: solveNumerical,
  explain_with_analogy: explainWithAnalogy,
  generate_practice_problem: generatePracticeProblem,
};

export async function executeTool(
  toolCall: ToolCall,
  context: ToolContext,
): Promise<string> {
  const handler = TOOL_REGISTRY[toolCall.name];
  if (!handler) {
    return `Unknown tool: ${toolCall.name}`;
  }
  return handler(toolCall.arguments as Record<string, unknown>);
}