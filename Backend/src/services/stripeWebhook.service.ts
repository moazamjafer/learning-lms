import type Stripe from "stripe";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { Course } from "../models/course.model.js";
import { Enrollment, type PlanType } from "../models/enrollment.model.js";
import { StripeEvent } from "../models/stripeEvent.model.js";
import { LedgerService } from "./ledger.service.js";
import { getStripeClient } from "./stripe.service.js";

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}

export class StripeWebhookService {
  static async handleWebhook(rawBody: Buffer, signature: string) {
    if (!env.stripe.webhookSecret) {
      throw new AppError(500, "STRIPE_WEBHOOK_SECRET is not configured");
    }

    const stripe = getStripeClient();
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, env.stripe.webhookSecret);
    } catch {
      throw new AppError(400, "Invalid Stripe webhook signature");
    }

    try {
      await StripeEvent.create({ eventId: event.id, type: event.type });
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        return { received: true, duplicate: true };
      }
      throw err;
    }

    switch (event.type) {
      case "checkout.session.completed":
        await this.onCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case "invoice.paid":
        await this.onInvoicePaid(stripe, event.data.object as Stripe.Invoice);
        break;
      case "customer.subscription.deleted":
        await this.onSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;
      case "charge.refunded":
        await this.onChargeRefunded(event.data.object as Stripe.Charge);
        break;
    }

    return { received: true, duplicate: false };
  }

  private static async onCheckoutCompleted(session: Stripe.Checkout.Session) {
    const meta = session.metadata;
    if (!meta?.studentId || !meta?.courseId || !meta?.teacherId || !meta?.planType) {
      return;
    }

    const existing = await Enrollment.findOne({
      studentId: meta.studentId,
      courseId: meta.courseId,
    });
    const wasAlreadyActive = existing?.status === "active";

    const now = new Date();
    const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const enrollment = await Enrollment.findOneAndUpdate(
      { studentId: meta.studentId, courseId: meta.courseId },
      {
        studentId: meta.studentId,
        courseId: meta.courseId,
        planType: meta.planType as PlanType,
        status: "active",
        stripeCustomerId: typeof session.customer === "string" ? session.customer : undefined,
        stripeSubscriptionId:
          typeof session.subscription === "string" ? session.subscription : undefined,
        stripeSessionId: session.id,
        stripePaymentIntentId:
          typeof session.payment_intent === "string" ? session.payment_intent : undefined,
        ...(meta.planType === "monthly"
          ? { currentPeriodStart: now, currentPeriodEnd: thirtyDaysLater }
          : {}),
      },
      { upsert: true, new: true },
    );

    if (!wasAlreadyActive) {
      await Course.findByIdAndUpdate(meta.courseId, { $inc: { enrolledCount: 1 } });
    }

    // Subscriptions also emit invoice.paid, so record ledger here only for one-time payments.
    if (session.mode === "payment" && session.amount_total && session.amount_total > 0) {
      await LedgerService.recordEntry({
        teacherId: meta.teacherId,
        courseId: meta.courseId,
        studentId: meta.studentId,
        enrollmentId: enrollment._id.toString(),
        type: "earning",
        grossCents: session.amount_total,
        stripeReferenceId:
          typeof session.payment_intent === "string" ? session.payment_intent : session.id,
      });
    }
  }

  private static async onInvoicePaid(stripe: Stripe, invoice: Stripe.Invoice) {
    const subDetails = invoice.parent?.subscription_details;
    const subscriptionId =
      typeof subDetails?.subscription === "string"
        ? subDetails.subscription
        : subDetails?.subscription?.id;
    if (!subscriptionId || invoice.amount_paid <= 0) return;

    const payments = await stripe.invoicePayments.list({
      invoice: invoice.id,
      status: "paid",
      limit: 1,
    });
    const piRef = payments.data[0]?.payment.payment_intent;
    const paymentIntentId = typeof piRef === "string" ? piRef : piRef?.id;

    const linePeriod = invoice.lines.data[0]?.period;
    const enrollment = await Enrollment.findOneAndUpdate(
      { stripeSubscriptionId: subscriptionId },
      {
        status: "active",
        ...(paymentIntentId ? { stripePaymentIntentId: paymentIntentId } : {}),
        ...(linePeriod
          ? {
              currentPeriodStart: new Date(linePeriod.start * 1000),
              currentPeriodEnd: new Date(linePeriod.end * 1000),
            }
          : {}),
      },
      { new: true },
    );
    if (!enrollment) return;

    const course = await Course.findById(enrollment.courseId).select("teacherId");
    if (!course) return;

    await LedgerService.recordEntry({
      teacherId: course.teacherId.toString(),
      courseId: enrollment.courseId.toString(),
      studentId: enrollment.studentId.toString(),
      enrollmentId: enrollment._id.toString(),
      type: "earning",
      grossCents: invoice.amount_paid,
      stripeReferenceId: invoice.id,
    });
  }

  private static async onSubscriptionDeleted(subscription: Stripe.Subscription) {
    await Enrollment.findOneAndUpdate(
      { stripeSubscriptionId: subscription.id },
      { status: "canceled" },
    );
  }

  private static async onChargeRefunded(charge: Stripe.Charge) {
    const paymentIntentId =
      typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
    if (!paymentIntentId || charge.amount_refunded <= 0) return;

    const enrollment = await Enrollment.findOne({ stripePaymentIntentId: paymentIntentId });
    if (!enrollment) return;

    enrollment.status = "refunded";
    await enrollment.save();

    const course = await Course.findById(enrollment.courseId).select("teacherId");
    if (!course) return;

    await LedgerService.recordEntry({
      teacherId: course.teacherId.toString(),
      courseId: enrollment.courseId.toString(),
      studentId: enrollment.studentId.toString(),
      enrollmentId: enrollment._id.toString(),
      type: "refund_reversal",
      grossCents: charge.amount_refunded,
      stripeReferenceId: `refund_${charge.id}_${charge.amount_refunded}`,
    });
  }
}
