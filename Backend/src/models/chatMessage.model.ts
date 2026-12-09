import { Schema, Types, model, type Document } from "mongoose";
import type { ChatMode } from "./chatSession.model.js";

export type MessageRole = "user" | "assistant" | "system";

export interface IChatMessage extends Document {
  sessionId: Types.ObjectId;
  userId: Types.ObjectId;
  role: MessageRole;
  content: string;
  mode?: ChatMode;
  toolSteps?: unknown[];
  createdAt: Date;
}

const chatMessageSchema = new Schema<IChatMessage>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "ChatSession", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["user", "assistant", "system"], required: true },
    content: { type: String, required: true },
    mode: { type: String, enum: ["chat", "agent"] },
    toolSteps: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
);

export const ChatMessage = model<IChatMessage>("ChatMessage", chatMessageSchema);