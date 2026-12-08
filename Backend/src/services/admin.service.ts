import mongoose from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { Course } from "../models/course.model.js";
import { User, type TeacherStatus } from "../models/user.model.js";

export type ManageableTeacherStatus = Extract<TeacherStatus, "approved" | "banned">;

export class AdminService {
  static async listTeachers(statusFilter?: TeacherStatus) {
    const query: Record<string, unknown> = { roles: "teacher" };
    if (statusFilter && statusFilter !== "none") {
      query["teacherProfile.status"] = statusFilter;
    }

    return User.find(query)
      .select("-passwordHash")
      .sort({ createdAt: -1 });
  }

  static async updateTeacherStatus(
    teacherId: string,
    status: ManageableTeacherStatus,
    actingAdminId: string,
  ) {
    if (!mongoose.isValidObjectId(teacherId)) {
      throw new AppError(400, "Invalid teacher ID");
    }
    if (teacherId === actingAdminId && status === "banned") {
      throw new AppError(400, "Admin cannot ban their own account");
    }

    const user = await User.findById(teacherId).select("-passwordHash");
    if (!user || !user.roles.includes("teacher")) {
      throw new AppError(404, "Teacher account not found");
    }

    user.teacherProfile.status = status;
    if (status === "approved" && !user.teacherProfile.approvedAt) {
      user.teacherProfile.approvedAt = new Date();
    }

    await user.save();

    if (status === "banned") {
      // Stop new sales while preserving access for already-enrolled students (DEC-007).
      await Course.updateMany(
        { teacherId: user._id, status: "published" },
        { status: "archived" },
      );
    }

    return user;
  }

  static async getPlatformStats() {
    const [totalUsers, totalStudents, pendingTeachers, approvedTeachers, bannedTeachers] =
      await Promise.all([
        User.countDocuments(),
        User.countDocuments({ roles: "student" }),
        User.countDocuments({ roles: "teacher", "teacherProfile.status": "pending" }),
        User.countDocuments({ roles: "teacher", "teacherProfile.status": "approved" }),
        User.countDocuments({ roles: "teacher", "teacherProfile.status": "banned" }),
      ]);

    return {
      totalUsers,
      totalStudents,
      teachers: {
        pending: pendingTeachers,
        approved: approvedTeachers,
        banned: bannedTeachers,
      },
    };
  }
}
