import { Schema, Types, model, type Document } from "mongoose";

export type CourseStatus = "draft" | "published" | "archived";

export interface ILesson {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  videoUrl?: string;
  videoPublicId?: string;
  durationSeconds?: number;
  isFreePreview: boolean;
  order: number;
}

export interface IModule {
  _id: Types.ObjectId;
  title: string;
  order: number;
  lessons: ILesson[];
}

export interface ICoursePricing {
  oneTimePriceCents: number | null;
  monthlyPriceCents: number | null;
  currency: "usd";
}

export interface ICourse extends Document {
  teacherId: Types.ObjectId;
  title: string;
  description: string;
  thumbnailUrl?: string;
  status: CourseStatus;
  pricing: ICoursePricing;
  enrolledCount: number;
  modules: IModule[];
  createdAt: Date;
  updatedAt: Date;
}

const lessonSchema = new Schema<ILesson>({
  title: { type: String, required: true, trim: true },
  description: { type: String, trim: true },
  videoUrl: { type: String, trim: true },
  videoPublicId: { type: String, trim: true },
  durationSeconds: { type: Number, min: 0 },
  isFreePreview: { type: Boolean, default: false },
  order: { type: Number, required: true, min: 0 },
});

const moduleSchema = new Schema<IModule>({
  title: { type: String, required: true, trim: true },
  order: { type: Number, required: true, min: 0 },
  lessons: { type: [lessonSchema], default: [] },
});

const pricingSchema = new Schema<ICoursePricing>(
  {
    oneTimePriceCents: { type: Number, min: 0, default: null },
    monthlyPriceCents: { type: Number, min: 0, default: null },
    currency: { type: String, enum: ["usd"], default: "usd" },
  },
  { _id: false },
);

const courseSchema = new Schema<ICourse>(
  {
    teacherId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    thumbnailUrl: { type: String, trim: true },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
      index: true,
    },
    pricing: {
      type: pricingSchema,
      default: () => ({ oneTimePriceCents: null, monthlyPriceCents: null, currency: "usd" }),
    },
    enrolledCount: { type: Number, default: 0, min: 0 },
    modules: { type: [moduleSchema], default: [] },
  },
  { timestamps: true },
);

export const Course = model<ICourse>("Course", courseSchema);
