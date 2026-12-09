import { ChatFile } from "../models/chatFile.model.js";
import { Course } from "../models/course.model.js";
import { AppError } from "../middleware/errorHandler.js";
import { Cloudinary } from "cloudinary";

const cloudinary = new Cloudinary({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**
 * Upload a file to Cloudinary (signed direct upload from frontend).
 * The frontend generates an upload signature via /api/chat/sessions/:sessionId/files (POST).
 * After upload, the backend extracts text and associates the file with the session.
 */
export async function uploadFileToCloudinary(
  file: File,
  folder: string,
  sessionId: string,
  userId: string
): Promise<{
  url: string;
  publicId: string;
  extractedText?: string;
}> {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = await cloudinary.utils.api_sign_request(
    { timestamp, folder, resource_type: "raw" },
    process.env.CLOUDINARY_API_SECRET!
  );

  // The actual upload happens in the browser using the signature.
  // Here we return the upload info; the frontend will perform the actual upload.
  // After the frontend uploads, we call extractTextFromCloudinary to get the text.

  // For now, return the Cloudinary URL pattern.
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME ?? "";
  const url = `https://res.cloudinary.com/${cloudName}/image/upload/${signature.signature}/${timestamp}_${file.name.replace(
    /\s+/g,
    "_"
  )}`;

  // Try to extract text if it's a PDF or image (we'll use a simple approach:
  // store the URL and mark it. Full OCR would be a separate service.)
  return {
    url,
    publicId: signature.signature,
    extractedText: undefined, // Full extraction is a separate service
  };
}

/**
 * Extract text from a Cloudinary-stored file.
 * In a real implementation, this would call an OCR service or a PDF text extractor.
 * For now, we just mark the file and return a placeholder.
 */
export async function extractTextFromFile(
  publicId: string,
  mimeType: string
): Promise<string | null> {
  // TODO: Integrate with a PDF text extractor (e.g., pdf-parse, Tesseract OCR)
  // For now, return null and store the file for the user to reference.
  return null;
}

/**
 * List all files uploaded to a chat session.
 */
export async function listFilesForSession(sessionId: string): Promise<
  (IChatFileDocument & { extractedText?: string })[]
> {
  return ChatFile.find({ sessionId }).sort({ uploadedAt: -1 });
}

/**
 * Save an uploaded file record to the database.
 */
export async function saveFileRecord({
  sessionId,
  userId,
  originalName,
  mimeType,
  size,
  url,
  publicId,
}: {
  sessionId: string;
  userId: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  publicId: string;
}): Promise<IChatFileDocument> {
  const existing = await ChatFile.findOne({ sessionId, publicId });
  if (existing) return existing;

  const file = ChatFile.create({
    sessionId: new Types.ObjectId(sessionId),
    userId: new Types.ObjectId(userId),
    originalName,
    mimeType,
    size,
    url,
    publicId,
  });
  return file;
}