import mongoose from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { assertApprovedTeacher, type TokenPayload } from "../middleware/auth.js";
import {
  Course,
  type CourseStatus,
  type ICourse,
  type ILesson,
  type IModule,
} from "../models/course.model.js";
import { Enrollment } from "../models/enrollment.model.js";

export interface CourseInputDTO {
  title: string;
  description: string;
  thumbnailUrl?: string;
  pricing?: {
    oneTimePriceCents?: number | null;
    monthlyPriceCents?: number | null;
  };
  modules?: Array<{
    title: string;
    order: number;
    lessons: Array<{
      title: string;
      description?: string;
      videoUrl?: string;
      videoPublicId?: string;
      durationSeconds?: number;
      isFreePreview?: boolean;
      order: number;
    }>;
  }>;
}

function assertValidObjectId(id: string, label = "course"): void {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, `Invalid ${label} ID`);
  }
}

function normalizePriceCents(
  value: number | null | undefined,
  label: string,
): number | null {
  if (value === undefined || value === null) return null;
  if (!Number.isFinite(value) || value < 0) {
    throw new AppError(400, `${label} must be a non-negative amount in cents`);
  }
  return Math.round(value);
}

function assertCourseOwnership(course: ICourse, teacherId: string): void {
  if (course.teacherId.toString() !== teacherId) {
    throw new AppError(403, "Forbidden: you do not own this course");
  }
}

function sanitizeCourseForViewer(
  course: ICourse,
  hasFullAccess: boolean,
  includePrivate: boolean,
) {
  const plain = course.toObject();
  return {
    ...plain,
    modules: plain.modules.map((mod: IModule) => ({
      ...mod,
      lessons: mod.lessons.map((lesson: ILesson) => {
        const unlocked = hasFullAccess || lesson.isFreePreview;
        return {
          _id: lesson._id,
          title: lesson.title,
          description: lesson.description,
          durationSeconds: lesson.durationSeconds,
          isFreePreview: lesson.isFreePreview,
          order: lesson.order,
          isLocked: !unlocked,
          // NEVER ship a playable URL from the course payload — it would be a
          // permanent, shareable public link. Clients request a short-lived
          // signed URL from /api/playback instead.
          hasVideo: Boolean(lesson.videoPublicId || lesson.videoUrl),
          ...(includePrivate ? { videoPublicId: lesson.videoPublicId } : {}),
        };
      }),
    })),
  };
}

export class CourseService {
  static async listPublicCatalog() {
    const courses = await Course.find({ status: "published" })
      .populate("teacherId", "name")
      .select("title description thumbnailUrl pricing enrolledCount modules teacherId createdAt")
      .sort({ createdAt: -1 });

    return courses.map((course) => {
      const lessonCount = course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
      return {
        _id: course._id,
        title: course.title,
        description: course.description,
        thumbnailUrl: course.thumbnailUrl,
        pricing: course.pricing,
        enrolledCount: course.enrolledCount,
        teacher: course.teacherId,
        lessonCount,
        createdAt: course.createdAt,
      };
    });
  }

  static async getCourseById(courseId: string, viewer?: TokenPayload) {
    assertValidObjectId(courseId);

    const course = await Course.findById(courseId).populate("teacherId", "name");
    if (!course) {
      throw new AppError(404, "Course not found");
    }

    const teacher = course.teacherId as unknown as { _id: mongoose.Types.ObjectId } | null;
    const isOwner = Boolean(viewer && teacher && teacher._id.toString() === viewer.id);
    const isAdmin = Boolean(viewer && viewer.roles.includes("admin"));
    const isEnrolled = viewer
      ? Boolean(
          await Enrollment.exists({
            studentId: viewer.id,
            courseId: course._id,
            status: "active",
          }),
        )
      : false;
    const hasFullAccess = isOwner || isAdmin || isEnrolled;

    if (course.status === "draft" && !isOwner && !isAdmin) {
      throw new AppError(404, "Course not found");
    }
    if (course.status === "archived" && !hasFullAccess) {
      throw new AppError(403, "This course is archived and no longer accepting new students");
    }

    return sanitizeCourseForViewer(course, hasFullAccess, isOwner || isAdmin);
  }

