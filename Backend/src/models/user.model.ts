import { Schema, model, type Document } from "mongoose";

export type UserRole = "student" | "teacher" | "admin";
export type TeacherStatus = "none" | "pending" | "approved" | "banned";

export interface ITeacherProfile {
  status: TeacherStatus;
  bio?: string;
  appliedAt?: Date;
  approvedAt?: Date;
}

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  roles: UserRole[];
  teacherProfile: ITeacherProfile;
  createdAt: Date;
  updatedAt: Date;
}

const teacherProfileSchema = new Schema<ITeacherProfile>(
  {
    status: {
      type: String,
      enum: ["none", "pending", "approved", "banned"],
      default: "none",
    },
    bio: { type: String, trim: true },
    appliedAt: { type: Date },
    approvedAt: { type: Date },
  },
  { _id: false },
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    roles: {
      type: [String],
      enum: ["student", "teacher", "admin"],
      default: ["student"],
    },
    teacherProfile: {
      type: teacherProfileSchema,
      default: () => ({ status: "none" }),
    },
  },
  { timestamps: true },
);

export const User = model<IUser>("User", userSchema);
