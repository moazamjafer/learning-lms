"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import NewCourseDialog from "@/components/studio/NewCourseDialog";
import { useAuth } from "@/context/auth-context";
import { apiFetch } from "@/lib/api";
import {
  formatMoney,
  type CourseDetail,
  type LedgerEntryItem,
  type TeacherAnalyticsOverview,
} from "@/lib/types";

export default function TeacherStudioPage() {
  const { teacherStatus } = useAuth();
  const router = useRouter();

  const [courses, setCourses] = useState<CourseDetail[]>([]);
  const [overview, setOverview] = useState<TeacherAnalyticsOverview | null>(null);
  const [earnings, setEarnings] = useState<{
    summary: { netTeacherShareCents: number; pendingPayoutCents: number };
    entries: LedgerEntryItem[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  const loadTeacherData = useCallback(async () => {
    if (teacherStatus !== "approved") {
      setLoading(false);
      return;
    }
    try {
      const [cRes, oRes, eRes] = await Promise.all([
        apiFetch<{ courses: CourseDetail[] }>("/courses/mine"),
        apiFetch<TeacherAnalyticsOverview>("/progress/teacher/overview"),
        apiFetch<{
          summary: { netTeacherShareCents: number; pendingPayoutCents: number };
          entries: LedgerEntryItem[];
        }>("/payments/teacher/earnings"),
      ]);
      setCourses(cRes.courses);
      setOverview(oRes);
      setEarnings(eRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load studio");
    } finally {
      setLoading(false);
    }
  }, [teacherStatus]);

  useEffect(() => {
    void loadTeacherData();
  }, [loadTeacherData]);

  const metrics = [
    { k: "Courses", v: overview?.overall.totalCourses ?? 0, f: "authored" },
    { k: "Students", v: overview?.overall.totalActiveStudents ?? 0, f: "active" },
    {
      k: "Avg completion",
      v: `${overview?.overall.overallAverageCompletionPercent ?? 0}%`,
      f: "all courses",
    },
    { k: "Earned", v: formatMoney(earnings?.summary.netTeacherShareCents), f: "net share" },
    { k: "Pending", v: formatMoney(earnings?.summary.pendingPayoutCents), f: "to release" },
  ];

  return (
    <RoleGuard role="teacher">
      <main className="container">
        <header className="studio-head">
          <div>
            <div className="eyebrow">Studio</div>
            <h1 style={{ marginTop: "0.65rem" }}>Your courses</h1>
            <p>
              Build lessons, publish when you&apos;re ready, and watch students move through your
              material.
            </p>
          </div>
          {teacherStatus === "approved" && (
            <button className="btn" onClick={() => setDialogOpen(true)}>
              + New course
            </button>
          )}
        </header>

        {teacherStatus === "pending" && (
          <div className="alert" style={{ marginTop: "1.5rem" }}>
            Your teacher account is <strong>pending admin approval</strong>. You can build courses
            now; publishing unlocks once approved.
          </div>
        )}
        {teacherStatus === "banned" && (
          <div className="alert alert-error" style={{ marginTop: "1.5rem" }}>
            Your teacher account is <strong>banned</strong>. Existing students keep access, but
            publishing and uploads are disabled.
          </div>
        )}
        {error && (
          <div className="alert alert-error" style={{ marginTop: "1.5rem" }}>
            {error}
          </div>
        )}

        {teacherStatus === "approved" && (
          <>
            <section className="metric-strip" aria-label="Studio metrics">
              {metrics.map((metric) => (
                <div key={metric.k} className="metric">
                  <span className="k">{metric.k}</span>
                  <span className="v">{metric.v}</span>
                  <span className="f">{metric.f}</span>
                </div>
              ))}
            </section>

            {loading ? (
              <div className="studio-list">
                {[0, 1].map((row) => (
                  <div key={row} className="index-skeleton-row" style={{ height: 92 }} />
                ))}
              </div>
            ) : courses.length === 0 ? (
              <div className="empty-state">
                <h3>No courses yet</h3>
                <p>
                  Your first course is a title, a price, and a few lessons. You can change
                  everything later.
                </p>
                <button className="btn" onClick={() => setDialogOpen(true)}>
                  Create your first course
                </button>
              </div>
            ) : (
              <div className="studio-list">
                {courses.map((course) => {
                  const stats = overview?.courses.find((o) => o.courseId === course._id);
                  const percent = stats?.averageCompletionPercent ?? 0;
                  const lessonCount = course.modules.reduce(
                    (sum, mod) => sum + mod.lessons.length,
                    0,
                  );

                  return (
                    <article key={course._id} className={`studio-course is-${course.status}`}>
                      <div className="studio-course-bar" aria-hidden="true" />
                      <div className="studio-course-body">
                        <div className="studio-course-top">
                          <span className={`status-dot is-${course.status}`}>{course.status}</span>
                          <span className="studio-course-title">{course.title}</span>
                        </div>

                        {course.description && (
                          <span className="studio-course-desc">{course.description}</span>
                        )}

                        <div className="studio-course-meta">
                          <span>
                            <strong>{course.enrolledCount}</strong> enrolled
                          </span>
                          <span>
                            <strong>{lessonCount}</strong> lessons
                          </span>
                          <span>
                            <strong>{formatMoney(course.pricing?.oneTimePriceCents)}</strong>{" "}
                            one-time
                          </span>
                          {course.pricing?.monthlyPriceCents ? (
                            <span>
                              <strong>{formatMoney(course.pricing.monthlyPriceCents)}</strong>/mo
                            </span>
                          ) : null}
                        </div>

                        {lessonCount > 0 && (
                          <div className="progress-track" style={{ maxWidth: 300 }}>
                            <div className="progress-fill" style={{ width: `${percent}%` }} />
                          </div>
                        )}
                      </div>

                      <div className="studio-course-actions">
                        <Link
                          href={`/teacher/courses/${course._id}`}
                          className="btn btn-secondary btn-sm"
                        >
                          Edit
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        <NewCourseDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onCreated={(courseId) => {
            setDialogOpen(false);
            router.push(`/teacher/courses/${courseId}`);
          }}
        />
      </main>
    </RoleGuard>
  );
}
