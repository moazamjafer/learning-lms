"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/context/auth-context";
import { apiFetch, setStoredToken } from "@/lib/api";
import type { EnrollmentItem, StudentProgressSummary } from "@/lib/types";

export default function StudentDashboardPage() {
  const { user, refreshUser } = useAuth();
  const [summary, setSummary] = useState<StudentProgressSummary | null>(null);
  const [enrollments, setEnrollments] = useState<EnrollmentItem[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [prog, enr] = await Promise.all([
        apiFetch<StudentProgressSummary>("/progress/my"),
        apiFetch<{ enrollments: EnrollmentItem[] }>("/payments/my-enrollments"),
      ]);
      setSummary(prog);
      setEnrollments(enr.enrollments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load learning data");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const cancelMonthly = async (enrollmentId: string) => {
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<{ proRataRefundCents: number }>(
        `/payments/subscriptions/${enrollmentId}/cancel`,
        { method: "POST" },
      );
      setMessage(
        `Subscription canceled. Pro-rata refund issued: $${(res.proRataRefundCents / 100).toFixed(2)}`,
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancellation failed");
    }
  };

  const applyAsTeacher = async () => {
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<{ token: string }>("/auth/apply-teacher", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setStoredToken(res.token);
      await refreshUser();
      setMessage("Teacher application submitted! Waiting for Admin approval.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Application failed");
    }
  };

  return (
    <RoleGuard role="student">
      <main className="container">
        <div className="between">
          <div>
            <h1>My Learning</h1>
            <p className="muted mt-1">Track your individual courses and overall completion progress.</p>
          </div>
          {user && !user.roles.includes("teacher") && (
            <button onClick={applyAsTeacher} className="btn btn-secondary btn-sm">
              Apply to Become a Teacher
            </button>
          )}
        </div>

        {error && <div className="alert alert-error mt-2">{error}</div>}
        {message && <div className="alert alert-success mt-2">{message}</div>}

        {summary && (
          <section className="grid grid-3 mt-3">
            <div className="card">
              <span className="muted">Enrolled Courses</span>
              <div className="stat-num mt-1">{summary.overall.totalCourses}</div>
            </div>
            <div className="card">
              <span className="muted">Completed Courses</span>
              <div className="stat-num mt-1">{summary.overall.completedCourses}</div>
            </div>
            <div className="card">
              <div className="between">
                <span className="muted">Overall Progress</span>
                <strong>{summary.overall.overallCompletionPercent}%</strong>
              </div>
              <div className="progress-track mt-2">
                <div
                  className="progress-fill"
                  style={{ width: `${summary.overall.overallCompletionPercent}%` }}
                />
              </div>
            </div>
          </section>
        )}

        <section className="mt-3">
          <h2 style={{ marginBottom: "0.85rem" }}>Your Courses</h2>
          {!summary ? (
            <div className="card">Loading...</div>
          ) : summary.courses.length === 0 ? (
            <div className="card">
              <p className="muted">You are not enrolled in any active courses yet.</p>
              <Link href="/" className="btn mt-2">
                Browse Catalog
              </Link>
            </div>
          ) : (
            <div className="grid grid-2">
              {summary.courses.map((item) => {
                const matchingEnrollment = enrollments.find(
                  (e) => e.courseId?._id === item.courseId && e.status === "active",
                );
                return (
                  <div key={item.courseId} className="card">
                    <div className="between">
                      <h3>{item.title}</h3>
                      <span className="badge badge-primary">{item.completionPercent}%</span>
                    </div>
                    <p className="muted mt-1">
                      {item.completedCount} / {item.totalLessons} lessons completed
                    </p>
                    <div className="progress-track mt-2">
                      <div
                        className="progress-fill"
                        style={{ width: `${item.completionPercent}%` }}
                      />
                    </div>
                    <div className="row mt-3">
                      <Link href={`/learn/${item.courseId}`} className="btn btn-sm">
                        Continue Learning
                      </Link>
                      {matchingEnrollment?.planType === "monthly" && (
                        <button
                          onClick={() => cancelMonthly(matchingEnrollment._id)}
                          className="btn btn-danger btn-sm"
                        >
                          Cancel Monthly (Pro-rata Refund)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </RoleGuard>
  );
}
