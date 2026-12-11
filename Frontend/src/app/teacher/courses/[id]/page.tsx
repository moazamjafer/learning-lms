"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import LessonComposer, { type UploadedVideo } from "@/components/studio/LessonComposer";
import CourseSidebar, {
  type CourseAnalytics,
  type PublishCheck,
} from "@/components/studio/CourseSidebar";
import { apiFetch } from "@/lib/api";
import { uploadImageToCloudinary } from "@/lib/cloudinary";
import { formatMoney, type CourseDetail, type CourseStatus, type ModuleItem } from "@/lib/types";

export default function TeacherCourseEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [analytics, setAnalytics] = useState<CourseAnalytics | null>(null);
  const [addingToModule, setAddingToModule] = useState<number | null>(null);
  const [moduleTitle, setModuleTitle] = useState("");
  const [addingModule, setAddingModule] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [thumbBusy, setThumbBusy] = useState(false);
  const [thumbProgress, setThumbProgress] = useState(0);

  const loadCourse = useCallback(async () => {
    try {
      const [cRes, aRes] = await Promise.all([
        apiFetch<{ course: CourseDetail }>(`/courses/${id}`),
        apiFetch<CourseAnalytics>(`/progress/course/${id}`),
      ]);
      setCourse(cRes.course);
      setAnalytics(aRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load course");
    }
  }, [id]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  const saveModules = async (modules: ModuleItem[], notice: string): Promise<boolean> => {
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<{ course: CourseDetail }>(`/courses/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ modules }),
      });
      setCourse(res.course);
      setMessage(notice);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes");
      return false;
    }
  };

  const addModule = async (event: FormEvent) => {
    event.preventDefault();
    if (!course || !moduleTitle.trim()) return;
    const next: ModuleItem[] = [
      ...course.modules,
      { title: moduleTitle.trim(), order: course.modules.length, lessons: [] },
    ];
    const ok = await saveModules(next, "Module added");
    if (ok) {
      setModuleTitle("");
      setAddingModule(false);
    }
  };

  const addLesson = async (
    moduleIndex: number,
    video: UploadedVideo | null,
    title: string,
    isFreePreview: boolean,
  ): Promise<boolean> => {
    if (!course) return false;
    const next = course.modules.map((mod, idx) =>
      idx !== moduleIndex
        ? mod
        : {
            ...mod,
            lessons: [
              ...mod.lessons,
              {
                title,
                order: mod.lessons.length,
                isFreePreview,
                // Only the public id is persisted; playback URLs are signed on demand.
                videoPublicId: video?.videoPublicId,
                durationSeconds: video?.durationSeconds,
              },
            ],
          },
    );
    return saveModules(next, "Lesson added");
  };

  const changeStatus = async (status: CourseStatus) => {
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<{ course: CourseDetail }>(`/courses/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setCourse(res.course);
      setMessage(`Course is now ${status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    }
  };

  const uploadThumbnail = async (file: File) => {
    setError("");
    setMessage("");
    setThumbBusy(true);
    setThumbProgress(0);
    try {
      const uploaded = await uploadImageToCloudinary(file, setThumbProgress);
      const res = await apiFetch<{ course: CourseDetail }>(`/courses/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ thumbnailUrl: uploaded.url }),
      });
      setCourse(res.course);
      setMessage("Thumbnail updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Thumbnail upload failed");
    } finally {
      setThumbBusy(false);
    }
  };

  const deleteCourse = async () => {
    if (
      !window.confirm(
        "Delete this course permanently? This cannot be undone. Courses with enrolled students must be archived instead.",
      )
    ) {
      return;
    }
    setError("");
    try {
      await apiFetch(`/courses/${id}`, { method: "DELETE" });
      router.push("/teacher");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const lessonCount =
    course?.modules.reduce((sum, mod) => sum + mod.lessons.length, 0) ?? 0;
  const videoCount =
    course?.modules.reduce(
      (sum, mod) => sum + mod.lessons.filter((l) => l.videoPublicId || l.videoUrl).length,
      0,
    ) ?? 0;
  const hasPrice =
    (course?.pricing.oneTimePriceCents ?? 0) > 0 ||
    (course?.pricing.monthlyPriceCents ?? 0) > 0;

  const checks: PublishCheck[] = [
    { label: "At least one module", done: (course?.modules.length ?? 0) > 0 },
    { label: "At least one lesson", done: lessonCount > 0 },
    { label: "At least one lesson with video", done: videoCount > 0 },
    { label: hasPrice ? "Price set" : "Free course (no price needed)", done: true },
  ];
  const publishReady = checks.every((check) => check.done);

  return (
    <RoleGuard role="teacher">
      <main className="container">
        <div className="row" style={{ marginBottom: "1.25rem", gap: "0.75rem" }}>
          <Link href="/teacher" className="btn btn-ghost btn-sm">
            ← Studio
          </Link>
          <span className="muted" style={{ fontSize: "0.8rem" }}>
            {course?.title}
          </span>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        {!course ? (
          <div className="card">Loading course…</div>
        ) : (
          <>
            <header className="studio-head">
              <div>
                <div className="row" style={{ gap: "0.6rem", marginBottom: "0.5rem" }}>
                  <span className={`status-dot is-${course.status}`}>{course.status}</span>
                  <span className="muted" style={{ fontSize: "0.78rem" }}>
                    {course.enrolledCount} enrolled · {lessonCount} lessons ·{" "}
                    {course.pricing?.oneTimePriceCents
                      ? `${formatMoney(course.pricing.oneTimePriceCents)} one-time`
                      : course.pricing?.monthlyPriceCents
                        ? `${formatMoney(course.pricing.monthlyPriceCents)}/mo`
                        : "Free"}
                  </span>
                </div>
                <h1>{course.title}</h1>
                <p>{course.description}</p>
              </div>

              <div className="row" style={{ gap: "0.45rem" }}>
                {course.status !== "published" && (
                  <button
                    onClick={() => changeStatus("published")}
                    className="btn btn-accent btn-sm"
                    disabled={!publishReady}
                    title={
                      publishReady
                        ? "Publish this course"
                        : "Complete the checklist before publishing"
                    }
                  >
                    Publish
                  </button>
                )}
                {course.status === "published" && (
                  <button
                    onClick={() => changeStatus("draft")}
                    className="btn btn-secondary btn-sm"
                  >
                    Unpublish
                  </button>
                )}
                {course.status !== "archived" && (
                  <button
                    onClick={() => changeStatus("archived")}
                    className="btn btn-secondary btn-sm"
                  >
                    Archive
                  </button>
                )}
                <button onClick={deleteCourse} className="btn btn-danger btn-sm">
                  Delete
                </button>
              </div>
            </header>

            <section
              className="card mt-3"
              style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}
            >
              {course.thumbnailUrl ? (
                <img
                  src={course.thumbnailUrl}
                  alt="Course thumbnail"
                  style={{
                    width: 176,
                    height: 104,
                    objectFit: "cover",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                  }}
                />
              ) : (
                <div
                  className="muted"
                  style={{
                    width: 176,
                    height: 104,
                    borderRadius: 10,
                    border: "1px dashed var(--border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "0.82rem",
                  }}
                >
                  No thumbnail
                </div>
              )}
              <div>
                <h3 style={{ fontSize: "1rem" }}>Course thumbnail</h3>
                <p className="muted mt-1" style={{ fontSize: "0.82rem" }}>
                  Shown in the catalog list. A clear image makes your course stand out.
                </p>
                <div className="row mt-2" style={{ gap: "0.5rem" }}>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
                    {thumbBusy
                      ? `Uploading… ${thumbProgress}%`
                      : course.thumbnailUrl
                        ? "Change thumbnail"
                        : "Upload thumbnail"}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      disabled={thumbBusy}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void uploadThumbnail(file);
                      }}
                    />
                  </label>
                </div>
              </div>
            </section>

            <div className="builder" style={{ marginTop: "1.75rem" }}>
              <section>
                <div className="between" style={{ marginBottom: "1rem" }}>
                  <h2 style={{ fontSize: "1.25rem" }}>Outline</h2>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setAddingModule((prev) => !prev)}
                  >
                    + Module
                  </button>
                </div>

                {addingModule && (
                  <form
                    className="inline-form"
                    style={{
                      border: "1px solid var(--line)",
                      borderRadius: 14,
                      marginBottom: "0.75rem",
                    }}
                    onSubmit={addModule}
                  >
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label className="label">Module title</label>
                      <input
                        className="input"
                        autoFocus
                        required
                        value={moduleTitle}
                        onChange={(e) => setModuleTitle(e.target.value)}
                        placeholder="e.g. Foundations"
                      />
                    </div>
                    <div className="row" style={{ gap: "0.5rem" }}>
                      <button type="submit" className="btn btn-sm">
                        Add module
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setAddingModule(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {course.modules.length === 0 ? (
                  <div className="empty-state">
                    <h3>Start with a module</h3>
                    <p>
                      Modules group your lessons — for example “Foundations” or “Advanced
                      patterns”.
                    </p>
                    <button className="btn" onClick={() => setAddingModule(true)}>
                      Add a module
                    </button>
                  </div>
                ) : (
                  course.modules.map((mod, modIndex) => (
                    <div key={mod._id ?? modIndex} className="outline-module">
                      <div className="outline-module-head">
                        <span className="outline-module-no">
                          {String(modIndex + 1).padStart(2, "0")}
                        </span>
                        <span className="outline-module-title">{mod.title}</span>
                        <span className="muted" style={{ fontSize: "0.74rem" }}>
                          {mod.lessons.length} lessons
                        </span>
                      </div>

                      {mod.lessons.length === 0 ? (
                        <div className="outline-lesson-empty">No lessons yet.</div>
                      ) : (
                        mod.lessons.map((lesson, lessonIndex) => (
                          <div key={lesson._id ?? lessonIndex} className="outline-lesson">
                            <span className="outline-lesson-no">
                              {String(lessonIndex + 1).padStart(2, "0")}
                            </span>
                            <span className="outline-lesson-title">{lesson.title}</span>
                            {lesson.videoPublicId ? (
                              <span className="badge badge-success">video</span>
                            ) : (
                              <span className="badge">no video</span>
                            )}
                            {lesson.isFreePreview ? (
                              <span className="badge badge-primary">free</span>
                            ) : (
                              <span />
                            )}
                          </div>
                        ))
                      )}

                      {addingToModule === modIndex ? (
                        <LessonComposer
                          onCancel={() => setAddingToModule(null)}
                          onSubmit={(video, title, isFreePreview) =>
                            addLesson(modIndex, video, title, isFreePreview)
                          }
                        />
                      ) : (
                        <button
                          type="button"
                          className="add-lesson-trigger"
                          onClick={() => setAddingToModule(modIndex)}
                        >
                          + Add lesson to “{mod.title}”
                        </button>
                      )}
                    </div>
                  ))
                )}
              </section>

              <CourseSidebar
                course={course}
                analytics={analytics}
                checks={checks}
                publishReady={publishReady}
                onPublish={() => changeStatus("published")}
              />
            </div>
          </>
        )}
      </main>
    </RoleGuard>
  );
}
