import type { NextFunction, Request, Response } from "express";
import { MediaService } from "../services/media.service.js";

export class MediaController {
  static uploadSignature(req: Request, res: Response, next: NextFunction): void {
    try {
      const payload = MediaService.createVideoUploadSignature(req.user!.id);
      res.json(payload);
    } catch (err) {
      next(err);
    }
  }

  static imageUploadSignature(req: Request, res: Response, next: NextFunction): void {
    try {
      const payload = MediaService.createImageUploadSignature(req.user!.id);
      res.json(payload);
    } catch (err) {
      next(err);
    }
  }

  static async deleteVideo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { publicId } = req.body as { publicId?: string };
      if (!publicId || typeof publicId !== "string") {
        res.status(400).json({ error: "publicId is required" });
        return;
      }

      const result = await MediaService.deleteTeacherVideo(req.user!.id, publicId);
      res.json({ result });
    } catch (err) {
      next(err);
    }
  }
}
