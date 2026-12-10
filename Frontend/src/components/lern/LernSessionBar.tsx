"use client";

import type { ChatSession } from "@/lib/chat-client";

export default function LernSessionBar({
  sessions,
  activeSessionId,
  onSelect,
  onCreate,
}: {
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelect: (sessionId: string) => void;
  onCreate: () => void;
}) {
  return (
    <div style={{ padding: "0.5rem 1rem 0" }}>
      {sessions.length === 0 ? (
        <button
          type="button"
          onClick={onCreate}
          className="btn btn-secondary btn-sm"
          style={{ width: "100%" }}
        >
          Start New Chat
        </button>
      ) : (
        <div
          style={{
            display: "flex",
            gap: "0.4rem",
            overflowX: "auto",
            marginBottom: "0.6rem",
            paddingBottom: "0.4rem",
          }}
        >
          {sessions.map((session) => (
            <button
              key={session._id}
              type="button"
              onClick={() => onSelect(session._id)}
              className={`btn btn-sm ${
                activeSessionId === session._id ? "btn-accent" : "btn-secondary"
              }`}
              style={{ whiteSpace: "nowrap" }}
            >
              {session.mode === "agent" ? "🔧" : "💬"} {session.title}
            </button>
          ))}
          <button type="button" onClick={onCreate} className="btn btn-sm">
            + New
          </button>
        </div>
      )}
    </div>
  );
}
