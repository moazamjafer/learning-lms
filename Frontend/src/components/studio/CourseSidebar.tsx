"use client";

import type { CourseDetail } from "@/lib/types";

export interface CourseAnalytics {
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

export interface PublishCheck {
  label: string;
  done: boolean;
}

/** Right-hand panels of the course builder: publish readiness + students. */
export default function CourseSidebar({
  course,
  analytics,
  checks,
  publishReady,
  onPublish,
}: {
  course: CourseDetail;
  analytics: CourseAnalytics | null;
  checks: PublishCheck[];
  publishReady: boolean;
  onPublish: () => void;
}) {
  return (
    <aside className="sticky-panel">
      <section className="card" style={{ padding: "1.25rem" }}>
        <h3 style={{ fontSize: "0.95rem", marginBottom: "0.85rem" }}>Ready to publish?</h3>

        <div className="checklist">
          {checks.map((check) => (
            <div key={check.label} className={`check-item ${check.done ? "is-done" : ""}`}>
              <span className="check-mark">{check.done ? "✓" : ""}</span>
              <span>{check.label}</span>
            </div>
          ))}
        </div>

        <div className="rule" />

        {course.status === "published" ? (
          <p className="muted" style={{ fontSize: "0.8rem" }}>
            Live in the catalog. Students can enrol.
          </p>
        ) : publishReady ? (
          <button className="btn btn-accent" style={{ width: "100%" }} onClick={onPublish}>
            Publish course
          </button>
        ) : (
          <p className="muted" style={{ fontSize: "0.8rem" }}>
            Finish the checklist above to unlock publishing.
          </p>
        )}
      </section>

      <section className="card" style={{ padding: "1.25rem" }}>
        <div className="between" style={{ marginBottom: "0.75rem" }}>
          <h3 style={{ fontSize: "0.95rem" }}>Students</h3>
          <span className="muted" style={{ fontSize: "0.74rem" }}>
            {analytics?.students.length ?? 0}
          </span>
        </div>

        {!analytics || analytics.students.length === 0 ? (
          <p className="muted" style={{ fontSize: "0.82rem" }}>
            No active students yet.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "0.6rem" }}>
            {analytics.students.slice(0, 6).map((student) => (
              <div key={student.studentId} style={{ minWidth: 0 }}>
                <div className="between" style={{ gap: "0.5rem", flexWrap: "nowrap" }}>
                  <span className="lern-ellipsis" style={{ fontSize: "0.84rem", minWidth: 0 }}>
                    {student.name}
                  </span>
                  <span className="num" style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                    {student.completionPercent}%
                  </span>
                </div>
                <div className="progress-track" style={{ marginTop: "0.3rem" }}>
                  <div
                    className="progress-fill"
                    style={{ width: `${student.completionPercent}%` }}
                  />
                </div>
              </div>
            ))}
            {analytics.students.length > 6 && (
              <span className="muted" style={{ fontSize: "0.76rem" }}>
                +{analytics.students.length - 6} more
              </span>
            )}
          </div>
        )}
      </section>
    </aside>
  );
}
