import { Router } from "express";
import { AdminController } from "../controllers/admin.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const adminRouter = Router();

// Protect every route in this router: must have valid JWT AND "admin" role.
adminRouter.use(requireAuth, requireRole(["admin"]));

adminRouter.get("/teachers", AdminController.listTeachers);
adminRouter.patch("/teachers/:id/status", AdminController.updateTeacherStatus);
adminRouter.get("/stats", AdminController.getStats);
