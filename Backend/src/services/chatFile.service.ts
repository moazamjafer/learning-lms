import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { ChatSession } from "../models/chatSession.model.js";
import { ChatFile, type IChatFileDocument } from "../models/chatFile.model.js";

const MAX_FILE_BYTES = 25 * 1024 * 1024;

function configureCloudinary(): void {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(500, "Cloudinary environment variables are not configured");
  }
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
}

function assertObjectId(id: string, label: string): void {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, `Invalid ${label} ID`);
  }
}

/** Confirms the session exists and belongs to the requesting user. */
export async function assertSessionOwner(sessionId: string, userId: string): Promise<void> {
  assertObjectId(sessionId, "session");
  const session = await ChatSession.findById(sessionId).select("userId");
  if (!session) {
    throw new AppError(404, "Chat session not found");
  }
  if (session.userId.toString() !== userId) {
    throw new AppError(403, "Forbidden: not your session");
  }
}

/** Signed Cloudinary ticket for a direct browser upload of a chat attachment. */
export function createUploadSignature(userId: string, sessionId: string): {
  signature: string;
  timestamp: number;
  folder: string;
  cloudName: string;
  apiKey: string;
  resourceType: "auto";
} {
  configureCloudinary();

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `lms-chat/${userId}/${sessionId}`;
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    env.cloudinary.apiSecret,
  );

  return {
    signature,
    timestamp,
    folder,
    cloudName: env.cloudinary.cloudName,
    apiKey: env.cloudinary.apiKey,
    resourceType: "auto",
  };
}

export async function listFilesForSession(sessionId: string): Promise<IChatFileDocument[]> {
  return ChatFile.find({ sessionId }).select("-extractedText").sort({ uploadedAt: -1 });
}

export async function saveFileRecord({
  sessionId,
  userId,
  originalName,
  mimeType,
  size,
  url,
  publicId,
  extractedText,
}: {
  sessionId: string;
  userId: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  publicId: string;
  extractedText?: string | null;
}): Promise<IChatFileDocument> {
  assertObjectId(sessionId, "session");
  assertObjectId(userId, "user");

  if (!originalName?.trim() || !mimeType?.trim()) {
    throw new AppError(400, "originalName and mimeType are required");
  }
  if (!Number.isFinite(size) || size < 0 || size > MAX_FILE_BYTES) {
    throw new AppError(400, "File size must be between 0 and 25 MB");
  }

  // Only accept assets that were uploaded into this user's/session's own folder.
  const expectedPrefix = `lms-chat/${userId}/${sessionId}/`;
  if (!publicId.startsWith(expectedPrefix) || publicId.includes("..")) {
    throw new AppError(403, "Forbidden: invalid file location");
  }
  if (!/^https:\/\/res\.cloudinary\.com\//.test(url)) {
    throw new AppError(400, "url must be a Cloudinary asset URL");
  }

  return ChatFile.findOneAndUpdate(
    { sessionId, publicId },
    {
      $setOnInsert: {
        sessionId,
        userId,
        originalName: originalName.trim(),
        mimeType: mimeType.trim(),
        size,
        url,
        publicId,
        uploadedAt: new Date(),
        extractedText:
          typeof extractedText === "string" && extractedText.trim()
            ? extractedText.slice(0, 20_000)
            : null,
      },
    },
    { upsert: true, new: true },
  );
}

/** Loads the requested files, ensuring each one belongs to this session. */
export async function getFilesForContext(
  sessionId: string,
  fileIds: string[],
): Promise<IChatFileDocument[]> {
  if (fileIds.length === 0) return [];
  const validIds = fileIds.filter((id) => mongoose.isValidObjectId(id));
  if (validIds.length === 0) return [];

  return ChatFile.find({ _id: { $in: validIds }, sessionId });
}
