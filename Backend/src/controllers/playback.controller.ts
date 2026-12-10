import type { NextFunction, Request, Response } from "express";
import { PlaybackService } from "../services/playback.service.js";

export class PlaybackController {
  static async lessonPlayback(
    req: Request<{ courseId: string; lessonId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { url, expiresAt } = await PlaybackService.getLessonPlaybackUrl(
        req.user!,
        req.params.courseId,
        req.params.lessonId,
      );
      // Never let a signed URL sit in a shared/browser cache.
      res.setHeader("Cache-Control", "no-store");
      res.json({ url, expiresAt: expiresAt ? expiresAt.toISOString() : null });
    } catch (err) {
      next(err);
    }
  }
}
