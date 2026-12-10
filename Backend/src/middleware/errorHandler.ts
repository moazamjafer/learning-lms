import type { NextFunction, Request, Response } from "express";

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

interface HttpishError extends Error {
  status?: number;
  type?: string;
  code?: number;
  errors?: Record<string, { message?: string }>;
}

function isHttpishError(err: Error): err is HttpishError {
  return err instanceof Error;
}

/** Maps common framework/driver errors to client-safe HTTP responses. */
function classifyError(err: Error): { status: number; message: string } {
  if (err instanceof AppError) {
    return { status: err.statusCode, message: err.message };
  }
  if (!isHttpishError(err)) {
    return { status: 500, message: "Internal server error" };
  }

  if (err.type === "entity.parse.failed") {
    return { status: 400, message: "Invalid JSON body" };
  }

  if (err.name === "ValidationError" && err.errors) {
    const details = Object.values(err.errors)
      .map((item) => item.message)
      .filter(Boolean)
      .join("; ");
    return { status: 400, message: details || "Validation failed" };
  }

  if (err.name === "CastError") {
    return { status: 400, message: "Invalid identifier or value" };
  }

  if (err.code === 11000) {
    return { status: 400, message: "A record with these values already exists" };
  }

  if (typeof err.status === "number" && err.status >= 400 && err.status < 500) {
    return { status: err.status, message: err.message || "Bad request" };
  }

  return { status: 500, message: "Internal server error" };
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const { status, message } = classifyError(err);

  if (status >= 500) {
    console.error("[error]", err);
  }

  res.status(status).json({ error: message });
}
