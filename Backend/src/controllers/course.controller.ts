import type { NextFunction, Request, Response } from "express";
import type { CourseStatus } from "../models/course.model.js";
import { CourseService, type CourseInputDTO } from "../services/course.service.js";

const VALID_STATUSES: CourseStatus[] = ["draft", "published", "archived"];

export class CourseController {
  static async listPublic(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courses = await CourseService.listPublicCatalog();
      res.json({ count: courses.length, courses });
    } catch (err) {
      next(err);
    }
  }

  static async getOne(
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const course = await CourseService.getCourseById(req.params.id, req.user);
      res.json({ course });
    } catch (err) {
      next(err);
    }
  }

  static async listMine(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courses = await CourseService.listTeacherCourses(req.user!.id);
      res.json({ count: courses.length, courses });
    } catch (err) {
      next(err);
    }
  }

  static async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as Partial<CourseInputDTO>;
      if (!body.title || !body.description) {
        res.status(400).json({ error: "Title and description are required" });
        return;
      }

      const course = await CourseService.createCourse(req.user!.id, body as CourseInputDTO);
      res.status(201).json({ course });
    } catch (err) {
      next(err);
    }
  }

  static async update(
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const course = await CourseService.updateCourse(
        req.params.id,
        req.user!.id,
        req.body as Partial<CourseInputDTO>,
      );
      res.json({ course });
    } catch (err) {
      next(err);
    }
  }

  static async updateStatus(
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { status } = req.body as { status?: string };
      if (!status || !VALID_STATUSES.includes(status as CourseStatus)) {
        res.status(400).json({ error: "Status must be draft, published, or archived." });
        return;
      }

      const course = await CourseService.updateCourseStatus(
        req.params.id,
        req.user!,
        status as CourseStatus,
      );
      res.json({ course });
    } catch (err) {
      next(err);
    }
  }

  static async remove(
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      await CourseService.deleteCourse(req.params.id, req.user!.id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
}
