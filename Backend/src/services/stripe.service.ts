import mongoose from "mongoose";
import Stripe from "stripe";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { Course } from "../models/course.model.js";
import { Enrollment, type PlanType } from "../models/enrollment.model.js";
import { LedgerEntry } from "../models/ledgerEntry.model.js";
import { User } from "../models/user.model.js";

export function getStripeClient(): Stripe {
  if (!env.stripe.secretKey) {
    throw new AppError(500, "STRIPE_SECRET_KEY is not configured");
  }
  return new Stripe(env.stripe.secretKey);
}

export class StripeService {
  static async createCheckoutSession(
    studentId: string,
    studentEmail: string,
    courseId: string,
    planType: PlanType,
  ) {
    if (!mongoose.isValidObjectId(courseId)) {
      throw new AppError(400, "Invalid course ID");
    }

    const course = await Course.findById(courseId);
    if (!course || course.status !== "published") {
      throw new AppError(404, "Published course not found");
    }

    const teacher = await User.findById(course.teacherId).select("teacherProfile");
    if (!teacher || teacher.teacherProfile.status !== "approved") {
      throw new AppError(403, "This instructor is currently unavailable for new enrollments");
    }
    if (course.teacherId.toString() === studentId) {
      throw new AppError(400, "Teachers cannot enroll in their own course");
    }

    const alreadyEnrolled = await Enrollment.exists({
      studentId,
      courseId,
      status: "active",
    });
    if (alreadyEnrolled) {
      throw new AppError(400, "You are already enrolled in this course");
    }

    const unitAmount =
      planType === "one_time"
        ? course.pricing.oneTimePriceCents
        : course.pricing.monthlyPriceCents;
    if (!unitAmount || unitAmount <= 0) {
      throw new AppError(400, `This course does not support ${planType} billing`);
    }

    const stripe = getStripeClient();
    const metadata = {
      studentId,
      courseId: course._id.toString(),
      teacherId: course.teacherId.toString(),
      planType,
    };

    const session = await stripe.checkout.sessions.create({
      mode: planType === "one_time" ? "payment" : "subscription",
      managed_payments: { enabled: false },
      customer_email: studentEmail,
      line_items: [
        {
          price_data: {
            currency: course.pricing.currency,
            unit_amount: unitAmount,
            product_data: {
              // Managed Payments (enabled by default) requires an eligible product tax code.
              tax_code: "txcd_10000000", // General - Electronically Supplied Services (Managed Payments eligible)
              name: course.title,
              description:
                planType === "one_time"
                  ? "One-time purchase (non-refundable per platform policy)"
                  : "Monthly subscription (time-based pro-rata refund on cancel)",
            },
            ...(planType === "monthly" ? { recurring: { interval: "month" } } : {}),
          },
          quantity: 1,
        },
      ],
      metadata,
      ...(planType === "one_time"
        ? { payment_intent_data: { metadata } }
        : { subscription_data: { metadata } }),
      success_url: `${env.frontendUrl}/courses/${courseId}?checkout=success`,
      cancel_url: `${env.frontendUrl}/courses/${courseId}?checkout=canceled`,
    });

    return { checkoutUrl: session.url, sessionId: session.id };
  }

  static async cancelSubscriptionWithProRata(studentId: string, enrollmentId: string) {
    if (!mongoose.isValidObjectId(enrollmentId)) {
      throw new AppError(400, "Invalid enrollment ID");
    }

    const enrollment = await Enrollment.findById(enrollmentId);
    if (!enrollment || enrollment.studentId.toString() !== studentId) {
      throw new AppError(404, "Enrollment not found");
    }
    if (enrollment.planType !== "monthly" || !enrollment.stripeSubscriptionId) {
      throw new AppError(400, "Pro-rata cancellation only applies to monthly subscriptions");
    }
    if (enrollment.status !== "active") {
      throw new AppError(400, "Subscription is not active");
    }

    const stripe = getStripeClient();
    await stripe.subscriptions.cancel(enrollment.stripeSubscriptionId);

    let refundCents = 0;
    const start = enrollment.currentPeriodStart?.getTime();
    const end = enrollment.currentPeriodEnd?.getTime();
    if (start && end && end > start) {
      const remainingMs = Math.max(0, end - Date.now());
      const ratio = Math.min(1, remainingMs / (end - start));
      const latestEarning = await LedgerEntry.findOne({
        enrollmentId: enrollment._id,
        type: "earning",
      }).sort({ createdAt: -1 });
      if (latestEarning) {
        refundCents = Math.round(latestEarning.grossCents * ratio);
      }
    }

    if (refundCents > 0 && enrollment.stripePaymentIntentId) {
      await stripe.refunds.create({
        payment_intent: enrollment.stripePaymentIntentId,
        amount: refundCents,
      });
    }

    enrollment.status = refundCents > 0 ? "refunded" : "canceled";
    await enrollment.save();

    return { enrollment, proRataRefundCents: refundCents };
  }
}
