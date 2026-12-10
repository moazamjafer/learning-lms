import mongoose from "mongoose";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { Enrollment } from "../models/enrollment.model.js";
import { LedgerEntry, type LedgerEntryType } from "../models/ledgerEntry.model.js";

export function computeFeeSplit(grossCents: number) {
  const feePercent = Math.min(Math.max(env.stripe.platformFeePercent, 0), 100);
  const platformFeeCents = Math.round((grossCents * feePercent) / 100);
  const teacherShareCents = grossCents - platformFeeCents;
  return { platformFeeCents, teacherShareCents };
}

export class LedgerService {
  static async recordEntry(params: {
    teacherId: string;
    courseId: string;
    studentId: string;
    enrollmentId: string;
    type: LedgerEntryType;
    grossCents: number;
    stripeReferenceId: string;
  }) {
    const existing = await LedgerEntry.findOne({
      stripeReferenceId: params.stripeReferenceId,
    });
    if (existing) return existing;

    const sign = params.type === "refund_reversal" ? -1 : 1;
    const absGross = Math.abs(params.grossCents);
    const { platformFeeCents, teacherShareCents } = computeFeeSplit(absGross);

    return LedgerEntry.create({
      teacherId: params.teacherId,
      courseId: params.courseId,
      studentId: params.studentId,
      enrollmentId: params.enrollmentId,
      type: params.type,
      grossCents: sign * absGross,
      platformFeeCents: sign * platformFeeCents,
      teacherShareCents: sign * teacherShareCents,
      stripeReferenceId: params.stripeReferenceId,
      payoutStatus: params.type === "refund_reversal" ? "paid" : "pending",
    });
  }

  static async getTeacherEarnings(teacherId: string) {
    const entries = await LedgerEntry.find({ teacherId })
      .populate("courseId", "title")
      .sort({ createdAt: -1 });

    const summary = entries.reduce(
      (acc, entry) => {
        acc.netTeacherShareCents += entry.teacherShareCents;
        if (entry.type === "earning" && entry.payoutStatus === "pending") {
          acc.pendingPayoutCents += entry.teacherShareCents;
        }
        if (entry.type === "refund_reversal") {
          acc.pendingPayoutCents += entry.teacherShareCents; // negative reversal reduces pending payout
        }
        return acc;
      },
      { netTeacherShareCents: 0, pendingPayoutCents: 0 },
    );

    return { summary, entries };
  }

  static async listAdminLedger(statusFilter?: "pending" | "paid") {
    const query = statusFilter ? { payoutStatus: statusFilter } : {};
    return LedgerEntry.find(query)
      .populate("teacherId", "name email")
      .populate("courseId", "title")
      .sort({ createdAt: -1 });
  }

  static async markLedgerPaid(entryId: string) {
    if (!mongoose.isValidObjectId(entryId)) {
      throw new AppError(400, "Invalid ledger entry ID");
    }
    const entry = await LedgerEntry.findById(entryId);
    if (!entry) {
      throw new AppError(404, "Ledger entry not found");
    }
    if (entry.type !== "earning") {
      throw new AppError(400, "Only earning entries can be marked as paid");
    }
    if (entry.payoutStatus === "paid") {
      return entry;
    }
    entry.payoutStatus = "paid";
    entry.paidAt = new Date();
    await entry.save();
    return entry;
  }

  static async listStudentEnrollments(studentId: string) {
    return Enrollment.find({ studentId })
      .populate("courseId", "title description thumbnailUrl status pricing")
      .sort({ updatedAt: -1 });
  }
}
