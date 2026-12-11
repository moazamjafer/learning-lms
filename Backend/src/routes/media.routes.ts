import { Router } from "express";
import { MediaController } from "../controllers/media.controller.js";
import { requireApprovedTeacher, requireAuth } from "../middleware/auth.js";

export const mediaRouter = Router();

mediaRouter.use(requireAuth, requireApprovedTeacher);

mediaRouter.post("/upload-signature", MediaController.uploadSignature);
mediaRouter.post("/image-upload-signature", MediaController.imageUploadSignature);
mediaRouter.delete("/video", MediaController.deleteVideo);
