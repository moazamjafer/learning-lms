import { Schema, Types, model, type Document } from "mongoose";

export interface IChatFile {
  sessionId: Types.ObjectId;
  userId: Types.ObjectId;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  publicId: string;
  uploadedAt: Date;
  /** Extracted text for LLM context (null until an extractor is wired in). */
  extractedText?: string | null;
}

export interface IChatFileDocument extends IChatFile, Document {}

const chatFileSchema = new Schema<IChatFileDocument>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "ChatSession", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 0 },
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
    extractedText: { type: String, default: null },
  },
  { timestamps: true },
);

chatFileSchema.index({ sessionId: 1, publicId: 1 }, { unique: true });

export const ChatFile = model<IChatFileDocument>("ChatFile", chatFileSchema);
