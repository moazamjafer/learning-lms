import mongoose from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { Course, type ICourse, type ILesson, type IModule } from "../models/course.model.js";
import { Enrollment } from "../models/enrollment.model.js";
import { Progress, type IProgress } from "../models/progress.model.js";

function extractValidLessonIds(course: Pick<ICourse, "modules">): Set<string> {
  const ids = new Set<string>();
  for (const mod of course.modules as IModule[]) {
    for (const lesson of mod.lessons as ILesson[]) {
      ids.add(lesson._id.toString());
    }
  }
  return ids;
}

function computeStats(
  completedLessonIds: mongoose.Types.ObjectId[] | undefined,
  validLessonIds: Set<string>,
) {
  const totalLessons = validLessonIds.size;
  const completed = new Set(
    (completedLessonIds ?? [])
      .map((id) => id.toString())
      .filter((id) => validLessonIds.has(id)),
  );
  const completedCount = completed.size;
  const completionPercent =
    totalLessons === 0 ? 0 : Math.round((completedCount / totalLessons) * 100);
  return { completedCount, totalLessons, completionPercent };
}

export class ProgressService {
  static async setLessonCompletion(
    studentId: string,
    courseId: string,
    lessonId: string,
    completed: boolean,
  ) {
    if (!mongoose.isValidObjectId(courseId) || !mongoose.isValidObjectId(lessonId)) {
      throw new AppError(400, "Invalid course or lesson ID");
    }

    const isEnrolled = await Enrollment.exists({
      studentId,
      courseId,
      status: "active",
    });
    if (!isEnrolled) {
      throw new AppError(403, "Active enrollment required to track lesson progress");
    }

    const course = await Course.findById(courseId).select("modules");
    if (!course) {
      throw new AppError(404, "Course not found");
    }

    const validLessonIds = extractValidLessonIds(course);
    if (!validLessonIds.has(lessonId)) {
      throw new AppError(404, "Lesson not found in this course");
    }

    const lessonObjId = new mongoose.Types.ObjectId(lessonId);
    const updateOp = completed
      ? { $addToSet: { completedLessonIds: lessonObjId } }
      : { $pull: { completedLessonIds: lessonObjId } };

    const progress = await Progress.findOneAndUpdate(
      { studentId, courseId },
      {
        ...updateOp,
        $set: { lastLessonId: lessonObjId, lastActivityAt: new Date() },
      },
      { upsert: true, new: true },
    );

    const stats = computeStats(progress.completedLessonIds, validLessonIds);
    return {
      courseId,
      lessonId,
      completed,
      lastLessonId: progress.lastLessonId,
      lastActivityAt: progress.lastActivityAt,
      ...stats,
    };
  }

  static async getStudentSummary(studentId: string) {
    const [enrollments, progressDocs] = await Promise.all([
      Enrollment.find({ studentId, status: "active" }).populate("courseId", "title modules status"),
      Progress.find({ studentId }),
    ]);

    const progressMap = new Map<string, IProgress>(
      progressDocs.map((p) => [p.courseId.toString(), p]),
    );

    const courses = enrollments
      .filter((e) => Boolean(e.courseId))
      .map((enrollment) => {
        const course = enrollment.courseId as unknown as ICourse;
        const validIds = extractValidLessonIds(course);
        const progress = progressMap.get(course._id.toString());
        const stats = computeStats(progress?.completedLessonIds, validIds);
        return {
          courseId: course._id,
          title: course.title,
          status: course.status,
          completedLessonIds: (progress?.completedLessonIds ?? []).map((id) => id.toString()),
          lastLessonId: progress?.lastLessonId ?? null,
          lastActivityAt: progress?.lastActivityAt ?? null,
          ...stats,
        };
      });

    const totalCourses = courses.length;
    const completedCourses = courses.filter((c) => c.totalLessons > 0 && c.completionPercent === 100).length;
    const overallCompletionPercent =
      totalCourses === 0
        ? 0
        : Math.round(courses.reduce((sum, c) => sum + c.completionPercent, 0) / totalCourses);

    return {
      overall: { totalCourses, completedCourses, overallCompletionPercent },
      courses,
    };
  }

  static async getTeacherCourseAnalytics(teacherId: string, courseId: string) {
    if (!mongoose.isValidObjectId(courseId)) {
      throw new AppError(400, "Invalid course ID");
    }

    const course = await Course.findById(courseId).select("teacherId title modules");
    if (!course) {
      throw new AppError(404, "Course not found");
    }
    if (course.teacherId.toString() !== teacherId) {
      throw new AppError(403, "Forbidden: you do not own this course");
    }

    const validIds = extractValidLessonIds(course);
    const [enrollments, progressDocs] = await Promise.all([
      Enrollment.find({ courseId, status: "active" }).populate("studentId", "name email"),
      Progress.find({ courseId }),
    ]);

    const progressMap = new Map<string, IProgress>(
      progressDocs.map((p) => [p.studentId.toString(), p]),
    );

    const students = enrollments
      .filter((enrollment) => Boolean(enrollment.studentId))
      .map((enrollment) => {
        const student = enrollment.studentId as unknown as {
          _id: mongoose.Types.ObjectId;
          name: string;
          email: string;
        };
        const progress = progressMap.get(student._id.toString());
        const stats = computeStats(progress?.completedLessonIds, validIds);
        return {
          studentId: student._id,
          name: student.name,
          email: student.email,
          enrolledAt: enrollment.createdAt,
          lastActivityAt: progress?.lastActivityAt ?? null,
          ...stats,
        };
      });

    const averageCompletionPercent =
      students.length === 0
        ? 0
        : Math.round(students.reduce((sum, s) => sum + s.completionPercent, 0) / students.length);

    return {
      courseId: course._id,
      title: course.title,
      totalLessons: validIds.size,
      totalStudents: students.length,
      averageCompletionPercent,
      students,
    };
  }

  static async getTeacherOverview(teacherId: string) {
    const courses = await Course.find({ teacherId }).select("title status modules enrolledCount");
    const analytics = await Promise.all(
      courses.map((c) => this.getTeacherCourseAnalytics(teacherId, c._id.toString())),
    );

    const totalEnrollments = analytics.reduce((sum, c) => sum + c.totalStudents, 0);
    const overallAverageCompletionPercent =
      analytics.length === 0
        ? 0
        : Math.round(
            analytics.reduce((sum, c) => sum + c.averageCompletionPercent, 0) / analytics.length,
          );

    return {
      overall: {
        totalCourses: courses.length,
        totalActiveStudents: totalEnrollments,
        overallAverageCompletionPercent,
      },
      courses: analytics.map(({ students: _students, ...summary }) => summary),
    };
  }
}
