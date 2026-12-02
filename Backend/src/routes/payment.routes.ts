import { Router } from "express";
import { PaymentController } from "../controllers/payment.controller.js";
import { requireApprovedTeacher, requireAuth, requireRole } from "../middleware/auth.js";

export const paymentRouter = Router();

// Student checkout, enrollments & monthly pro-rata cancel
paymentRouter.post("/checkout", requireAuth, PaymentController.createCheckout);
paymentRouter.get("/my-enrollments", requireAuth, PaymentController.myEnrollments);
paymentRouter.post(
  "/subscriptions/:enrollmentId/cancel",
  requireAuth,
  PaymentController.cancelSubscription,
);

// Approved Teacher earnings ledger
paymentRouter.get(
  "/teacher/earnings",
  requireAuth,
  requireApprovedTeacher,
  PaymentController.teacherEarnings,
);

// Admin payout ledger oversight
paymentRouter.get(
  "/admin/ledger",
  requireAuth,
  requireRole(["admin"]),
  PaymentController.adminLedger,
);
paymentRouter.patch(
  "/admin/ledger/:id/mark-paid",
  requireAuth,
  requireRole(["admin"]),
  PaymentController.markLedgerPaid,
);
