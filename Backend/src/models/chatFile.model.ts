import { Schema, Types, model, type Document } from "mongoose";

export interface IChatFile {
  sessionId: Types.ObjectId;
  userId: Types.ObjectId;
  originalName: string;
  mimeType: string;
  size: number;
  url: string; // Cloudinary URL
  publicId: string;
  uploadedAt: Date;
  extractedText?: string; // extracted text for LLM context
}

export interface IChatFileDocument extends Document {
  sessionId: Types.ObjectId;
  userId: Types.ObjectId;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  publicId: string;
  uploadedAt: Date;
  extractedText?: string;
}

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

export const ChatFile = model<IChatFileDocument>("ChatFile", chatFileSchema);