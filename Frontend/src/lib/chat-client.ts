export type ChatMode = "chat" | "agent";

export interface ToolStep {
  type: "reasoning" | "tool_call" | "tool_result";
  content?: string;
  toolCall?: { name: string; arguments: unknown };
  result?: string;
}

export interface ChatMessage {
  _id: string;
  role: "user" | "assistant" | "system";
  content: string;
  mode?: ChatMode;
  toolSteps?: ToolStep[];
  createdAt: string;
}

export interface ChatSession {
  _id: string;
  /** Null for general (course-less) chats. */
  courseId: string | null;
  userId: string;
  title: string;
  mode: ChatMode;
  createdAt: string;
  updatedAt: string;
}

export interface AccessibleCourse {
  _id: string;
  title: string;
  status: string;
}

export interface RecentSession {
  _id: string;
  title: string;
  mode: ChatMode;
  updatedAt: string;
  /** Number of stored messages; empty sessions are not shown in the drawer. */
  messageCount?: number;
  /** Populated course, or null if the course was deleted. */
  courseId: { _id: string; title: string } | null;
}

export interface StoredFile {
  _id: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
}

export interface UploadSignature {
  signature: string;
  timestamp: number;
  folder: string;
  cloudName: string;
  apiKey: string;
  resourceType: string;
}

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const TEXT_EXTENSIONS = [".txt", ".md", ".markdown", ".csv", ".json", ".log", ".yml", ".yaml"];

/**
 * Reads small plain-text attachments in the browser so the tutor gets real
 * content. PDFs/DOCX need a server-side extractor, which is not wired in yet.
 */
export async function readTextFile(file: File): Promise<string | null> {
  const name = file.name.toLowerCase();
  const looksLikeText =
    file.type.startsWith("text/") ||
    file.type === "application/json" ||
    TEXT_EXTENSIONS.some((extension) => name.endsWith(extension));
  if (!looksLikeText || file.size > 1024 * 1024) return null;

  try {
    const text = await file.text();
    return text.slice(0, 20_000);
  } catch {
    return null;
  }
}

/** Uploads a chat attachment directly to Cloudinary with a server-signed ticket. */export async function uploadToCloudinary(
  file: File,
  signature: UploadSignature,
): Promise<{ url: string; publicId: string }> {
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", signature.apiKey);
  form.append("timestamp", String(signature.timestamp));
  form.append("signature", signature.signature);
  form.append("folder", signature.folder);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${signature.cloudName}/${signature.resourceType}/upload`,
    { method: "POST", body: form },
  );
  const data = (await res.json().catch(() => ({}))) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.secure_url || !data.public_id) {
    throw new Error(data.error?.message ?? "Upload failed");
  }
  return { url: data.secure_url, publicId: data.public_id };
}
