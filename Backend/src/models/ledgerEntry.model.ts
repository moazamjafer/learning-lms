import { Schema, Types, model, type Document } from "mongoose";

export type LedgerEntryType = "earning" | "refund_reversal";
export type PayoutStatus = "pending" | "paid";

export interface ILedgerEntry extends Document {
  teacherId: Types.ObjectId;
  courseId: Types.ObjectId;
  studentId: Types.ObjectId;
  enrollmentId: Types.ObjectId;
  type: LedgerEntryType;
  grossCents: number;
  platformFeeCents: number;
  teacherShareCents: number;
  stripeReferenceId: string;
  payoutStatus: PayoutStatus;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ledgerEntrySchema = new Schema<ILedgerEntry>(
  {
    teacherId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    enrollmentId: { type: Schema.Types.ObjectId, ref: "Enrollment", required: true },
    type: { type: String, enum: ["earning", "refund_reversal"], required: true },
    grossCents: { type: Number, required: true },
    platformFeeCents: { type: Number, required: true },
    teacherShareCents: { type: Number, required: true },
    stripeReferenceId: { type: String, required: true, unique: true },
    payoutStatus: { type: String, enum: ["pending", "paid"], default: "pending", index: true },
    paidAt: { type: Date },
  },
  { timestamps: true },
);

export const LedgerEntry = model<ILedgerEntry>("LedgerEntry", ledgerEntrySchema);
