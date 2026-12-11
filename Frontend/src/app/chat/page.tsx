"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RoleGuard } from "@/components/RoleGuard";
import LernChat, { type LernChatHandle } from "@/components/LernChat";
import LernSidebar from "@/components/lern/LernSidebar";
import { apiFetch } from "@/lib/api";
import type { AccessibleCourse, RecentSession } from "@/lib/chat-client";
import type { CourseDetail } from "@/lib/types";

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
      let allCourses = res.courses;
      const requested = searchParams.get("courseId");

      // A course deep-linked from the watch studio may not be in the accessible
      // list (e.g. the viewer is not enrolled). Fetch its title so Lern can open
      // scoped to that course anyway; any logged-in user may chat about a
      // published course.
      if (requested && !allCourses.some((c) => c._id === requested)) {
        try {
          const detail = await apiFetch<{ course: CourseDetail }>(`/courses/${requested}`);
          allCourses = [
            { _id: detail.course._id, title: detail.course.title, status: detail.course.status },
            ...allCourses,
          ];
        } catch {
          // Not fetchable (draft/deleted) — fall through to accessible/general.
        }
      }

      setCourses(allCourses);
      setActiveCourseId((current) => {
        if (current && allCourses.some((c) => c._id === current)) return current;
        if (requested && allCourses.some((c) => c._id === requested)) return requested;
        // Default landing is the general chat; course scope comes from the
        // course's own Ask Lern button / ?courseId= deep link, or the sidebar.
        return null;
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

  const handleSelectCourse = (courseId: string | null) => {
    setActiveCourseId(courseId);
    setActiveSessionId(null);
    setDrawerOpen(false);
    // LernChat remounts via `key`, so the previously loaded conversation is dropped.
  };

  const handleSelectSession = (session: RecentSession) => {
    setActiveCourseId(session.courseId?._id ?? null);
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

        {loading ? (
          <div className="card mt-3">Loading Lern…</div>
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
              <LernChat
                key={activeCourse?._id ?? "general"}
                ref={chatRef}
                courseId={activeCourse?._id ?? null}
                courseTitle={activeCourse?.title ?? "General topics — ask me anything"}
                sessionId={activeSessionId}
                onSessionChange={setActiveSessionId}
                showSessionBar={false}
              />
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
