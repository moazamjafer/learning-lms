"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RoleGuard } from "@/components/RoleGuard";
import LernChat, { type LernChatHandle } from "@/components/LernChat";
import LernSidebar from "@/components/lern/LernSidebar";
import { apiFetch } from "@/lib/api";
import type { AccessibleCourse, RecentSession } from "@/lib/chat-client";

function LernWorkspace() {
  const searchParams = useSearchParams();
  const chatRef = useRef<LernChatHandle>(null);

  const [courses, setCourses] = useState<AccessibleCourse[]>([]);
  const [recentSessions, setRecentSessions] = useState<RecentSession[]>([]);
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadCourses = useCallback(async () => {
    try {
      const res = await apiFetch<{ courses: AccessibleCourse[] }>("/chat/courses");
      setCourses(res.courses);
      const requested = searchParams.get("courseId");
      setActiveCourseId((current) => {
        if (current && res.courses.some((c) => c._id === current)) return current;
        if (requested && res.courses.some((c) => c._id === requested)) return requested;
        return res.courses[0]?._id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load courses");
    }
  }, [searchParams]);

  const loadRecent = useCallback(async () => {
    try {
      const res = await apiFetch<{ sessions: RecentSession[] }>("/chat/sessions");
      setRecentSessions(res.sessions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load conversations");
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await Promise.all([loadCourses(), loadRecent()]);
      setLoading(false);
    })();
  }, [loadCourses, loadRecent]);

  const handleSelectCourse = (courseId: string) => {
    setActiveCourseId(courseId);
    setActiveSessionId(null);
    setDrawerOpen(false);
    // LernChat remounts via `key`, so the previously loaded conversation is dropped.
  };

  const handleSelectSession = (session: RecentSession) => {
    if (session.courseId?._id) setActiveCourseId(session.courseId._id);
    setActiveSessionId(session._id);
    setDrawerOpen(false);
  };

  const handleCreate = async () => {
    await chatRef.current?.createSession();
    void loadRecent();
    setDrawerOpen(false);
  };

  const handleDeleteSession = async (session: RecentSession) => {
    setError("");
    try {
      // The sidebar already asked for confirmation inline. Using window.confirm
      // here fails silently in embedded webviews, which was why delete appeared
      // to do nothing.
      await apiFetch(`/chat/sessions/${session._id}`, { method: "DELETE" });
      if (activeSessionId === session._id) setActiveSessionId(null);
      await loadRecent();
      // Resync the chat's own session list so the deleted entry cannot be
      // re-selected from stale state.
      await chatRef.current?.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete conversation");
    }
  };

  const activeCourse = courses.find((course) => course._id === activeCourseId) ?? null;

  return (
    <RoleGuard>
      <main className="container">
        <div className="between">
          <div>
            <h1>Lern</h1>
            <p className="muted mt-1">
              Your AI study companion — ask questions or let it reason step by step.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="btn btn-secondary btn-sm"
            aria-expanded={drawerOpen}
            aria-controls="lern-drawer"
          >
            ☰ Conversations
          </button>
        </div>

        {error && <div className="alert alert-error mt-2">{error}</div>}

        {!loading && courses.length === 0 ? (
          <div className="card mt-3">
            <h2>No courses available</h2>
            <p className="muted mt-1">
              Lern works per-course. Enrol in a course (or create one as a teacher) to start
              chatting.
            </p>
            <Link href="/" className="btn mt-2">
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="lern-shell mt-3">
            <LernSidebar
              courses={courses}
              recentSessions={recentSessions}
              activeCourseId={activeCourseId}
              activeSessionId={activeSessionId}
              onSelectCourse={handleSelectCourse}
              onSelectSession={handleSelectSession}
              onDeleteSession={handleDeleteSession}
              onCreate={handleCreate}
              loading={loading}
              open={drawerOpen}
              onClose={() => setDrawerOpen(false)}
            />

            <div className="lern-main">
              {activeCourse ? (
                <LernChat
                  key={activeCourse._id}
                  ref={chatRef}
                  courseId={activeCourse._id}
                  courseTitle={activeCourse.title}
                  sessionId={activeSessionId}
                  onSessionChange={setActiveSessionId}
                  showSessionBar={false}
                />
              ) : (
                <div className="card">Pick a course to start chatting with Lern.</div>
              )}
            </div>
          </div>
        )}
      </main>
    </RoleGuard>
  );
}

export default function LernPage() {
  return (
    <Suspense
      fallback={
        <main className="container">
          <div className="card">Loading Lern…</div>
        </main>
      }
    >
      <LernWorkspace />
    </Suspense>
  );
}
