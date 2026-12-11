import type { NextFunction, Request, Response } from "express";
import type { PlanType } from "../models/enrollment.model.js";
import { LedgerService } from "../services/ledger.service.js";
import { StripeService } from "../services/stripe.service.js";
import { StripeWebhookService } from "../services/stripeWebhook.service.js";

export class PaymentController {
  static async createCheckout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { courseId, planType } = req.body as { courseId?: string; planType?: string };
      if (!courseId || (planType !== "one_time" && planType !== "monthly")) {
        res.status(400).json({ error: "courseId and planType ('one_time' | 'monthly') required" });
        return;
      }

      const session = await StripeService.createCheckoutSession(
        req.user!.id,
        req.user!.email,
        courseId,
        planType as PlanType,
      );
      res.status(201).json(session);
    } catch (err) {
      next(err);
    }
  }

  static async webhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const signature = req.headers["stripe-signature"];
      if (!signature || typeof signature !== "string") {
        console.warn("[stripe] webhook missing stripe-signature header");
        res.status(400).json({ error: "Missing stripe-signature header" });
        return;
      }
      if (!Buffer.isBuffer(req.body)) {
        // Raw-body parsing did not run for this request (wrong content-type
        // or route order) — signature verification cannot succeed.
        console.warn(
          "[stripe] webhook body is not a raw Buffer; content-type=",
          req.headers["content-type"] ?? "(none)",
        );
      }

      const result = await StripeWebhookService.handleWebhook(req.body as Buffer, signature);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  static async myEnrollments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enrollments = await LedgerService.listStudentEnrollments(req.user!.id);
      res.json({ count: enrollments.length, enrollments });
    } catch (err) {
      next(err);
    }
  }

  static async cancelSubscription(
    req: Request<{ enrollmentId: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const result = await StripeService.cancelSubscriptionWithProRata(
        req.user!.id,
        req.params.enrollmentId,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  static async teacherEarnings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await LedgerService.getTeacherEarnings(req.user!.id);
      res.json(data);
    } catch (err) {
      next(err);
    }
  }

  static async adminLedger(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const status = req.query.status === "pending" || req.query.status === "paid"
        ? req.query.status
        : undefined;
      const entries = await LedgerService.listAdminLedger(status);
      res.json({ count: entries.length, entries });
    } catch (err) {
      next(err);
    }
  }

  static async markLedgerPaid(
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const entry = await LedgerService.markLedgerPaid(req.params.id);
      res.json({ entry });
    } catch (err) {
      next(err);
    }
  }
}
