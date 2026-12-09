"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import LernChat from "@/components/LernChat";
import { apiFetch } from "@/lib/api";
import type { CourseDetail, LessonItem, StudentProgressSummary } from "@/lib/types";

export default function CoursePlayerPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [completionPercent, setCompletionPercent] = useState(0);
  const [activeLesson, setActiveLesson] = useState<LessonItem | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const flatLessons = useMemo(
    () => course?.modules.flatMap((m) => m.lessons) ?? [],
    [course],
  );

  const loadPlayer = useCallback(async () => {
    try {
      const [courseRes, progRes] = await Promise.all([
        apiFetch<{ course: CourseDetail }>(`/courses/${courseId}`),
        apiFetch<StudentProgressSummary>("/progress/my"),
      ]);
      setCourse(courseRes.course);

      const currentProg = progRes.courses.find((c) => c.courseId === courseId);
      setCompletedIds(new Set(currentProg?.completedLessonIds ?? []));
      setCompletionPercent(currentProg?.completionPercent ?? 0);

      const allLessons = courseRes.course.modules.flatMap((m) => m.lessons);
      const resumeLesson =
        allLessons.find((l) => l._id === currentProg?.lastLessonId) ?? allLessons[0] ?? null;
      setActiveLesson((prev) => prev ?? resumeLesson);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load player");
    }
  }, [courseId]);

  useEffect(() => {
    void loadPlayer();
  }, [loadPlayer]);

  const toggleComplete = async (lesson: LessonItem) => {
    if (!lesson._id) return;
    setSaving(true);
    setError("");
    const nextCompleted = !completedIds.has(lesson._id);

    try {
      const res = await apiFetch<{ completionPercent: number }>(
        `/progress/${courseId}/lessons/${lesson._id}`,
        {
          method: "POST",
          body: JSON.stringify({ completed: nextCompleted }),
        },
      );
      setCompletedIds((prev) => {
        const copy = new Set(prev);
        if (nextCompleted) copy.add(lesson._id!);
        else copy.delete(lesson._id!);
        return copy;
      });
      setCompletionPercent(res.completionPercent);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update progress");
    } finally {
      setSaving(false);
    }
  };

  const activeCompleted = Boolean(activeLesson?._id && completedIds.has(activeLesson._id));

  return (
    <RoleGuard role="student">
      <main className="container">
        <div className="between">
          <Link href="/student" className="btn btn-secondary btn-sm">
            &larr; My Learning
          </Link>
          <button
            onClick={() => setChatOpen(!chatOpen)}
            className={`btn btn-sm ${chatOpen ? "btn-accent" : "btn-secondary"}`}
          >
            {chatOpen ? "Hide Lern" : "Ask Lern"}
          </button>
          <span className="badge badge-success">{completionPercent}% Completed</span>
        </div>

        {error && <div className="alert alert-error mt-2">{error}</div>}

        {!course ? (
          <div className="card mt-2">Loading course player...</div>
        ) : (
          <div className="grid mt-2" style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(260px, 1fr)", alignItems: "start" }}>
            <section className="card">
              <h2>{activeLesson?.title ?? course.title}</h2>
              {activeLesson?.videoUrl ? (
                <video
                  key={activeLesson._id}
                  controls
                  src={activeLesson.videoUrl}
                  style={{ width: "100%", borderRadius: 10, marginTop: "1rem", maxHeight: 460, background: "#000" }}
                />
              ) : (
                <div className="alert mt-2">
                  This lesson is locked or has no uploaded video yet.
                </div>
              )}

              {activeLesson?.description && (
                <p className="muted mt-2">{activeLesson.description}</p>
              )}

              {activeLesson?._id && !activeLesson.isLocked && (
                <div className="row mt-3">
                  <button
                    onClick={() => toggleComplete(activeLesson)}
                    disabled={saving}
                    className={`btn ${activeCompleted ? "btn-accent" : ""}`}
                  >
                    {activeCompleted ? "Completed ✓ (Undo)" : "Mark Lesson Complete"}
                  </button>
                </div>
              )}
            </section>

            <aside className="card">
              <div className="between">
                <h3>Curriculum</h3>
                <span className="muted">
                  {completedIds.size}/{flatLessons.length}
                </span>
              </div>
              <div className="progress-track mt-1" style={{ marginBottom: "1rem" }}>
                <div className="progress-fill" style={{ width: `${completionPercent}%` }} />
              </div>

              {course.modules.map((mod, mIdx) => (
                <div key={mod._id ?? mIdx} className="mt-2">
                  <div className="label" style={{ marginBottom: "0.4rem" }}>{mod.title}</div>
                  <div className="grid" style={{ gap: "0.4rem" }}>
                    {mod.lessons.map((lesson, lIdx) => {
                      const done = Boolean(lesson._id && completedIds.has(lesson._id));
                      const isCurrent = activeLesson?._id === lesson._id;
                      return (
                        <button
                          key={lesson._id ?? lIdx}
                          onClick={() => setActiveLesson(lesson)}
                          className={`btn btn-sm ${isCurrent ? "" : "btn-secondary"}`}
                          style={{ justifyContent: "space-between", width: "100%", textAlign: "left" }}
                        >
                          <span>{lesson.title}</span>
                          <span>{done ? "✓" : ""}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </aside>
          </div>
        )}

        {chatOpen && course && (
          <div className="mt-3">
            <LernChat courseId={courseId} courseTitle={course.title} />
          </div>
        )}
      </main>
    </RoleGuard>
  );
}
