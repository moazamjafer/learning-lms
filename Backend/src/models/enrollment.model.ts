import { Schema, Types, model, type Document } from "mongoose";

export type PlanType = "one_time" | "monthly";
export type EnrollmentStatus = "active" | "canceled" | "refunded" | "past_due";

export interface IEnrollment extends Document {
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  planType: PlanType;
  status: EnrollmentStatus;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const enrollmentSchema = new Schema<IEnrollment>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    planType: { type: String, enum: ["one_time", "monthly"], required: true },
    status: {
      type: String,
      enum: ["active", "canceled", "refunded", "past_due"],
      default: "active",
      index: true,
    },
    stripeCustomerId: { type: String, trim: true },
    stripeSubscriptionId: { type: String, trim: true, index: true },
    stripeSessionId: { type: String, trim: true },
    stripePaymentIntentId: { type: String, trim: true, index: true },
    currentPeriodStart: { type: Date },
    currentPeriodEnd: { type: Date },
  },
  { timestamps: true },
);

enrollmentSchema.index({ studentId: 1, courseId: 1 }, { unique: true });

export const Enrollment = model<IEnrollment>("Enrollment", enrollmentSchema);
