import { Router } from "express";
import { ChatController } from "../controllers/chat.controller.js";
import { ChatFileController } from "../controllers/chatFile.controller.js";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";
import { rateLimit } from "../middleware/rateLimit.js";

export const chatRouter = Router();

// All chat routes require a logged-in user.
chatRouter.use(requireAuth);

// Hard cost guard: one model call per send (plus up to LLM_MAX_AGENT_STEPS per
// agent turn), so limit how often a single user can trigger them.
const messageLimiter = rateLimit({
  windowMs: 60_000,
  max: env.llm.requestsPerMinute,
  keyPrefix: "chat-msg",
});

chatRouter.post("/sessions", ChatController.createSession);
chatRouter.get("/courses", ChatController.listCourses);
// Cross-course conversation list — must stay above "/sessions/:courseId".
chatRouter.get("/sessions", ChatController.listAllSessions);
// General (course-less) conversations — must also stay above "/sessions/:courseId".
chatRouter.get("/sessions/general", ChatController.listGeneralSessions);
chatRouter.get("/sessions/:courseId", ChatController.listSessions);
chatRouter.get("/sessions/:sessionId/messages", ChatController.getMessages);
chatRouter.post("/sessions/:sessionId/messages", messageLimiter, ChatController.sendMessage);
chatRouter.delete("/sessions/:sessionId", ChatController.deleteSession);

// === FILE UPLOAD ENDPOINTS ===
// Generate upload signature for a file (frontend performs the actual upload)
chatRouter.post(
  "/sessions/:sessionId/files/signature",
  ChatFileController.uploadSignature,
);
// List files uploaded to a session
chatRouter.get("/sessions/:sessionId/files", ChatFileController.listFiles);
// Save a file record after frontend upload completes
chatRouter.post("/sessions/:sessionId/files", ChatFileController.saveFileRecord);