  static async listTeacherCourses(teacherId: string) {
    return Course.find({ teacherId }).sort({ updatedAt: -1 });
  }

  static async createCourse(teacherId: string, dto: CourseInputDTO) {
    return Course.create({
      teacherId,
      title: dto.title,
      description: dto.description,
      thumbnailUrl: dto.thumbnailUrl,
      status: "draft",
      pricing: {
        oneTimePriceCents: normalizePriceCents(
          dto.pricing?.oneTimePriceCents,
          "oneTimePriceCents",
        ),
        monthlyPriceCents: normalizePriceCents(
          dto.pricing?.monthlyPriceCents,
          "monthlyPriceCents",
        ),
        currency: "usd",
      },
      modules: dto.modules ?? [],
    });
  }

  static async updateCourse(courseId: string, teacherId: string, dto: Partial<CourseInputDTO>) {
    assertValidObjectId(courseId);
    const course = await Course.findById(courseId);
    if (!course) {
      throw new AppError(404, "Course not found");
    }
    assertCourseOwnership(course, teacherId);

    if (dto.title !== undefined) course.title = dto.title;
    if (dto.description !== undefined) course.description = dto.description;
    if (dto.thumbnailUrl !== undefined) course.thumbnailUrl = dto.thumbnailUrl;
    if (dto.modules !== undefined) course.modules = dto.modules as ICourse["modules"];
    if (dto.pricing) {
      if (dto.pricing.oneTimePriceCents !== undefined) {
        course.pricing.oneTimePriceCents = normalizePriceCents(
          dto.pricing.oneTimePriceCents,
          "oneTimePriceCents",
        );
      }
      if (dto.pricing.monthlyPriceCents !== undefined) {
        course.pricing.monthlyPriceCents = normalizePriceCents(
          dto.pricing.monthlyPriceCents,
          "monthlyPriceCents",
        );
      }
    }

    await course.save();
    return course;
  }

  static async updateCourseStatus(
    courseId: string,
    requester: TokenPayload,
    nextStatus: CourseStatus,
  ) {
    assertValidObjectId(courseId);
    const course = await Course.findById(courseId);
    if (!course) {
      throw new AppError(404, "Course not found");
    }

    const isAdmin = requester.roles.includes("admin");
    if (!isAdmin) {
      assertCourseOwnership(course, requester.id);
      await assertApprovedTeacher(requester.id);
    }

    if (nextStatus === "published") {
      const allLessons = course.modules.flatMap((m) => m.lessons);
      const hasPrice =
        (course.pricing.oneTimePriceCents ?? 0) > 0 ||
        (course.pricing.monthlyPriceCents ?? 0) > 0;

      if (allLessons.length === 0) {
        throw new AppError(400, "Add at least one lesson before publishing");
      }
      if (!allLessons.some((lesson) => lesson.videoPublicId || lesson.videoUrl)) {
        throw new AppError(
          400,
          "Upload a video for at least one lesson before publishing",
        );
      }
      if (!hasPrice) {
        throw new AppError(
          400,
          "Set a one-time or monthly price before publishing",
        );
      }
    }

    course.status = nextStatus;
    await course.save();
    return course;
  }

  static async deleteCourse(courseId: string, teacherId: string): Promise<void> {
    assertValidObjectId(courseId);
    const course = await Course.findById(courseId);
    if (!course) {
      throw new AppError(404, "Course not found");
    }
    assertCourseOwnership(course, teacherId);

    if (course.enrolledCount > 0) {
      throw new AppError(
        400,
        "Cannot delete a course with enrolled students. Archive it instead.",
      );
    }

    await course.deleteOne();
  }
}
