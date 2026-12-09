import type { NextFunction, Request, Response } from "express";
import { ChatFile } from "../models/chatFile.model.js";
import { extractTextFromFile } from "../services/chatFile.service.js";
import { apiFetch } from "../lib/api.js";

export class ChatFileController {
  static async uploadSignature(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { sessionId } = req.params as { sessionId: string };
      // In a full implementation, we'd verify the session belongs to the user
      // For now, return a signature for the frontend to use
      const folder = `lms-chat/${req.user!.id}`;

      // Return upload signature info - the frontend will use this with Cloudinary's
      // unsigned upload API or signed upload
      res.json({
        folder,
        timestamp: Math.floor(Date.now() / 1000),
        cloudName: process.env.CLOUDINARY_CLOUD_NAME,
        apiKey: process.env.CLOUDINARY_API_KEY,
        // The frontend will call cloudinary.openUploadWidget or use the direct upload API
        signature: "unsigned", // Placeholder - in production use signed URLs
      });
    } catch (err) {
      next(err);
    }
  }

  static async listFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { sessionId } = req.params as { sessionId: string };
      const files = await ChatFile.listFiles(sessionId);
      res.json(files);
    } catch (err) {
      next(err);
    }
  }

  static async saveFileRecord(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { sessionId, userId } = req.params as { sessionId: string; userId: string };
      const { originalName, mimeType, size, url, publicId } = req.body as {
        originalName: string;
        mimeType: string;
        size: number;
        url: string;
        publicId: string;
      };

      const file = await ChatFileController.saveFileRecordInner({
        sessionId,
        userId,
        originalName,
        mimeType,
        size,
        url,
        publicId,
      });

      // TODO: Extract text from the file (OCR/PDF parsing) and update the record
      // For now, we just store the file reference

      res.json(file);
    } catch (err) {
      next(err);
    }
  }
}