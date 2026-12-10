import { env } from "../config/env.js";
import type { LLMMessage, ToolDefinition } from "../services/aiProvider.js";
import { OpenAILLMProvider } from "../services/openaiLlmProvider.js";

/**
 * Diagnostics for the configured LLM provider.
 * Run: npx tsx src/scripts/checkLlm.ts
 * Never prints the API key.
 */

const tools: ToolDefinition[] = [
  {
    name: "solve_numerical",
    description: "Solve a numerical / math problem step by step.",
    parameters: {
      type: "object",
      properties: {
        problem: { type: "string", description: "The problem to solve" },
      },
      required: ["problem"],
    },
  },
];

async function listModels(): Promise<void> {
  const res = await fetch(`${env.llm.baseUrl}/models`, {
    headers: { Authorization: `Bearer ${env.llm.apiKey}` },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.log(`[models] HTTP ${res.status}: ${body.slice(0, 300)}`);
    return;
  }
  const data = (await res.json()) as { data?: Array<{ id: string }> };
  const ids = (data.data ?? []).map((model) => model.id);
  console.log(`[models] ${ids.length} available`);
  const gemini = ids.filter((id) => id.toLowerCase().includes("gemini"));
  console.log(`[models] gemini models: ${gemini.slice(0, 12).join(", ")}`);
  console.log(`[models] configured model "${env.llm.model}" present: ${ids.includes(env.llm.model)}`);
}

async function main(): Promise<void> {
  console.log(`[config] mode=${env.llm.mode}`);
  console.log(`[config] baseUrl=${env.llm.baseUrl}`);
  console.log(`[config] model=${env.llm.model}`);
  console.log(`[config] apiKey present: ${Boolean(env.llm.apiKey)}`);

  await listModels();

  const provider = new OpenAILLMProvider();

  const chatMessages: LLMMessage[] = [
    { role: "system", content: "You are a terse assistant. Reply with one short sentence." },
    { role: "user", content: "Say hello and name the model family you belong to." },
  ];

  const started = Date.now();
  try {
    const chat = await provider.chat(chatMessages);
    console.log(`[chat] ok in ${Date.now() - started}ms -> "${chat.content.slice(0, 160)}"`);
  } catch (err) {
    console.log(`[chat] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  }

  const agentStarted = Date.now();
  try {
    const result = await provider.agentCall(
      [
        { role: "system", content: "You are a math agent. Use tools when a calculation is requested." },
        { role: "user", content: "What is 47 * 13? Use the tool." },
      ],
      tools,
    );
    console.log(
      `[agent] ok in ${Date.now() - agentStarted}ms toolCall=${result.toolCall ? `${result.toolCall.name}(${JSON.stringify(result.toolCall.arguments)})` : "none"}`,
    );
    console.log(`[agent] content="${result.content.slice(0, 160)}"`);
  } catch (err) {
    console.log(`[agent] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  }
}

main().catch((err) => {
  console.error("[check] fatal:", err instanceof Error ? err.message : err);
  process.exit(1);
});
