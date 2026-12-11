import type Stripe from "stripe";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { Course } from "../models/course.model.js";
import { Enrollment, type PlanType } from "../models/enrollment.model.js";
import { StripeEvent } from "../models/stripeEvent.model.js";
import { LedgerService } from "./ledger.service.js";
import { getStripeClient } from "./stripe.service.js";

interface CheckoutMetadata {
  studentId: string;
  courseId: string;
  teacherId: string;
  planType: PlanType;
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}

function parseMetadata(metadata: Stripe.Metadata | null | undefined): CheckoutMetadata | null {
  if (!metadata?.studentId || !metadata.courseId || !metadata.teacherId) return null;
  if (metadata.planType !== "one_time" && metadata.planType !== "monthly") return null;
  return {
    studentId: metadata.studentId,
    courseId: metadata.courseId,
    teacherId: metadata.teacherId,
    planType: metadata.planType,
  };
}

function objectIdOf(value: string | { id: string } | null | undefined): string | undefined {
  if (!value) return undefined;
  return typeof value === "string" ? value : value.id;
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
    } catch (err) {
      // Log the precise reason (signature mismatch vs timestamp tolerance);
      // StripeError messages never contain the secret itself.
      console.warn(
        "[stripe] webhook signature verification failed:",
        err instanceof Error ? err.message : err,
      );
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

    try {
      // Payload shapes vary by endpoint configuration:
      // - v1 snapshot: event.data.object is the full object, type unprefixed.
      // - v1 thin: event.data.object is an {id, object} stub.
      // - v2 thin (Workbench): no data at all; type is "v1.<type>" and
      //   related_object identifies the real object to fetch.
      // Normalize to (type, full object) before dispatching.
      const eventType = event.type.replace(/^v1\./, "");
      const object = await this.resolveEventObject(stripe, event);

      switch (eventType) {
        case "checkout.session.completed":
          await this.onCheckoutCompleted(object as Stripe.Checkout.Session);
          break;
        case "invoice.paid":
          await this.onInvoicePaid(stripe, object as Stripe.Invoice);
          break;
        case "customer.subscription.deleted":
          await this.onSubscriptionDeleted(object as Stripe.Subscription);
          break;
        case "charge.refunded":
          await this.onChargeRefunded(object as Stripe.Charge);
          break;
      }
    } catch (err) {
      // The marker must only survive successful processing; otherwise Stripe's retry
      // would be answered with "duplicate" and the event would be lost forever.
      await StripeEvent.deleteOne({ eventId: event.id }).catch(() => undefined);
      throw err;
    }

    return { received: true, duplicate: false };
  }

  /**
   * Resolves the full object for an event regardless of payload style.
   * Snapshot events pass through untouched; thin events are hydrated by
   * fetching the object (v2: via related_object, v1: via the snapshot event).
   */
  private static async resolveEventObject(stripe: Stripe, event: Stripe.Event): Promise<unknown> {
    const dataObject = event.data?.object as unknown as Record<string, unknown> | undefined;
    if (dataObject && Object.keys(dataObject).length > 2) return dataObject;

    // Retrievals below only work when the API key mode matches the event
    // mode (sk_test_* for livemode:false, sk_live_* for livemode:true).
    if (event.livemode !== env.stripe.secretKey.startsWith("sk_live_")) {
      console.warn(
        `[stripe] mode mismatch: event livemode=${event.livemode} but STRIPE_SECRET_KEY is ${
          env.stripe.secretKey.startsWith("sk_live_") ? "live" : "test"
        }; object retrieval will fail`,
      );
    }

    const related = (
      event as unknown as {
        related_object?: { id?: string; type?: string };
      }
    ).related_object;
    if (related?.id && related?.type) {
      switch (related.type) {
        case "checkout.session":
          return stripe.checkout.sessions.retrieve(related.id);
        case "invoice":
          return stripe.invoices.retrieve(related.id);
        case "subscription":
          return stripe.subscriptions.retrieve(related.id);
        case "charge":
          return stripe.charges.retrieve(related.id);
        default:
          break;
      }
    }

    const snapshot = await stripe.events.retrieve(event.id);
    return snapshot.data.object;
  }

  /**
   * Marks a student active for a course and keeps `enrolledCount` in sync.
   * Only transitions into "active" count as a new enrollment.
   */
  private static async activateEnrollment(
    studentId: string,
    courseId: string,
    planType: PlanType,
    fields: Record<string, unknown>,
    preserveRefunded = false,
  ) {
    const existing = await Enrollment.findOne({ studentId, courseId }).select("status");

    if (!existing) {
      const created = await Enrollment.create({
        studentId,
        courseId,
        planType,
        status: "active",
        ...fields,
      });
      await Course.updateOne({ _id: courseId }, { $inc: { enrolledCount: 1 } });
      return created;
    }

    const wasActive = existing.status === "active";
    const nextStatus =
      preserveRefunded && existing.status === "refunded" ? "refunded" : "active";

    const enrollment = await Enrollment.findByIdAndUpdate(
      existing._id,
      { $set: { planType, status: nextStatus, ...fields } },
      { new: true },
    );

    if (!wasActive && nextStatus === "active") {
      await Course.updateOne({ _id: courseId }, { $inc: { enrolledCount: 1 } });
    }

    return enrollment;
  }

  private static async decrementEnrolledCount(courseId: unknown): Promise<void> {
    await Course.updateOne(
      { _id: courseId, enrolledCount: { $gt: 0 } },
      { $inc: { enrolledCount: -1 } },
    );
  }

  private static async onCheckoutCompleted(session: Stripe.Checkout.Session) {
    const meta = parseMetadata(session.metadata);
    if (!meta) return;

    // Delayed payment methods can complete a checkout before the money is captured.
    if (session.mode === "payment" && session.payment_status !== "paid") return;

    const stripeCustomerId = objectIdOf(session.customer);
    const stripeSubscriptionId = objectIdOf(session.subscription);
    const stripePaymentIntentId = objectIdOf(session.payment_intent);
    const now = new Date();

    const enrollment = await this.activateEnrollment(
      meta.studentId,
      meta.courseId,
      meta.planType,
      {
        stripeSessionId: session.id,
        ...(stripeCustomerId ? { stripeCustomerId } : {}),
        ...(stripeSubscriptionId ? { stripeSubscriptionId } : {}),
        ...(stripePaymentIntentId ? { stripePaymentIntentId } : {}),
        ...(meta.planType === "monthly"
          ? {
              currentPeriodStart: now,
              currentPeriodEnd: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
            }
          : {}),
      },
    );

    // Subscriptions also emit invoice.paid, so record the ledger here only for one-time payments.
    if (
      enrollment &&
      session.mode === "payment" &&
      session.amount_total &&
      session.amount_total > 0
    ) {
      await LedgerService.recordEntry({
        teacherId: meta.teacherId,
        courseId: meta.courseId,
        studentId: meta.studentId,
        enrollmentId: enrollment._id.toString(),
        type: "earning",
        grossCents: session.amount_total,
        stripeReferenceId: stripePaymentIntentId ?? session.id,
      });
    }
  }

  private static async onInvoicePaid(stripe: Stripe, invoice: Stripe.Invoice) {
    const subDetails = invoice.parent?.subscription_details;
    const subscriptionId = objectIdOf(subDetails?.subscription);
    if (!subscriptionId || !invoice.id || invoice.amount_paid <= 0) return;

    let enrollment = await Enrollment.findOne({ stripeSubscriptionId: subscriptionId });

    // invoice.paid can arrive before checkout.session.completed. Rebuild the
    // enrollment from the subscription metadata instead of dropping the payment.
    if (!enrollment) {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      const meta = parseMetadata(subscription.metadata);
      if (!meta || meta.planType !== "monthly") return;

      enrollment = await this.activateEnrollment(
        meta.studentId,
        meta.courseId,
        "monthly",
        { stripeSubscriptionId: subscriptionId },
        true,
      );
    }
    if (!enrollment) return;

    const payments = await stripe.invoicePayments
      .list({ invoice: invoice.id, status: "paid", limit: 1 })
      .catch((err) => {
        console.warn("[stripe] Could not load invoice payment; continuing", err);
        return null;
      });
    const paymentIntentId = objectIdOf(payments?.data[0]?.payment.payment_intent);
    const linePeriod = invoice.lines.data[0]?.period;

    if (paymentIntentId) enrollment.stripePaymentIntentId = paymentIntentId;
    if (linePeriod) {
      enrollment.currentPeriodStart = new Date(linePeriod.start * 1000);
      enrollment.currentPeriodEnd = new Date(linePeriod.end * 1000);
    }
    await enrollment.save();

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
    const enrollment = await Enrollment.findOneAndUpdate(
      { stripeSubscriptionId: subscription.id, status: { $ne: "refunded" } },
      { status: "canceled" },
    );
    if (enrollment?.status === "active") {
      await this.decrementEnrolledCount(enrollment.courseId);
    }
  }

  private static async onChargeRefunded(charge: Stripe.Charge) {
    const paymentIntentId = objectIdOf(charge.payment_intent);
    if (!paymentIntentId || charge.amount_refunded <= 0) return;

    const enrollment = await Enrollment.findOne({ stripePaymentIntentId: paymentIntentId });
    if (!enrollment) return;

    const wasActive = enrollment.status === "active";
    if (enrollment.status !== "refunded") {
      enrollment.status = "refunded";
      await enrollment.save();
    }
    if (wasActive) {
      await this.decrementEnrolledCount(enrollment.courseId);
    }

    const course = await Course.findById(enrollment.courseId).select("teacherId");
    if (!course) return;

    // `amount_refunded` is cumulative, so record each individual refund once.
    // Using the refund id as the ledger reference makes retries idempotent.
    for (const refund of charge.refunds?.data ?? []) {
      if (!refund.id || refund.amount <= 0) continue;
      await LedgerService.recordEntry({
        teacherId: course.teacherId.toString(),
        courseId: enrollment.courseId.toString(),
        studentId: enrollment.studentId.toString(),
        enrollmentId: enrollment._id.toString(),
        type: "refund_reversal",
        grossCents: refund.amount,
        stripeReferenceId: `refund_${refund.id}`,
      });
    }
  }
}
