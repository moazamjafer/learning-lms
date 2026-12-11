import type { NextFunction, Request, Response } from "express";
import { LLMService, type ChatMode } from "../services/llmService.js";

const MAX_MESSAGE_LENGTH = 8000;

function parseMode(value: unknown): ChatMode | null {
  if (value === undefined) return "chat";
  return value === "chat" || value === "agent" ? value : null;
}

export class ChatController {
  static async createSession(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { courseId, mode } = req.body as {
        courseId?: string | null;
        mode?: unknown;
      };
      // Omitted/null courseId = general chat (no enrollment required).
      if (courseId !== undefined && courseId !== null && typeof courseId !== "string") {
        res.status(400).json({ error: "courseId must be a string or null" });
        return;
      }
      const parsedMode = parseMode(mode);
      if (!parsedMode) {
        res.status(400).json({ error: "mode must be 'chat' or 'agent'" });
        return;
      }

      const session = await LLMService.createSession(req.user!, courseId ?? null, parsedMode);
      res.status(201).json({ session });
    } catch (err) {
      next(err);
    }
  }

  static async listSessions(
    req: Request<{ courseId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const sessions = await LLMService.listSessionsForCourse(
        req.user!.id,
        req.params.courseId,
      );
      res.json({ sessions });
    } catch (err) {
      next(err);
    }
  }

  static async listGeneralSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const sessions = await LLMService.listGeneralSessions(req.user!.id);
      res.json({ sessions });
    } catch (err) {
      next(err);
    }
  }

  static async listAllSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const sessions = await LLMService.listAllSessions(req.user!.id);
      res.json({ sessions });
    } catch (err) {
      next(err);
    }
  }

  static async listCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courses = await LLMService.listAccessibleCourses(req.user!);
      res.json({ courses });
    } catch (err) {
      next(err);
    }
  }

  static async getMessages(
    req: Request<{ sessionId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const messages = await LLMService.getMessages(
        req.params.sessionId,
        req.user!.id,
      );
      res.json({ messages });
    } catch (err) {
      next(err);
    }
  }

  static async deleteSession(
    req: Request<{ sessionId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const result = await LLMService.deleteSession(req.params.sessionId, req.user!.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  static async sendMessage(
    req: Request<{ sessionId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { content, mode, fileIds } = req.body as {
        content?: unknown;
        mode?: unknown;
        fileIds?: unknown;
      };
      if (typeof content !== "string" || !content.trim()) {
        res.status(400).json({ error: "content is required" });
        return;
      }
      if (content.length > MAX_MESSAGE_LENGTH) {
        res.status(400).json({ error: `content must be at most ${MAX_MESSAGE_LENGTH} characters` });
        return;
      }
      const parsedMode = parseMode(mode);
      if (!parsedMode) {
        res.status(400).json({ error: "mode must be 'chat' or 'agent'" });
        return;
      }

      const result = await LLMService.sendMessage({
        sessionId: req.params.sessionId,
        viewer: req.user!,
        content: content.trim(),
        mode: parsedMode,
        fileIds: Array.isArray(fileIds) ? fileIds.filter((id): id is string => typeof id === "string") : [],
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}