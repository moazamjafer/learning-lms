import type { NextFunction, Request, Response } from "express";
import { ProgressService } from "../services/progress.service.js";

export class ProgressController {
  static async setLessonCompletion(
    req: Request<{ courseId: string; lessonId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { completed } = req.body as { completed?: unknown };
      const isCompleted = completed === undefined ? true : Boolean(completed);

      const result = await ProgressService.setLessonCompletion(
        req.user!.id,
        req.params.courseId,
        req.params.lessonId,
        isCompleted,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  static async myProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const summary = await ProgressService.getStudentSummary(req.user!.id);
      res.json(summary);
    } catch (err) {
      next(err);
    }
  }

  static async teacherOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const overview = await ProgressService.getTeacherOverview(req.user!.id);
      res.json(overview);
    } catch (err) {
      next(err);
    }
  }

  static async teacherCourseAnalytics(
    req: Request<{ courseId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const analytics = await ProgressService.getTeacherCourseAnalytics(
        req.user!.id,
        req.params.courseId,
      );
      res.json(analytics);
    } catch (err) {
      next(err);
    }
  }
}
