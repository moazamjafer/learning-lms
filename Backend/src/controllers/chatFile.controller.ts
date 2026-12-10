import type { NextFunction, Request, Response } from "express";
import {
  assertSessionOwner,
  createUploadSignature,
  listFilesForSession,
  saveFileRecord,
} from "../services/chatFile.service.js";

interface SaveFileBody {
  originalName?: string;
  mimeType?: string;
  size?: number;
  url?: string;
  publicId?: string;
  extractedText?: unknown;
}

export class ChatFileController {
  static async uploadSignature(
    req: Request<{ sessionId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { sessionId } = req.params;
      await assertSessionOwner(sessionId, req.user!.id);
      res.json(createUploadSignature(req.user!.id, sessionId));
    } catch (err) {
      next(err);
    }
  }

  static async listFiles(
    req: Request<{ sessionId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { sessionId } = req.params;
      await assertSessionOwner(sessionId, req.user!.id);
      const files = await listFilesForSession(sessionId);
      res.json({ files });
    } catch (err) {
      next(err);
    }
  }

  static async saveFileRecord(
    req: Request<{ sessionId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { sessionId } = req.params;
      const userId = req.user!.id;
      await assertSessionOwner(sessionId, userId);

      const body = req.body as SaveFileBody;
      if (
        !body.originalName ||
        !body.mimeType ||
        typeof body.size !== "number" ||
        !body.url ||
        !body.publicId
      ) {
        res.status(400).json({
          error: "originalName, mimeType, size, url and publicId are required",
        });
        return;
      }

      const file = await saveFileRecord({
        sessionId,
        userId,
        originalName: body.originalName,
        mimeType: body.mimeType,
        size: body.size,
        url: body.url,
        publicId: body.publicId,
        extractedText: typeof body.extractedText === "string" ? body.extractedText : null,
      });

      res.status(201).json({ file });
    } catch (err) {
      next(err);
    }
  }
}
