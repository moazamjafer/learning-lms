"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RoleGuard } from "@/components/RoleGuard";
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

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [oneTimeUsd, setOneTimeUsd] = useState("49");
  const [monthlyUsd, setMonthlyUsd] = useState("15");
  const [error, setError] = useState("");

  const loadTeacherData = useCallback(async () => {
    if (teacherStatus !== "approved") return;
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
    }
  }, [teacherStatus]);

  useEffect(() => {
    void loadTeacherData();
  }, [loadTeacherData]);

  const createCourse = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const oneTime = oneTimeUsd ? Math.round(Number(oneTimeUsd) * 100) : null;
      const monthly = monthlyUsd ? Math.round(Number(monthlyUsd) * 100) : null;
      const res = await apiFetch<{ course: CourseDetail }>("/courses", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          pricing: { oneTimePriceCents: oneTime, monthlyPriceCents: monthly },
        }),
      });
      router.push(`/teacher/courses/${res.course._id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create course");
    }
  };

  return (
    <RoleGuard role="teacher">
      <main className="container">
        <h1>Teacher Studio</h1>

        {teacherStatus === "pending" && (
          <div className="alert mt-2">
            Your Teacher account is <strong>pending Admin approval</strong>. Once approved, you can upload and publish courses directly to Stripe.
          </div>
        )}
        {teacherStatus === "banned" && (
          <div className="alert alert-error mt-2">
            Your Teacher account has been <strong>banned</strong> by Admin. Existing paid Students retain access to their courses, but uploading/publishing is disabled.
          </div>
        )}
        {error && <div className="alert alert-error mt-2">{error}</div>}

        {teacherStatus === "approved" && (
          <>
            <section className="grid grid-4 mt-3">
              <div className="card">
                <span className="muted">My Courses</span>
                <div className="stat-num mt-1">{overview?.overall.totalCourses ?? 0}</div>
              </div>
              <div className="card">
                <span className="muted">Active Students</span>
                <div className="stat-num mt-1">{overview?.overall.totalActiveStudents ?? 0}</div>
              </div>
              <div className="card">
                <span className="muted">Mixed Avg Progress</span>
                <div className="stat-num mt-1">{overview?.overall.overallAverageCompletionPercent ?? 0}%</div>
              </div>
              <div className="card">
                <span className="muted">Pending Payout</span>
                <div className="stat-num mt-1">{formatMoney(earnings?.summary.pendingPayoutCents)}</div>
              </div>
            </section>

            <section className="grid grid-2 mt-3" style={{ alignItems: "start" }}>
              <form onSubmit={createCourse} className="card">
                <h2>Create New Course</h2>
                <div className="field mt-2">
                  <label className="label">Course Title</label>
                  <input className="input" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Full-Stack System Design" />
                </div>
                <div className="field">
                  <label className="label">Description</label>
                  <textarea className="textarea" rows={3} required value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div className="grid grid-2">
                  <div className="field">
                    <label className="label">One-Time Price (USD)</label>
                    <input type="number" min="0" step="1" className="input" value={oneTimeUsd} onChange={(e) => setOneTimeUsd(e.target.value)} />
                  </div>
                  <div className="field">
                    <label className="label">Monthly Price (USD)</label>
                    <input type="number" min="0" step="1" className="input" value={monthlyUsd} onChange={(e) => setMonthlyUsd(e.target.value)} />
                  </div>
                </div>
                <button type="submit" className="btn">Create Draft &amp; Add Lessons</button>
              </form>

              <div className="card">
                <h2>My Courses ({courses.length})</h2>
                <div className="grid mt-2" style={{ gap: "0.75rem" }}>
                  {courses.map((c) => {
                    const stats = overview?.courses.find((o) => o.courseId === c._id);
                    return (
                      <div key={c._id} className="between" style={{ padding: "0.8rem", borderRadius: 10, background: "var(--bg-elevated)" }}>
                        <div>
                          <strong>{c.title}</strong>
                          <div className="muted" style={{ fontSize: "0.82rem" }}>
                            {c.status} · {c.enrolledCount} enrolled · Avg {stats?.averageCompletionPercent ?? 0}%
                          </div>
                        </div>
                        <Link href={`/teacher/courses/${c._id}`} className="btn btn-secondary btn-sm">
                          Manage
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </RoleGuard>
  );
}
