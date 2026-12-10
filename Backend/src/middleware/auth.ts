import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { getJwtSecret } from "../config/env.js";
import { AppError } from "./errorHandler.js";
import { User, type UserRole } from "../models/user.model.js";

export interface TokenPayload {
  id: string;
  email: string;
  roles: UserRole[];
}

declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

function verifyBearerToken(req: Request): TokenPayload | null {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return null;
  }

  const decoded = jwt.verify(token, getJwtSecret()) as JwtPayload & {
    id?: unknown;
    email?: unknown;
    roles?: unknown;
  };
  if (typeof decoded.id !== "string") {
    return null;
  }

  const roles = Array.isArray(decoded.roles)
    ? decoded.roles.filter((role): role is UserRole =>
        role === "student" || role === "teacher" || role === "admin",
      )
    : [];

  return {
    id: decoded.id,
    email: typeof decoded.email === "string" ? decoded.email : "",
    roles,
  };
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    const decoded = verifyBearerToken(req);
    if (!decoded) {
      return next(new AppError(401, "Missing or invalid authorization token"));
    }
    req.user = decoded;
    next();
  } catch {
    next(new AppError(401, "Token expired or invalid"));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    const decoded = verifyBearerToken(req);
    if (decoded) {
      req.user = decoded;
    }
  } catch {
    // Public viewers with stale/invalid tokens still browse as guests.
  }
  next();
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError(401, "Authentication required"));
    }

    const hasPermission = req.user.roles.some((r) => allowedRoles.includes(r));
    if (!hasPermission) {
      return next(new AppError(403, "Forbidden: insufficient permissions"));
    }

    next();
  };
}

const TEACHER_BLOCK_MESSAGES: Record<string, string> = {
  pending: "Teacher account is pending admin approval",
  banned: "Teacher account has been banned",
  none: "Teacher account is not verified",
};

export async function assertApprovedTeacher(userId: string): Promise<void> {
  const user = await User.findById(userId).select("teacherProfile");
  const status = user?.teacherProfile?.status;

  if (status === "approved") {
    return;
  }

  const message =
    (status && TEACHER_BLOCK_MESSAGES[status]) ??
    "Teacher account is not verified";
  throw new AppError(403, message);
}

export async function requireApprovedTeacher(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError(401, "Authentication required"));
    }
    if (!req.user.roles.includes("teacher")) {
      return next(new AppError(403, "Only teachers can perform this action"));
    }

    await assertApprovedTeacher(req.user.id);
    next();
  } catch (err) {
    next(err);
  }
}
