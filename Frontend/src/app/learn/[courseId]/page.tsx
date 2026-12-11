"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/context/auth-context";
import LernChat from "@/components/LernChat";
import VideoStage from "@/components/player/VideoStage";
import { apiFetch } from "@/lib/api";
import type { CourseDetail, LessonItem, StudentProgressSummary } from "@/lib/types";

type MobileTab = "lesson" | "curriculum" | "lern";

export default function CoursePlayerPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { user } = useAuth();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [completionPercent, setCompletionPercent] = useState(0);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [activeLesson, setActiveLesson] = useState<LessonItem | null>(null);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<MobileTab>("lesson");
  const [lernOpen, setLernOpen] = useState(false);
  const [openModules, setOpenModules] = useState<Set<string>>(new Set());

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
      setIsEnrolled(Boolean(currentProg));
      setCompletedIds(new Set(currentProg?.completedLessonIds ?? []));
      setCompletionPercent(currentProg?.completionPercent ?? 0);

      const allLessons = courseRes.course.modules.flatMap((m) => m.lessons);
      const resume =
        allLessons.find((l) => l._id === currentProg?.lastLessonId) ?? allLessons[0] ?? null;
      setActiveLesson(resume);

      // Open the module that contains the lesson we resumed on.
      const ownerModule = courseRes.course.modules.find((m) =>
        m.lessons.some((l) => l._id === resume?._id),
      );
      if (ownerModule?._id) setOpenModules(new Set([ownerModule._id]));
      else if (courseRes.course.modules[0]?._id) {
        setOpenModules(new Set([courseRes.course.modules[0]._id]));
      }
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
        { method: "POST", body: JSON.stringify({ completed: nextCompleted }) },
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

  // The player itself is entitlement-gated: only enrolled students, the
  // owning teacher, and admins may enter. Free previews live on the course
  // page. (Backend playback checks remain the hard security boundary.)
  const isCourseOwner = Boolean(
    course &&
      user &&
      typeof course.teacherId === "object" &&
      user.id === course.teacherId._id,
  );
  const isAdminUser = Boolean(user?.roles.includes("admin"));
  const playerLocked = Boolean(course) && !isEnrolled && !isCourseOwner && !isAdminUser;

  // Videos are private: a short-lived signed URL is minted per lesson open.
  useEffect(() => {
    setPlaybackUrl(null);
    setPlaybackError("");

    const lessonId = activeLesson?._id;
    if (!lessonId || playerLocked || activeLesson?.isLocked || !activeLesson?.hasVideo) return;

    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch<{ url: string }>(
          `/playback/courses/${courseId}/lessons/${lessonId}`,
        );
        if (!cancelled) setPlaybackUrl(res.url);
      } catch (err) {
        if (!cancelled) {
          setPlaybackError(err instanceof Error ? err.message : "Could not load video");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeLesson, courseId, playerLocked]);

  const currentIndex = flatLessons.findIndex((l) => l._id === activeLesson?._id);
  const nextLesson = currentIndex >= 0 ? flatLessons[currentIndex + 1] : undefined;

  const emptyTitle = activeLesson?.isLocked
    ? "Locked lesson"
    : playbackError
      ? "Video unavailable"
      : activeLesson?.hasVideo
        ? "Preparing video…"
        : "No video yet";
  const emptyHint = activeLesson?.isLocked
    ? "Enrol in this course to unlock the lesson video."
    : playbackError
      ? playbackError
      : activeLesson?.hasVideo
        ? "Fetching a secure playback link."
        : "The instructor hasn't attached a video to this lesson.";

  const toggleModule = (moduleId?: string) => {
    if (!moduleId) return;
    setOpenModules((prev) => {
      const copy = new Set(prev);
      if (copy.has(moduleId)) copy.delete(moduleId);
      else copy.add(moduleId);
      return copy;
    });
  };

  return (
    <RoleGuard>
      <main className="container container-wide">
        <div className="between" style={{ marginBottom: "1.25rem" }}>
          <div className="row" style={{ gap: "0.6rem" }}>
            <Link href="/student" className="btn btn-ghost btn-sm">
              ← My Learning
            </Link>
            <span className="muted" style={{ fontSize: "0.82rem" }}>
              {course?.title}
            </span>
          </div>
          <div className="row" style={{ gap: "0.9rem" }}>
            <span className="pill is-live">{completionPercent}% complete</span>
            <button
              type="button"
              onClick={() => setLernOpen((prev) => !prev)}
              disabled={!course || playerLocked}
              className="btn btn-accent btn-sm"
              aria-expanded={lernOpen}
              title="Chat with Lern about this course"
            >
              💬 Ask Lern
            </button>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {!course ? (
          <div className="card">Loading course player…</div>
        ) : playerLocked ? (
          <div className="card" style={{ textAlign: "center", padding: "2.5rem 1.5rem" }}>
            <div style={{ fontSize: "2rem" }} aria-hidden="true">
              🔒
            </div>
            <h2 style={{ marginTop: "0.75rem" }}>This course is locked</h2>
            <p className="muted mt-1">
              Enroll to watch the lessons. Free-preview lessons are available on the course
              page.
            </p>
            <Link href={`/courses/${courseId}`} className="btn mt-3">
              View course &amp; enroll
            </Link>
          </div>
        ) : (
          <>
            <div className="player-tabs">
              {(["lesson", "curriculum", "lern"] as MobileTab[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() =>
                    option === "lern" ? setLernOpen((prev) => !prev) : setTab(option)
                  }
                  className={`btn btn-sm ${
                    tab === option || (option === "lern" && lernOpen) ? "" : "btn-secondary"
                  }`}
                >
                  {option === "lesson" ? "Lesson" : option === "curriculum" ? "Curriculum" : "Lern"}
                </button>
              ))}
            </div>

            <div className={lernOpen ? "player-shell has-lern" : "player-shell"}>
              <div className="player-main">
                <div className={tab !== "lesson" ? "player-panel-hidden" : ""}>
                  <VideoStage
                    key={activeLesson?._id ?? "empty"}
                    src={playbackUrl}
                    title={activeLesson?.title ?? course.title}
                    emptyTitle={emptyTitle}
                    emptyHint={emptyHint}
                  />
                </div>

                <div className={`lesson-bar ${tab !== "lesson" ? "player-panel-hidden" : ""}`}>
                  <div style={{ minWidth: 0 }}>
                    <div className="eyebrow" style={{ marginBottom: "0.45rem" }}>
                      {currentIndex >= 0 ? `Lesson ${currentIndex + 1} of ${flatLessons.length}` : "Lesson"}
                    </div>
                    <h2 style={{ fontSize: "1.35rem" }}>{activeLesson?.title ?? course.title}</h2>
                    {activeLesson?.description && (
                      <p className="muted mt-1">{activeLesson.description}</p>
                    )}
                  </div>

                  <div className="row" style={{ gap: "0.5rem" }}>
                    {activeLesson?._id && !activeLesson.isLocked && isEnrolled && (
                      <button
                        onClick={() => toggleComplete(activeLesson)}
                        disabled={saving}
                        className={`btn btn-sm ${activeCompleted ? "btn-accent" : "btn-secondary"}`}
                      >
                        {activeCompleted ? "✓ Completed" : "Mark complete"}
                      </button>
                    )}
                    {nextLesson && (
                      <button
                        className="btn btn-sm"
                        onClick={() => {
                          setActiveLesson(nextLesson);
                          setTab("lesson");
                        }}
                      >
                        Next →
                      </button>
                    )}
                  </div>
                </div>

                <section
                  className={`panel ${tab !== "curriculum" ? "player-panel-hidden" : ""}`}
                  style={{ padding: "0.5rem 1.25rem 1rem" }}
                >
                  <div className="between" style={{ padding: "0.75rem 0" }}>
                    <h3>Curriculum</h3>
                    <span className="muted" style={{ fontSize: "0.78rem" }}>
                      {completedIds.size} / {flatLessons.length} lessons
                    </span>
                  </div>
                  <div className="progress-track" style={{ marginBottom: "0.5rem" }}>
                    <div className="progress-fill" style={{ width: `${completionPercent}%` }} />
                  </div>

                  {course.modules.map((mod, mIdx) => {
                    const isOpen = mod._id ? openModules.has(mod._id) : mIdx === 0;
                    const done = mod.lessons.filter(
                      (l) => l._id && completedIds.has(l._id),
                    ).length;
                    return (
                      <div key={mod._id ?? mIdx} className="module-block">
                        <button
                          type="button"
                          className="module-head"
                          onClick={() => toggleModule(mod._id)}
                          aria-expanded={isOpen}
                        >
                          <span className="list-index">{String(mIdx + 1).padStart(2, "0")}</span>
                          <span>{mod.title}</span>
                          <span className="module-count">
                            {done}/{mod.lessons.length} · {isOpen ? "–" : "+"}
                          </span>
                        </button>

                        {isOpen && (
                          <div style={{ paddingBottom: "0.6rem" }}>
                            {mod.lessons.map((lesson, lIdx) => {
                              const isDone = Boolean(lesson._id && completedIds.has(lesson._id));
                              const isCurrent = activeLesson?._id === lesson._id;
                              return (
                                <button
                                  key={lesson._id ?? lIdx}
                                  className={`lesson-row ${isCurrent ? "is-current" : ""} ${
                                    isDone ? "is-done" : ""
                                  }`}
                                  onClick={() => {
                                    setActiveLesson(lesson);
                                    setTab("lesson");
                                  }}
                                >
                                  <span className="lesson-dot">{isDone ? "✓" : ""}</span>
                                  <span className="lern-ellipsis">{lesson.title}</span>
                                  <span style={{ fontSize: "0.7rem", color: "var(--text-dim)" }}>
                                    {lesson.isLocked ? "locked" : lesson.isFreePreview ? "free" : ""}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </section>
              </div>

              {lernOpen && (
                <div className="player-lern">
                  <LernChat courseId={courseId} courseTitle={course.title} compact />
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </RoleGuard>
  );
}
