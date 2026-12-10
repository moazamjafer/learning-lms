import mongoose from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import type { TokenPayload } from "../middleware/auth.js";
import { Course } from "../models/course.model.js";
import { Enrollment } from "../models/enrollment.model.js";
import { MediaService } from "./media.service.js";

/**
 * A URL is only safe to hand out directly if it is NOT a Cloudinary asset from
 * our own cloud. Legacy lessons stored a public Cloudinary `upload` URL — that is
 * exactly the leak we are closing, so it must never be re-served.
 */
function isLeakyCloudinaryUploadUrl(url: string): boolean {
  return /res\.cloudinary\.com\/[^/]+\/(video|image)\/upload\//i.test(url);
}

export class PlaybackService {
  /**
   * Authorises a lesson playback request and returns a playable URL.
   * Entitlement mirrors CourseService.getCourseById: owner, admin, active
   * enrollment, or a free-preview lesson on a published course.
   */
  static async getLessonPlaybackUrl(
    viewer: TokenPayload,
    courseId: string,
    lessonId: string,
  ): Promise<{ url: string; expiresAt: Date | null }> {
    if (!mongoose.isValidObjectId(courseId) || !mongoose.isValidObjectId(lessonId)) {
      throw new AppError(400, "Invalid course or lesson ID");
    }

    const course = await Course.findById(courseId).select("teacherId status modules");
    if (!course) {
      throw new AppError(404, "Course not found");
    }

    const lesson = course.modules
      .flatMap((mod) => mod.lessons)
      .find((item) => item._id.toString() === lessonId);
    if (!lesson) {
      throw new AppError(404, "Lesson not found");
    }
    if (!lesson.videoPublicId && !lesson.videoUrl) {
      throw new AppError(404, "This lesson has no video");
    }

    const isOwner = course.teacherId.toString() === viewer.id;
    const isAdmin = viewer.roles.includes("admin");
    const isStaff = isOwner || isAdmin;

    if (course.status === "draft" && !isStaff) {
      throw new AppError(404, "Course not found");
    }

    let entitled = isStaff;
    if (!entitled) {
      entitled = Boolean(
        await Enrollment.exists({
          studentId: viewer.id,
          courseId: course._id,
          status: "active",
        }),
      );
    }
    if (!entitled) {
      // Free previews still require a logged-in user but no purchase.
      if (!lesson.isFreePreview) {
        throw new AppError(403, "Enrolment required to watch this lesson");
      }
      if (course.status === "archived") {
        throw new AppError(403, "This course is archived and no longer available");
      }
      entitled = true;
    }

    if (!entitled) {
      throw new AppError(403, "Forbidden");
    }

    if (lesson.videoPublicId) {
      return MediaService.getSignedPlaybackUrl(lesson.videoPublicId);
    }

    // Legacy: no Cloudinary asset id on file.
    if (lesson.videoUrl && !isLeakyCloudinaryUploadUrl(lesson.videoUrl)) {
      // An external/demo URL (not our IP) — safe to return directly.
      return { url: lesson.videoUrl, expiresAt: null };
    }

    throw new AppError(409, "This lesson's video needs to be re-uploaded by the teacher.");
  }
}
