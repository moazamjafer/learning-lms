import { Router } from "express";
import { ProgressController } from "../controllers/progress.controller.js";
import { requireApprovedTeacher, requireAuth } from "../middleware/auth.js";

export const progressRouter = Router();

progressRouter.use(requireAuth);

// Student completion & mixed/individual progress dashboard
progressRouter.get("/my", ProgressController.myProgress);
progressRouter.post("/:courseId/lessons/:lessonId", ProgressController.setLessonCompletion);

// Approved Teacher individual & mixed analytics
progressRouter.get(
  "/teacher/overview",
  requireApprovedTeacher,
  ProgressController.teacherOverview,
);
progressRouter.get(
  "/course/:courseId",
  requireApprovedTeacher,
  ProgressController.teacherCourseAnalytics,
);
