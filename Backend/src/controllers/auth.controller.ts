import type { NextFunction, Request, Response } from "express";
import { AuthService } from "../services/auth.service.js";

export class AuthController {
  static async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as Record<string, unknown>;
      const { name, email, password, role, bio } = body;

      if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
        res.status(400).json({ error: "Name, email, and password are required" });
        return;
      }
      if (role !== undefined && role !== "student" && role !== "teacher") {
        res.status(400).json({ error: "role must be 'student' or 'teacher'" });
        return;
      }
      if (bio !== undefined && typeof bio !== "string") {
        res.status(400).json({ error: "bio must be a string" });
        return;
      }

      const result = await AuthService.register({
        name,
        email,
        password,
        role: role as "student" | "teacher" | undefined,
        bio: bio as string | undefined,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body as { email?: unknown; password?: unknown };
      if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
        res.status(400).json({ error: "Email and password are required" });
        return;
      }

      const result = await AuthService.login({ email, password });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  static async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }
      const user = await AuthService.getMe(req.user.id);
      res.json({ user });
    } catch (err) {
      next(err);
    }
  }

  static async applyTeacher(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { bio } = req.body as { bio?: unknown };
      if (bio !== undefined && typeof bio !== "string") {
        res.status(400).json({ error: "bio must be a string" });
        return;
      }
      const result = await AuthService.applyAsTeacher(req.user!.id, bio);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}
