import { Schema, Types, model, type Document } from "mongoose";

export interface IProgress extends Document {
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  completedLessonIds: Types.ObjectId[];
  lastLessonId?: Types.ObjectId;
  lastActivityAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const progressSchema = new Schema<IProgress>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    completedLessonIds: { type: [Schema.Types.ObjectId], default: [] },
    lastLessonId: { type: Schema.Types.ObjectId },
    lastActivityAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

progressSchema.index({ studentId: 1, courseId: 1 }, { unique: true });

export const Progress = model<IProgress>("Progress", progressSchema);
