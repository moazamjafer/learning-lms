import { Router } from "express";
import { CourseController } from "../controllers/course.controller.js";
import { optionalAuth, requireApprovedTeacher, requireAuth } from "../middleware/auth.js";

export const courseRouter = Router();

// Public catalog & Teacher personal list ("/mine" MUST stay above "/:id").
courseRouter.get("/", CourseController.listPublic);
courseRouter.get("/mine", requireAuth, requireApprovedTeacher, CourseController.listMine);
courseRouter.get("/:id", optionalAuth, CourseController.getOne);

// Approved Teacher authoring & lifecycle endpoints.
courseRouter.post("/", requireAuth, requireApprovedTeacher, CourseController.create);
courseRouter.patch("/:id", requireAuth, requireApprovedTeacher, CourseController.update);
courseRouter.patch("/:id/status", requireAuth, CourseController.updateStatus);
courseRouter.delete("/:id", requireAuth, requireApprovedTeacher, CourseController.remove);
