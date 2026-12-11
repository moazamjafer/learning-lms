"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { apiFetch } from "@/lib/api";
import LernTranscript from "@/components/lern/LernTranscript";
import LernSessionBar from "@/components/lern/LernSessionBar";
import {
  MAX_FILE_BYTES,
  formatBytes,
  readTextFile,
  uploadToCloudinary,
  type ChatMessage,
  type ChatMode,
  type ChatSession,
  type StoredFile,
  type UploadSignature,
} from "@/lib/chat-client";

export interface LernChatHandle {
  createSession: () => Promise<void>;
  /** Reloads sessions + messages, e.g. after a conversation was deleted elsewhere. */
  refresh: () => Promise<void>;
}

interface LernChatProps {
  /** Null = general Lern chat, not tied to any course. */
  courseId: string | null;
  courseTitle: string;
  sessionId?: string | null;
  onSessionChange?: (id: string | null) => void;
  showSessionBar?: boolean;
  compact?: boolean;
}

const LernChat = forwardRef<LernChatHandle, LernChatProps>(function LernChat(
  { courseId, courseTitle, sessionId, onSessionChange, showSessionBar = false, compact = false },
  ref,
) {
  const [mode, setMode] = useState<ChatMode>("chat");
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(sessionId ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeSessionIdRef = useRef<string | null>(activeSessionId);
  const requestedSessionIdRef = useRef<string | null>(sessionId ?? null);
  const onSessionChangeRef = useRef(onSessionChange);

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  useEffect(() => {
    onSessionChangeRef.current = onSessionChange;
  }, [onSessionChange]);

  useEffect(() => {
    if (sessionId === undefined) return;
    requestedSessionIdRef.current = sessionId;
    setActiveSessionId(sessionId);
  }, [sessionId]);

  const selectSession = useCallback((id: string | null) => {
    setActiveSessionId(id);
    onSessionChangeRef.current?.(id);
  }, []);

  // Expanded mode: Escape closes it, and the page behind must not scroll.
  useEffect(() => {
    if (!expanded) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [expanded]);

  const loadSessions = useCallback(async () => {
    try {
      const res = await apiFetch<{ sessions: ChatSession[] }>(
        courseId ? `/chat/sessions/${courseId}` : "/chat/sessions/general",
      );
      setSessions(res.sessions);

      const exists = (id: string | null) => Boolean(id) && res.sessions.some((s) => s._id === id);
      const requested = requestedSessionIdRef.current;
      const current = activeSessionIdRef.current;

      let next: string | null;
      if (exists(requested)) next = requested;
      else if (exists(current)) next = current;
      else next = res.sessions[0]?._id ?? null;

      setActiveSessionId(next);
      if (next !== requested) onSessionChangeRef.current?.(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load chats");
    }
  }, [courseId]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    const active = sessions.find((session) => session._id === activeSessionId);
    if (active) setMode(active.mode);
  }, [activeSessionId, sessions]);

  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      setFiles([]);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const [messageRes, fileRes] = await Promise.all([
          apiFetch<{ messages: ChatMessage[] }>(`/chat/sessions/${activeSessionId}/messages`),
          apiFetch<{ files: StoredFile[] }>(`/chat/sessions/${activeSessionId}/files`),
        ]);
        if (cancelled) return;
        setMessages(messageRes.messages);
        setFiles(fileRes.files);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load chat");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeSessionId]);

  const createSession = useCallback(async () => {
    setError("");
    try {
      const res = await apiFetch<{ session: ChatSession }>("/chat/sessions", {
        method: "POST",
        body: JSON.stringify({ courseId, mode }),
      });
      setSessions((prev) => [res.session, ...prev]);
      selectSession(res.session._id);
      setMessages([]);
      setFiles([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create chat");
    }
  }, [courseId, mode, selectSession]);

  useImperativeHandle(ref, () => ({ createSession, refresh: loadSessions }), [
    createSession,
    loadSessions,
  ]);

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    const content = input.trim();
    if (!content) return;
    if (sending) return;

    // Auto-start a conversation on first message so there is no dead-end state.
    const targetSessionId = activeSessionId ?? (await createSessionAndGetId());
    if (!targetSessionId) return;

    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { _id: tempId, role: "user", content, mode, createdAt: new Date().toISOString() },
    ]);
    setInput("");
    setSending(true);
    setError("");

    try {
      const res = await apiFetch<{
        userMessage: { _id: string; role: string; content: string; createdAt: string };
        assistantMessage: {
          _id: string;
          role: string;
          content: string;
          steps: ChatMessage["toolSteps"];
          createdAt: string;
        };
      }>(`/chat/sessions/${targetSessionId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content, mode, fileIds: files.map((file) => file._id) }),
      });

      setMessages((prev) => [
        ...prev.map((message) =>
          message._id === tempId
            ? { ...message, _id: res.userMessage._id, createdAt: res.userMessage.createdAt }
            : message,
        ),
        {
          _id: res.assistantMessage._id,
          role: "assistant",
          content: res.assistantMessage.content,
          mode,
          toolSteps: res.assistantMessage.steps,
          createdAt: res.assistantMessage.createdAt,
        },
      ]);
      void loadSessions();
    } catch (err) {
      setMessages((prev) => prev.filter((message) => message._id !== tempId));
      setInput(content);
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  /** Creates a session and returns its id (used by the first send). */
  const createSessionAndGetId = async (): Promise<string | null> => {
    setError("");
    try {
      const res = await apiFetch<{ session: ChatSession }>("/chat/sessions", {
        method: "POST",
        body: JSON.stringify({ courseId, mode }),
      });
      setSessions((prev) => [res.session, ...prev]);
      selectSession(res.session._id);
      return res.session._id;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create chat");
      return null;
    }
  };

  const handleFiles = async (chosen: File[]) => {
    let targetSessionId = activeSessionId;
    if (!targetSessionId) {
      targetSessionId = await createSessionAndGetId();
      if (!targetSessionId) return;
    }

    setUploading(true);
    setError("");
    try {
      for (const file of chosen) {
        if (file.size > MAX_FILE_BYTES) {
          setError(`${file.name} is larger than ${formatBytes(MAX_FILE_BYTES)}.`);
          continue;
        }
        const signature = await apiFetch<UploadSignature>(
          `/chat/sessions/${targetSessionId}/files/signature`,
          { method: "POST" },
        );
        const uploaded = await uploadToCloudinary(file, signature);
        const extractedText = await readTextFile(file);
        const saved = await apiFetch<{ file: StoredFile }>(
          `/chat/sessions/${targetSessionId}/files`,
          {
            method: "POST",
            body: JSON.stringify({
              originalName: file.name,
              mimeType: file.type || "application/octet-stream",
              size: file.size,
              url: uploaded.url,
              publicId: uploaded.publicId,
              extractedText,
            }),
          },
        );
        setFiles((prev) =>
          prev.some((item) => item._id === saved.file._id) ? prev : [saved.file, ...prev],
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "File upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      {expanded && (
        <div
          className="lern-expand-scrim"
          onClick={() => setExpanded(false)}
          aria-hidden="true"
        />
      )}
      <section
        className={`lern-chat ${expanded ? "is-expanded" : ""}`}
        style={
          expanded
            ? undefined
            : {
                display: "flex",
                flexDirection: "column",
                height: "100%",
                minHeight: compact ? 420 : "70vh",
                overflow: "hidden",
                background: "var(--bg-card)",
                borderRadius: 16,
                border: "1px solid var(--border)",
              }
        }
      >
        <header className="lern-chat-head">
          <div className="lern-chat-title">
            <strong>Lern</strong>
            <span className="lern-ellipsis">{courseTitle}</span>
          </div>
          <div className="lern-chat-actions">
            <div className="lern-segmented" role="group" aria-label="Mode">
              {(["chat", "agent"] as ChatMode[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setMode(option)}
                  className={mode === option ? "is-active" : ""}
                >
                  {option === "chat" ? "Chat" : "Agent"}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="lern-icon-btn"
              onClick={createSession}
              title="New chat"
              aria-label="New chat"
            >
              +
            </button>
            <button
              type="button"
              className="lern-icon-btn"
              onClick={() => setExpanded((prev) => !prev)}
              title={expanded ? "Exit full screen" : "Expand chat"}
              aria-label={expanded ? "Exit full screen" : "Expand chat"}
              aria-pressed={expanded}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {expanded ? (
                  <path d="M9 4H4v5h2V6h3V4zm6 0v2h3v3h2V4h-5zM4 15v5h5v-2H6v-3H4zm14 0v3h-3v2h5v-5h-2z" />
                ) : (
                  <path d="M4 4h7v2H6v5H4V4zm9 0h7v7h-2V6h-5V4zM4 13h2v5h5v2H4v-7zm14 0h2v7h-7v-2h5v-5z" />
                )}
              </svg>
            </button>
          </div>
        </header>

      {showSessionBar && (
        <LernSessionBar
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelect={selectSession}
          onCreate={createSession}
        />
      )}

      {error && <div className="lern-chat-error">{error}</div>}

      <LernTranscript
        messages={messages}
        sending={sending}
        courseId={courseId}
        courseTitle={courseTitle}
      />

      {files.length > 0 && (
        <div className="lern-chat-files">
          {files.map((file) => (
            <a key={file._id} href={file.url} target="_blank" rel="noopener noreferrer">
              📄 {file.originalName}
            </a>
          ))}
        </div>
      )}

      <form className="lern-composer" onSubmit={sendMessage}>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.txt,.md,.jpg,.jpeg,.png"
          style={{ display: "none" }}
          onChange={(event) => {
            const chosen = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (chosen.length > 0) void handleFiles(chosen);
          }}
        />
        <button
          type="button"
          className="lern-icon-btn"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          title="Attach file"
          aria-label="Attach file"
        >
          {uploading ? "…" : "📎"}
        </button>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void sendMessage(event as unknown as FormEvent);
            }
          }}
          placeholder={
            mode === "agent"
              ? "Ask Lern to solve or explain…"
              : courseId
                ? `Message Lern about ${courseTitle}…`
                : "What should we learn today?"
          }
          rows={1}
          disabled={sending}
          className="lern-input"
        />
        <button
          type="submit"
          className="lern-send-btn"
          disabled={sending || !input.trim()}
          aria-label="Send"
        >
          {sending ? "…" : "↑"}
        </button>
      </form>
      </section>
    </>
  );
});

export default LernChat;
