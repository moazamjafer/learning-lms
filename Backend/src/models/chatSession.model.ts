import { Schema, Types, model, type Document } from "mongoose";

export type ChatMode = "chat" | "agent";

export interface IChatSession extends Document {
  /** Null for general chats that are not tied to any course. */
  courseId: Types.ObjectId | null;
  userId: Types.ObjectId;
  title: string;
  mode: ChatMode;
  createdAt: Date;
  updatedAt: Date;
}

const chatSessionSchema = new Schema<IChatSession>(
  {
    courseId: {
      type: Schema.Types.ObjectId,
      ref: "Course",
      required: false,
      default: null,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    mode: { type: String, enum: ["chat", "agent"], default: "chat" },
  },
  { timestamps: true },
);

export const ChatSession = model<IChatSession>("ChatSession", chatSessionSchema);