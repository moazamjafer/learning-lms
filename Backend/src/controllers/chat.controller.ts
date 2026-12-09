import type { NextFunction, Request, Response } from "express";
import { LLMService } from "../services/llmService.js";

export class ChatController {
  static async createSession(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { courseId, mode } = req.body as {
        courseId?: string;
        mode?: "chat" | "agent";
      };
      if (!courseId) {
        res.status(400).json({ error: "courseId is required" });
        return;
      }

      const session = await LLMService.createSession(
        req.user!.id,
        courseId,
        mode ?? "chat",
      );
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

  static async sendMessage(
    req: Request<{ sessionId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { content, mode } = req.body as {
        content?: string;
        mode?: "chat" | "agent";
      };
      if (!content) {
        res.status(400).json({ error: "content is required" });
        return;
      }

      const result = await LLMService.sendMessage({
        sessionId: req.params.sessionId,
        userId: req.user!.id,
        content,
        mode: mode ?? "chat",
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}