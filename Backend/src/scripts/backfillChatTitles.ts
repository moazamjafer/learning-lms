import mongoose from "mongoose";
import { connectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { ChatMessage } from "../models/chatMessage.model.js";
import { ChatSession } from "../models/chatSession.model.js";

/**
 * Renames legacy sessions that all share the placeholder title
 * "Lern chat — <course>" to the first thing the learner actually asked.
 * Only titles are touched; messages are never modified or deleted.
 */
function deriveTitle(content: string): string {
  const cleaned = content.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New chat";
  return cleaned.length > 60 ? `${cleaned.slice(0, 57)}…` : cleaned;
}

async function backfillChatTitles(): Promise<void> {
  if (!env.mongodbUri) {
    throw new Error("MONGODB_URI is missing in Backend/.env");
  }
  await connectDatabase(env.mongodbUri);

  const legacy = await ChatSession.find({ title: /^Lern chat — / });
  console.log(`[backfill] Found ${legacy.length} legacy-titled session(s)`);

  let renamed = 0;
  for (const session of legacy) {
    const firstUserMessage = await ChatMessage.findOne({
      sessionId: session._id,
      role: "user",
    }).sort({ createdAt: 1 });

    if (!firstUserMessage) {
      // No messages: keep a neutral placeholder instead of a duplicate course name.
      session.title = "New chat";
    } else {
      session.title = deriveTitle(firstUserMessage.content);
    }
    await session.save();
    renamed += 1;
    console.log(`[backfill] ${session._id} -> "${session.title}"`);
  }

  console.log(`[backfill] Renamed ${renamed} session(s)`);
  await mongoose.disconnect();
}

backfillChatTitles().catch((err) => {
  console.error("[backfill] Failed:", err);
  process.exit(1);
});
