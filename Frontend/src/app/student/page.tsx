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
    if (
      !window.confirm(
        "Cancel your monthly subscription now? You will lose access immediately and receive a pro-rata refund for the unused time.",
      )
    ) {
      return;
    }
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
      setMessage("Teacher application submitted! Waiting for admin approval.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Application failed");
    }
  };

  const overall = summary?.overall;

  return (
    <RoleGuard role="student">
      <main className="container">
        <section className="portal-hero">
          <div className="eyebrow">My learning</div>
          <h1 style={{ marginTop: "0.8rem", fontSize: "clamp(2rem, 4vw, 2.9rem)" }}>
            Welcome back{user ? `, ${user.name.split(" ")[0]}` : ""}.
          </h1>
          <p className="muted mt-1" style={{ maxWidth: 520 }}>
            Your courses, progress, and tutor in one place. Pick up exactly where you stopped.
          </p>

          <div className="portal-metrics">
            <div className="portal-metric">
              <div className="k">Enrolled</div>
              <div className="v">{overall?.totalCourses ?? 0}</div>
            </div>
            <div className="portal-metric">
              <div className="k">Completed</div>
              <div className="v">{overall?.completedCourses ?? 0}</div>
            </div>
            <div className="portal-metric">
              <div className="k">Overall progress</div>
              <div className="v">{overall?.overallCompletionPercent ?? 0}%</div>
            </div>
          </div>

          {overall && (
            <div className="progress-track" style={{ marginTop: "1.5rem", maxWidth: 380 }}>
              <div
                className="progress-fill"
                style={{ width: `${overall.overallCompletionPercent}%` }}
              />
            </div>
          )}

          {user && !user.roles.includes("teacher") && (
            <button
              onClick={applyAsTeacher}
              className="btn btn-secondary btn-sm"
              style={{ marginTop: "1.5rem" }}
            >
              Apply to teach →
            </button>
          )}
        </section>

        {error && (
          <div className="alert alert-error" style={{ marginTop: "1.25rem" }}>
            {error}
          </div>
        )}
        {message && (
          <div className="alert alert-success" style={{ marginTop: "1.25rem" }}>
            {message}
          </div>
        )}

        <section style={{ marginTop: "2.25rem" }}>
          <div className="between" style={{ marginBottom: "1rem" }}>
            <h2>Your courses</h2>
            <Link href="/" className="btn btn-ghost btn-sm">
              Browse catalog →
            </Link>
          </div>

          {!summary ? (
            <div className="card">Loading your courses…</div>
          ) : summary.courses.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "3rem 1.5rem" }}>
              <h3 style={{ marginBottom: "0.4rem" }}>Nothing here yet</h3>
              <p className="muted" style={{ marginBottom: "1.25rem" }}>
                Enrol in a course to start learning with Lern.
              </p>
              <Link href="/" className="btn">
                Browse the catalog
              </Link>
            </div>
          ) : (
            <div className="grid grid-2">
              {summary.courses.map((item, index) => {
                const enrollment = enrollments.find(
                  (e) => e.courseId?._id === item.courseId && e.status === "active",
                );
                const done = item.completionPercent >= 100;
                return (
                  <article key={item.courseId} className="ticket">
                    <div className="ticket-spine">{String(index + 1).padStart(2, "0")}</div>
                    <div className="ticket-body">
                      <div className="between" style={{ flexWrap: "nowrap" }}>
                        <h3 style={{ minWidth: 0 }} className="lern-ellipsis">
                          {item.title}
                        </h3>
                        <span className={`badge ${done ? "badge-success" : "badge-primary"}`}>
                          {item.completionPercent}%
                        </span>
                      </div>

                      <div className="list-meta">
                        <span>
                          {item.completedCount} of {item.totalLessons} lessons
                        </span>
                        {enrollment?.planType === "monthly" && <span>monthly</span>}
                      </div>

                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${item.completionPercent}%` }}
                        />
                      </div>

                      <div className="row" style={{ gap: "0.45rem", marginTop: "0.35rem" }}>
                        <Link href={`/learn/${item.courseId}`} className="btn btn-sm">
                          {done ? "Review" : item.completedCount > 0 ? "Continue" : "Start"}
                        </Link>
                        <Link
                          href={`/chat?courseId=${item.courseId}`}
                          className="btn btn-secondary btn-sm"
                        >
                          Ask Lern
                        </Link>
                        {enrollment?.planType === "monthly" && (
                          <button
                            onClick={() => cancelMonthly(enrollment._id)}
                            className="btn btn-danger btn-sm"
                          >
                            Cancel plan
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </RoleGuard>
  );
}
