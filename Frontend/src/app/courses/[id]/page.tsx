"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { apiFetch } from "@/lib/api";
import { formatMoney, type CourseDetail, type EnrollmentItem, type LessonItem } from "@/lib/types";

function CourseDetailContent() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [previewLesson, setPreviewLesson] = useState<LessonItem | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [error, setError] = useState("");
  const [busyPlan, setBusyPlan] = useState<string | null>(null);

  const refreshCourse = useCallback(async () => {
    try {
      const data = await apiFetch<{ course: CourseDetail }>(`/courses/${id}`);
      setCourse(data.course);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load course");
    }
  }, [id]);

  useEffect(() => {
    void refreshCourse();
  }, [refreshCourse]);

  const refreshEnrollments = useCallback(async () => {
    if (!user) {
      setIsEnrolled(false);
      return;
    }
    try {
      const data = await apiFetch<{ enrollments: EnrollmentItem[] }>("/payments/my-enrollments");
      setIsEnrolled(
        data.enrollments.some((enrollment) =>
          enrollment.courseId?._id === id && enrollment.status === "active",
        ),
      );
    } catch {
      // Fail closed: never keep a stale "enrolled" flag from another course.
      setIsEnrolled(false);
    }
  }, [id, user]);

  useEffect(() => {
    void refreshEnrollments();
  }, [refreshEnrollments]);

  // Stripe webhooks can land a moment after the redirect back from checkout.
  useEffect(() => {
    if (searchParams.get("checkout") !== "success") return;
    const timers = [2000, 6000, 12000, 20000].map((delay) =>
      setTimeout(() => {
        void refreshEnrollments();
        void refreshCourse();
      }, delay),
    );
    return () => timers.forEach(clearTimeout);
  }, [searchParams, refreshEnrollments, refreshCourse]);

  const startCheckout = async (planType: "one_time" | "monthly") => {
    if (!user) {
      router.push("/login");
      return;
    }
    setError("");
    setBusyPlan(planType);
    try {
      const data = await apiFetch<{ checkoutUrl: string | null; enrolled?: boolean }>(
        "/payments/checkout",
        {
          method: "POST",
          body: JSON.stringify({ courseId: id, planType }),
        },
      );
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      if (data.enrolled) {
        // Free course: enrollment already created server-side, go straight in.
        router.push(`/learn/${id}`);
        return;
      }
      setBusyPlan(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
      setBusyPlan(null);
    }
  };

  const watchLesson = async (lesson: LessonItem) => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (!lesson._id) return;
    setError("");
    setPreviewBusy(true);
    try {
      // Always go through the playback endpoint: it re-checks entitlement
      // (free preview, enrollment, or ownership) and returns a signed URL.
      const data = await apiFetch<{ url: string }>(
        `/playback/courses/${id}/lessons/${lesson._id}`,
      );
      setPreviewSrc(data.url);
      setPreviewLesson(lesson);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not play this lesson");
    } finally {
      setPreviewBusy(false);
    }
  };

  if (error && !course) {
    return (
      <main className="container">
        <div className="alert alert-error">{error}</div>
      </main>
    );
  }
  if (!course) {
    return (
      <main className="container">
        <div className="card">Loading course...</div>
      </main>
    );
  }

  const checkoutState = searchParams.get("checkout");
  const teacherName =
    course.teacherId && typeof course.teacherId === "object"
      ? course.teacherId.name
      : "Instructor";
  const isOwner =
    Boolean(course.teacherId) &&
    typeof course.teacherId === "object" &&
    user?.id === course.teacherId._id;

  return (
    <main className="container">
      {checkoutState === "success" && (
        <div className="alert alert-success">
          Payment received! If Stripe webhook finished, your lessons are now unlocked.
        </div>
      )}
      {checkoutState === "canceled" && (
        <div className="alert">Checkout canceled — no charge was made.</div>
      )}
      {error && <div className="alert alert-error">{error}</div>}

      <section className="card" style={{ padding: "1.75rem" }}>
        <div className="between">
          <span className="badge badge-primary">{course.status}</span>
          {!course.pricing.oneTimePriceCents && !course.pricing.monthlyPriceCents && (
            <span className="badge badge-success">Free</span>
          )}
          <span className="muted">By {teacherName} · {course.enrolledCount} students</span>
        </div>

        <h1 style={{ marginTop: "0.75rem", fontSize: "1.9rem" }}>{course.title}</h1>
        <p className="muted mt-1">{course.description}</p>

        <div className="row mt-3">
          {isEnrolled || isOwner ? (
            <>
              <Link href={`/learn/${course._id}`} className="btn btn-accent">
                Open Course Player
              </Link>
              <Link href={`/chat?courseId=${course._id}`} className="btn btn-secondary">
                Ask Lern
              </Link>
            </>
          ) : (
            <>
              {course.pricing.oneTimePriceCents ? (
                <button
                  onClick={() => startCheckout("one_time")}
                  disabled={busyPlan !== null}
                  className="btn"
                >
                  {busyPlan === "one_time"
                    ? "Redirecting..."
                    : `Buy Once ${formatMoney(course.pricing.oneTimePriceCents)} (Non-refundable)`}
                </button>
              ) : null}

              {course.pricing.monthlyPriceCents ? (
                <button
                  onClick={() => startCheckout("monthly")}
                  disabled={busyPlan !== null}
                  className="btn btn-secondary"
                >
                  {busyPlan === "monthly"
                    ? "Redirecting..."
                    : `Subscribe ${formatMoney(course.pricing.monthlyPriceCents)}/mo (Pro-rata cancel)`}
                </button>
              ) : null}

              {!course.pricing.oneTimePriceCents && !course.pricing.monthlyPriceCents && (
                <button
                  onClick={() => startCheckout("one_time")}
                  disabled={busyPlan !== null}
                  className="btn"
                >
                  {busyPlan === "one_time" ? "Enrolling..." : "Enroll Free"}
                </button>
              )}
            </>
          )}
        </div>
      </section>

      {previewLesson && previewSrc && (
        <section className="card mt-3">
          <div className="between" style={{ marginBottom: "0.75rem" }}>
            <h3>Free Preview: {previewLesson.title}</h3>
            <button
              onClick={() => {
                setPreviewLesson(null);
                setPreviewSrc(null);
              }}
              className="btn btn-secondary btn-sm"
            >
              Close
            </button>
          </div>
          <video controls src={previewSrc} style={{ width: "100%", borderRadius: 10, maxHeight: 420, background: "#000" }} />
        </section>
      )}

      <section className="mt-3">
        <h2 style={{ marginBottom: "0.85rem" }}>Course Syllabus</h2>
        <div className="grid">
          {course.modules.map((mod, mIdx) => (
            <div key={mod._id ?? mIdx} className="card">
              <h3>{mod.title}</h3>
              <div className="grid mt-2" style={{ gap: "0.6rem" }}>
                {mod.lessons.map((lesson, lIdx) => (
                  <div key={lesson._id ?? lIdx} className="between" style={{ padding: "0.65rem 0.85rem", borderRadius: 10, background: "var(--bg-elevated)" }}>
                    <div>
                      <span>{lesson.title}</span>
                      {lesson.isFreePreview && (
                        <span className="badge badge-success" style={{ marginLeft: 8 }}>
                          Free Preview
                        </span>
                      )}
                    </div>
                    {lesson.hasVideo && !lesson.isLocked ? (
                      <button
                        onClick={() => void watchLesson(lesson)}
                        disabled={previewBusy}
                        className="btn btn-secondary btn-sm"
                      >
                        Watch
                      </button>
                    ) : (
                      <span className="badge">Locked</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export default function CourseDetailPage() {
  return (
    <Suspense fallback={<main className="container"><div className="card">Loading course...</div></main>}>
      <CourseDetailContent />
    </Suspense>
  );
}
