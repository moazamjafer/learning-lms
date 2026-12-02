import type { NextFunction, Request, Response } from "express";
import type { TeacherStatus } from "../models/user.model.js";
import { AdminService, type ManageableTeacherStatus } from "../services/admin.service.js";

const VALID_FILTERS: TeacherStatus[] = ["pending", "approved", "banned"];
const VALID_UPDATES: ManageableTeacherStatus[] = ["approved", "banned"];

export class AdminController {
  static async listTeachers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rawStatus = typeof req.query.status === "string" ? req.query.status : undefined;
      if (rawStatus && !VALID_FILTERS.includes(rawStatus as TeacherStatus)) {
        res.status(400).json({ error: "Invalid status filter. Use pending, approved, or banned." });
        return;
      }

      const teachers = await AdminService.listTeachers(rawStatus as TeacherStatus | undefined);
      res.json({ count: teachers.length, teachers });
    } catch (err) {
      next(err);
    }
  }

  static async updateTeacherStatus(
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { status } = req.body as { status?: string };
      if (!status || !VALID_UPDATES.includes(status as ManageableTeacherStatus)) {
        res.status(400).json({ error: "Status must be 'approved' or 'banned'." });
        return;
      }

      const teacher = await AdminService.updateTeacherStatus(
        req.params.id,
        status as ManageableTeacherStatus,
        req.user!.id,
      );
      res.json({ teacher });
    } catch (err) {
      next(err);
    }
  }

  static async getStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const stats = await AdminService.getPlatformStats();
      res.json({ stats });
    } catch (err) {
      next(err);
    }
  }
}
