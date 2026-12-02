export type UserRole = "student" | "teacher" | "admin";
export type TeacherStatus = "none" | "pending" | "approved" | "banned";
export type CourseStatus = "draft" | "published" | "archived";

export interface AuthUser {
  id: string;
  _id?: string;
  name: string;
  email: string;
  roles: UserRole[];
  teacherStatus?: TeacherStatus;
  teacherProfile?: {
    status: TeacherStatus;
    bio?: string;
    appliedAt?: string;
    approvedAt?: string;
  };
}

export interface CoursePricing {
  oneTimePriceCents: number | null;
  monthlyPriceCents: number | null;
  currency: "usd";
}

export interface CourseListItem {
  _id: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  pricing: CoursePricing;
  enrolledCount: number;
  lessonCount: number;
  teacher?: { _id: string; name: string };
}

export interface LessonItem {
  _id?: string;
  title: string;
  description?: string;
  videoUrl?: string;
  videoPublicId?: string;
  durationSeconds?: number;
  isFreePreview: boolean;
  isLocked?: boolean;
  order: number;
}

export interface ModuleItem {
  _id?: string;
  title: string;
  order: number;
  lessons: LessonItem[];
}

export interface CourseDetail {
  _id: string;
  teacherId: { _id: string; name: string } | string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  status: CourseStatus;
  pricing: CoursePricing;
  enrolledCount: number;
  modules: ModuleItem[];
}

export interface EnrollmentItem {
  _id: string;
  planType: "one_time" | "monthly";
  status: "active" | "canceled" | "refunded" | "past_due";
  currentPeriodEnd?: string;
  courseId: {
    _id: string;
    title: string;
    description: string;
    status: CourseStatus;
    pricing: CoursePricing;
  };
}

export interface StudentCourseProgress {
  courseId: string;
  title: string;
  status: CourseStatus;
  completedLessonIds: string[];
  completedCount: number;
  totalLessons: number;
  completionPercent: number;
  lastLessonId: string | null;
  lastActivityAt: string | null;
}

export interface StudentProgressSummary {
  overall: {
    totalCourses: number;
    completedCourses: number;
    overallCompletionPercent: number;
  };
  courses: StudentCourseProgress[];
}

export interface TeacherCourseSummary {
  courseId: string;
  title: string;
  totalLessons: number;
  totalStudents: number;
  averageCompletionPercent: number;
}

export interface TeacherAnalyticsOverview {
  overall: {
    totalCourses: number;
    totalActiveStudents: number;
    overallAverageCompletionPercent: number;
  };
  courses: TeacherCourseSummary[];
}

export interface LedgerEntryItem {
  _id: string;
  type: "earning" | "refund_reversal";
  grossCents: number;
  platformFeeCents: number;
  teacherShareCents: number;
  payoutStatus: "pending" | "paid";
  createdAt: string;
  courseId?: { _id: string; title: string };
  teacherId?: { _id: string; name: string; email: string };
}

export function formatMoney(cents?: number | null): string {
  if (!cents) return "$0";
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}
