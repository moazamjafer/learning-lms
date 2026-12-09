import { Router } from "express";
import { ChatController } from "../controllers/chat.controller.js";
import { requireAuth } from "../middleware/auth.js";

export const chatRouter = Router();

// All chat routes require a logged-in user.
chatRouter.use(requireAuth);

chatRouter.post("/sessions", ChatController.createSession);
chatRouter.get("/sessions/:courseId", ChatController.listSessions);
chatRouter.get("/sessions/:sessionId/messages", ChatController.getMessages);
chatRouter.post("/sessions/:sessionId/messages", ChatController.sendMessage);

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