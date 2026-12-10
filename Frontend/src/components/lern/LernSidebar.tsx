"use client";

import { useMemo } from "react";
import type { AccessibleCourse, RecentSession } from "@/lib/chat-client";

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const minutes = Math.round((Date.now() - then) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

/** Conversations with no messages yet are just noise — hide them from history. */
function useGroupedSessions(sessions: RecentSession[]) {
  return useMemo(() => {
    const meaningful = sessions.filter((session) => (session.messageCount ?? 0) > 0);
    const groups = new Map<string, { label: string; sessions: RecentSession[] }>();

    for (const session of meaningful) {
      const key = session.courseId?._id ?? "__removed__";
      const label = session.courseId?.title ?? "Course removed";
      const group = groups.get(key) ?? { label, sessions: [] };
      group.sessions.push(session);
      groups.set(key, group);
    }

    return [...groups.entries()].map(([id, group]) => ({ id, ...group }));
  }, [sessions]);
}

export default function LernSidebar({
  courses,
  recentSessions,
  activeCourseId,
  activeSessionId,
  onSelectCourse,
  onSelectSession,
  onCreate,
  loading,
  open,
  onClose,
}: {
  courses: AccessibleCourse[];
  recentSessions: RecentSession[];
  activeCourseId: string | null;
  activeSessionId: string | null;
  onSelectCourse: (courseId: string) => void;
  onSelectSession: (session: RecentSession) => void;
  onCreate: () => void;
  loading: boolean;
  open: boolean;
  onClose: () => void;
}) {
  const groups = useGroupedSessions(recentSessions);

  return (
    <>
      <div
        className={`lern-scrim ${open ? "is-open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        id="lern-drawer"
        className={`lern-drawer card ${open ? "is-open" : ""}`}
        aria-label="Lern conversations"
      >
        <div className="between">
          <h3 style={{ fontSize: "1rem" }}>Conversations</h3>
          <button type="button" onClick={onClose} className="btn btn-sm btn-secondary" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="lern-drawer-section">
          <div className="label" style={{ marginBottom: "0.4rem" }}>
            Courses
          </div>
          <div className="grid" style={{ gap: "0.3rem" }}>
            {loading && courses.length === 0 && <p className="muted">Loading…</p>}
            {!loading && courses.length === 0 && (
              <p className="muted" style={{ fontSize: "0.82rem" }}>
                No courses available yet.
              </p>
            )}
            {courses.map((course) => (
              <button
                key={course._id}
                type="button"
                onClick={() => onSelectCourse(course._id)}
                className={`btn btn-sm ${activeCourseId === course._id ? "btn-accent" : "btn-secondary"}`}
                style={{ justifyContent: "flex-start", textAlign: "left", width: "100%" }}
                title={course.title}
              >
                <span className="lern-ellipsis">{course.title}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="lern-drawer-section">
          <div className="between" style={{ marginBottom: "0.4rem" }}>
            <span className="label">History</span>
            <button
              type="button"
              onClick={onCreate}
              className="btn btn-sm btn-accent"
              disabled={!activeCourseId}
            >
              + New
            </button>
          </div>

          {groups.length === 0 ? (
            <p className="muted" style={{ fontSize: "0.82rem" }}>
              No conversations yet. Ask Lern something to start one.
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.id} style={{ marginBottom: "0.75rem" }}>
                <div
                  className="lern-group-label"
                  style={{ opacity: group.id === "__removed__" ? 0.6 : 1 }}
                >
                  {group.label}
                </div>
                <div className="grid" style={{ gap: "0.25rem" }}>
                  {group.sessions.map((session) => (
                    <button
                      key={session._id}
                      type="button"
                      onClick={() => onSelectSession(session)}
                      disabled={!session.courseId}
                      className={`lern-history-item ${
                        activeSessionId === session._id ? "is-active" : ""
                      }`}
                      title={session.title}
                    >
                      <span className="lern-history-icon">
                        {session.mode === "agent" ? "🔧" : "💬"}
                      </span>
                      <span className="lern-history-text">
                        <span className="lern-ellipsis">{session.title}</span>
                        <span className="lern-history-meta">
                          {formatRelative(session.updatedAt)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
