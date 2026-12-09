import mongoose from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { ChatSession } from "../models/chatSession.model.js";
import { ChatMessage } from "../models/chatMessage.model.js";
import { Course } from "../models/course.model.js";
import { MockLLMProvider } from "./mockLlmProvider.js";
import { OpenAILLMProvider } from "./openaiLlmProvider.js";
import { LLMProvider, ToolDefinition } from "./aiProvider.js";
import { runAgent } from "./agent.js";
import { executeTool } from "./toolExecutor.js";

export type ChatMode = "chat" | "agent";

const AVAILABLE_TOOLS: ToolDefinition[] = [
  {
    name: "solve_numerical",
    description: "Solve a numerical / math problem step by step using course context.",
    parameters: {
      type: "object",
      properties: {
        problem: { type: "string", description: "The numerical problem to solve" },
        context: { type: "string", description: "Relevant course context" },
      },
      required: ["problem"],
    },
  },
  {
    name: "explain_with_analogy",
    description: "Explain a concept using an analogy suited to the learner's level.",
    parameters: {
      type: "object",
      properties: {
        concept: { type: "string", description: "The concept to explain" },
        audienceLevel: { type: "string", description: "Learner level (e.g. beginner, intermediate)" },
      },
      required: ["concept"],
    },
  },
  {
    name: "generate_practice_problem",
    description: "Generate a practice numerical problem on a topic.",
    parameters: {
      type: "object",
      properties: {
        topic: { type: "string", description: "The topic for the practice problem" },
        difficulty: { type: "string", description: "Difficulty: easy, medium, hard" },
      },
      required: ["topic"],
    },
  },
];

function getProvider(): LLMProvider {
  if (process.env.LLM_MODE === "mock" || !process.env.LLM_API_KEY) {
    return new MockLLMProvider();
  }
  return new OpenAILLMProvider();
}

export class LLMService {
  static async createSession(userId: string, courseId: string, mode: ChatMode = "chat") {
    if (!mongoose.isValidObjectId(courseId)) {
      throw new AppError(400, "Invalid course ID");
    }
    const course = await Course.findById(courseId).select("title");
    if (!course) {
      throw new AppError(404, "Course not found");
    }

    const session = await ChatSession.create({
      courseId,
      userId,
      title: `Lern chat — ${course.title}`,
      mode,
    });
    return session;
  }

  static async listSessionsForCourse(userId: string, courseId: string) {
    if (!mongoose.isValidObjectId(courseId)) {
      throw new AppError(400, "Invalid course ID");
    }
    return ChatSession.find({ courseId, userId }).sort({ updatedAt: -1 });
  }

  static async getMessages(sessionId: string, userId: string) {
    if (!mongoose.isValidObjectId(sessionId)) {
      throw new AppError(400, "Invalid session ID");
    }
    const session = await ChatSession.findById(sessionId);
    if (!session) {
      throw new AppError(404, "Chat session not found");
    }
    if (session.userId.toString() !== userId) {
      throw new AppError(403, "Forbidden: not your session");
    }
    return ChatMessage.find({ sessionId }).sort({ createdAt: 1 });
  }

  static async sendMessage({
    sessionId,
    userId,
    content,
    mode,
  }: {
    sessionId: string;
    userId: string;
    content: string;
    mode: ChatMode;
  }) {
    if (!mongoose.isValidObjectId(sessionId)) {
      throw new AppError(400, "Invalid session ID");
    }

    const session = await ChatSession.findById(sessionId);
    if (!session) {
      throw new AppError(404, "Chat session not found");
    }
    if (session.userId.toString() !== userId) {
      throw new AppError(403, "Forbidden: not your session");
    }

    const course = await Course.findById(session.courseId).select("title description modules");
    if (!course) {
      throw new AppError(404, "Course not found");
    }

    // Save user message
    await ChatMessage.create({
      sessionId,
      userId,
      role: "user",
      content,
      mode,
    });

    let assistantContent: string;
    let steps: unknown[] = [];

    if (mode === "agent") {
      const provider = getProvider();
      const systemPrompt = `You are Lern, an AI learning assistant for the course "${course.title}".
Course description: ${course.description ?? "N/A"}
Available tools: solve_numerical, explain_with_analogy, generate_practice_problem.

RESPONSE FORMAT (important):
- Always format your answers using clean Markdown.
- Use Markdown tables for comparisons, data, or step-by-step breakdowns.
- Use Mermaid diagrams (\`\`\`mermaid) for mindmaps, flowcharts, and concept graphs when helpful.
- Use bullet points and numbered lists for steps.
- Keep responses simple, readable, and learner-friendly.
- Use LaTeX (\$...\$) for math formulas when relevant.

Use a tool when the user asks to solve a numerical problem, explain a concept with an analogy, or generate a practice problem. Otherwise answer directly.`;

      const result = await runAgent({
        provider,
        systemPrompt,
        userMessage: content,
        tools: AVAILABLE_TOOLS,
        executeTool: (tc, ctx) =>
          executeTool(tc, {
            ...ctx,
            courseId: session.courseId.toString(),
            courseTitle: course.title,
            modules: course.modules,
          }),
        context: { courseId: session.courseId.toString(), courseTitle: course.title },
        maxIterations: 5,
      });

      assistantContent = result.finalContent;
      steps = result.steps;
    } else {
      const provider = getProvider();
      const systemPrompt = `You are Lern, a friendly AI tutor for the course "${course.title}".
Course description: ${course.description ?? "N/A"}

RESPONSE FORMAT (important):
- Always format your answers using clean Markdown.
- Use Markdown tables for comparisons, data, or step-by-step breakdowns.
- Use Mermaid diagrams (\`\`\`mermaid) for mindmaps, flowcharts, and concept graphs when helpful.
- Use bullet points and numbered lists for steps.
- Keep responses simple, readable, and learner-friendly.
- Use LaTeX (\$...\$) for math formulas when relevant.
- Use analogies when helpful.

Answer the student's question clearly and helpfully.`;

      const res = await provider.chat([
        { role: "system", content: systemPrompt },
        { role: "user", content },
      ]);
      assistantContent = res.content;
    }

    // Save assistant message
    const assistantMessage = await ChatMessage.create({
      sessionId,
      userId,
      role: "assistant",
      content: assistantContent,
      mode,
      toolSteps: steps.length ? steps : undefined,
    });

    // Refresh session mode + timestamp
    session.mode = mode;
    session.updatedAt = new Date();
    await session.save();

    return {
      session,
      userMessage: { role: "user", content },
      assistantMessage: {
        _id: assistantMessage._id,
        role: assistantMessage.role,
        content: assistantMessage.content,
        steps,
        createdAt: assistantMessage.createdAt,
      },
    };
  }
}