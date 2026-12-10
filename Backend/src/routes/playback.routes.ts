import { Router } from "express";
import { PlaybackController } from "../controllers/playback.controller.js";
import { requireAuth } from "../middleware/auth.js";

export const playbackRouter = Router();

// Any logged-in user may request a URL; entitlement is checked per lesson.
// Note: this must NOT requireApprovedTeacher — students use this endpoint.
playbackRouter.use(requireAuth);

playbackRouter.get(
  "/courses/:courseId/lessons/:lessonId",
  PlaybackController.lessonPlayback,
);
