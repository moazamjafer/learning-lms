"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { LessonUploader } from "@/components/LessonUploader";
import { RoleGuard } from "@/components/RoleGuard";
import { apiFetch } from "@/lib/api";
import type { CourseDetail, CourseStatus, ModuleItem } from "@/lib/types";

interface CourseAnalytics {
  averageCompletionPercent: number;
  students: Array<{
    studentId: string;
    name: string;
    email: string;
    completedCount: number;
    totalLessons: number;
    completionPercent: number;
  }>;
}

export default function TeacherCourseEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [analytics, setAnalytics] = useState<CourseAnalytics | null>(null);
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [targetModuleIdx, setTargetModuleIdx] = useState(0);
  const [isFreePreview, setIsFreePreview] = useState(false);
  const [uploadedVideo, setUploadedVideo] = useState<{
    videoUrl: string;
    videoPublicId: string;
    durationSeconds: number;
  } | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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

  const saveModules = async (modules: ModuleItem[], notice: string) => {
    setError("");
    setMessage("");
    const res = await apiFetch<{ course: CourseDetail }>(`/courses/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ modules }),
    });
    setCourse(res.course);
    setMessage(notice);
  };

  const addModule = async (e: FormEvent) => {
    e.preventDefault();
    if (!course || !moduleTitle.trim()) return;
    const next: ModuleItem[] = [
      ...course.modules,
      { title: moduleTitle.trim(), order: course.modules.length, lessons: [] },
    ];
    await saveModules(next, "Module added");
    setModuleTitle("");
  };

  const addLesson = async (e: FormEvent) => {
    e.preventDefault();
    if (!course || !lessonTitle.trim() || !course.modules[targetModuleIdx]) return;
    const next = course.modules.map((mod, idx) =>
      idx !== targetModuleIdx
        ? mod
        : {
            ...mod,
            lessons: [
              ...mod.lessons,
              {
                title: lessonTitle.trim(),
                order: mod.lessons.length,
                isFreePreview,
                videoUrl: uploadedVideo?.videoUrl,
                videoPublicId: uploadedVideo?.videoPublicId,
                durationSeconds: uploadedVideo?.durationSeconds,
              },
            ],
          },
    );
    await saveModules(next, "Lesson saved");
    setLessonTitle("");
    setUploadedVideo(null);
    setIsFreePreview(false);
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
      setMessage(`Course status updated to ${status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    }
  };

  const deleteCourse = async () => {
    setError("");
    try {
      await apiFetch(`/courses/${id}`, { method: "DELETE" });
      router.push("/teacher");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  return (
    <RoleGuard role="teacher">
      <main className="container">
        <div className="between">
          <Link href="/teacher" className="btn btn-secondary btn-sm">&larr; Teacher Studio</Link>
          {course && (
            <div className="row">
              <span className="badge badge-primary">{course.status}</span>
              {course.status !== "published" && (
                <button onClick={() => changeStatus("published")} className="btn btn-accent btn-sm">
                  Publish Live
                </button>
              )}
              {course.status !== "archived" && (
                <button onClick={() => changeStatus("archived")} className="btn btn-secondary btn-sm">
                  Archive
                </button>
              )}
              <button onClick={deleteCourse} className="btn btn-danger btn-sm">
                Delete
              </button>
            </div>
          )}
        </div>

        {error && <div className="alert alert-error mt-2">{error}</div>}
        {message && <div className="alert alert-success mt-2">{message}</div>}

        {course && (
          <>
            <h1 className="mt-2">{course.title}</h1>
            <p className="muted">{course.enrolledCount} enrolled · Avg completion {analytics?.averageCompletionPercent ?? 0}%</p>

            <div className="grid grid-2 mt-3" style={{ alignItems: "start" }}>
              <form onSubmit={addModule} className="card">
                <h3>1. Add Module</h3>
                <div className="field mt-2">
                  <input className="input" required value={moduleTitle} onChange={(e) => setModuleTitle(e.target.value)} placeholder="Module title" />
                </div>
                <button type="submit" className="btn btn-sm">Add Module</button>
              </form>

              <form onSubmit={addLesson} className="card">
                <h3>2. Add Lesson + Video</h3>
                <div className="field mt-2">
                  <label className="label">Module</label>
                  <select className="select" value={targetModuleIdx} onChange={(e) => setTargetModuleIdx(Number(e.target.value))}>
                    {course.modules.map((m, idx) => (
                      <option key={m._id ?? idx} value={idx}>{m.title}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="label">Lesson Title</label>
                  <input className="input" required value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} />
                </div>
                <div className="field">
                  <label className="label">Upload Video (Direct to Cloudinary)</label>
                  <LessonUploader onUploaded={setUploadedVideo} />
                </div>
                <label className="row" style={{ marginBottom: "1rem", cursor: "pointer" }}>
                  <input type="checkbox" checked={isFreePreview} onChange={(e) => setIsFreePreview(e.target.checked)} />
                  <span className="label">Mark as Free Preview</span>
                </label>
                <button type="submit" disabled={course.modules.length === 0} className="btn btn-sm">
                  Save Lesson
                </button>
              </form>
            </div>

            <section className="card mt-3">
              <h3>Student Completion Analytics</h3>
              {!analytics || analytics.students.length === 0 ? (
                <p className="muted mt-1">No active enrolled students yet.</p>
              ) : (
                <div className="table-wrap mt-2">
                  <table>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Email</th>
                        <th>Completed</th>
                        <th>Progress</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.students.map((s) => (
                        <tr key={s.studentId}>
                          <td>{s.name}</td>
                          <td className="muted">{s.email}</td>
                          <td>{s.completedCount}/{s.totalLessons}</td>
                          <td><span className="badge badge-primary">{s.completionPercent}%</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </RoleGuard>
  );
}
