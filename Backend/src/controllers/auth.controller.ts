import type { NextFunction, Request, Response } from "express";
import { AuthService } from "../services/auth.service.js";

export class AuthController {
  static async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { name, email, password, role, bio } = req.body;
      if (!name || !email || !password) {
        res.status(400).json({ error: "Name, email, and password are required" });
        return;
      }

      const result = await AuthService.register({ name, email, password, role, bio });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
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
      const { bio } = req.body as { bio?: string };
      const result = await AuthService.applyAsTeacher(req.user!.id, bio);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}
