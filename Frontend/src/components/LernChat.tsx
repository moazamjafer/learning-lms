"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import LernMarkdown from "@/components/LernMarkdown";

type Mode = "chat" | "agent";

interface ChatMessage {
  _id: string;
  role: "user" | "assistant" | "system";
  content: string;
  mode?: Mode;
  toolSteps?: unknown[];
  createdAt: string;
}

interface ChatSession {
  _id: string;
  courseId: string;
  userId: string;
  title: string;
  mode: Mode;
  createdAt: string;
  updatedAt: string;
}

const stepIcon: Record<string, string> = {
  reasoning: "💭",
  tool_call: "🔧",
  tool_result: "📤",
};

export default function LernChat({ courseId, courseTitle }: { courseId: string; courseTitle: string }) {
  const [mode, setMode] = useState<Mode>("chat");
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const \[sending, setSending\] = useState\(false\);\\n  const \[error, setError\] = useState\(""\);\\n  const \[selectedFiles, setSelectedFiles\] = useState<File[]>(\[\]);\\n  const \[uploadedFileRefs, setUploadedFileRefs\] = useState<\{ id: string; name: string; size: number; url: string \}[]>(\[\]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadSessions = useCallback(async () => {
    try {
      const res = await apiFetch<{ sessions: ChatSession[] }>(`/chat/sessions/${courseId}`);
      setSessions(res.sessions);
      if (res.sessions.length > 0 && !activeSessionId) {
        setActiveSessionId(res.sessions[0]._id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sessions");
    }
  }, [courseId, activeSessionId]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }
    (async () => {
      try {
        const res = await apiFetch<{ messages: ChatMessage[] }>(`/chat/sessions/${activeSessionId}/messages`);
        setMessages(res.messages);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load messages");
      }
    })();
  }, [activeSessionId]);

  const createSession = useCallback(async () => {
    try {
      const res = await apiFetch<{ session: ChatSession }>("/chat/sessions", {
        method: "POST",
        body: JSON.stringify({ courseId, mode }),
      });
      setSessions([res.session, ...sessions]);
      setActiveSessionId(res.session._id);
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create session");
    }
  }, [courseId, mode, sessions]);

  const sendMessage = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !activeSessionId) return;

    const optimistic: ChatMessage = {
      _id: `temp-${Date.now()}`,
      role: "user",
      content: input,
      mode,
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, optimistic]);
    setInput("");
    setSending(true);
    setError("");

    try {
      const res = await apiFetch<{
        assistantMessage: { _id: string; role: string; content: string; steps: unknown[]; createdAt: string };
      }>(`/chat/sessions/${activeSessionId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: input, mode, fileIds: uploadedFileRefs.map(f => f.id) }),
      });
      setMessages(prev => [
        ...prev.filter(m => m._id !== optimistic._id),
        {
          _id: res.assistantMessage._id,
          role: res.assistantMessage.role as ChatMessage["role"],
          content: res.assistantMessage.content,
          mode,
          toolSteps: res.assistantMessage.steps,
          createdAt: res.assistantMessage.createdAt,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  }, [input, activeSessionId, mode, sessions, uploadedFileRefs]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Save file records when files are selected
  useEffect(() => {
    if (selectedFiles.length === 0) return;
    // Save each selected file record to the backend
    selectedFiles.forEach(async file => {
      try {
        const formData = new FormData();
        formData.append("originalName", file.name);
        formData.append("mimeType", file.type);
        formData.append("size", file.size.toString());
        // We'll use a placeholder URL since Cloudinary upload requires signed URLs
        // In production, the frontend would upload to Cloudinary first
        const res = await apiFetch<{ url: string; publicId: string }>("/chat/sessions/" + activeSessionId + "/files", {
          method: "POST",
          body: JSON.stringify({
            originalName: file.name,
            mimeType: file.type,
            size: file.size,
            url: URL.createObjectURL(file),
            publicId: "placeholder_" + Date.now(),
          }),
        });
        // Update the ref with the saved record's id and url
        setUploadedFileRefs(prev => [...prev, { id: "temp_" + Date.now(), name: file.name, size: file.size, url: URL.createObjectURL(file) }]);
      } catch (err) {
        console.error("Failed to save file record", err);
      }
    });
  }, [selectedFiles, activeSessionId, apiFetch]);

  return (
    <section className="card lern-chat" style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <div className="between" style={{ padding: "0.75rem 1rem", borderBottom: "1px solid var(--border)" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.95rem", letterSpacing: "-0.01em" }}>🤖 Lern</div>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>{courseTitle}</div>
        </div>
        <div style={{ display: "flex", gap: "0.4rem" }}>
          <button
            onClick={() => setMode("chat")}
            className={`btn btn-sm ${mode === "chat" ? "btn-accent" : "btn-secondary"}`}
          >
            Chat
          </button>
          <button
            onClick={() => setMode("agent")}
            className={`btn btn-sm ${mode === "agent" ? "btn-accent" : "btn-secondary"}`}
          >
            Agent
          </button>
        </div>
      </div>

      {error && (
        <div className=\"alert alert-error\" style={{ padding: \"0.5rem 1rem\", margin: 0 }}>{error}</div>
      )}


      {error && (
        <div className="alert alert-error" style={{ padding: "0.5rem 1rem", margin: 0 }}>{error}</div>
      )}

      <div style={{ padding: "0.5rem 1rem 0" }}>
        {sessions.length === 0 ? (
          <button onClick={createSession} className="btn btn-secondary btn-sm" style={{ width: "100%" }}>
            Start New Chat
          </button>
        ) : (
          <div style={{ display: "flex", gap: "0.4rem", overflowX: "auto", marginBottom: "0.6rem", paddingBottom: "0.4rem" }}>
            {sessions.map(s => (
              <button
                key={s._id}
                onClick={() => setActiveSessionId(s._id)}
                className={`btn btn-sm ${activeSessionId === s._id ? "btn-accent" : "btn-secondary"}`}
                style={{ whiteSpace: "nowrap" }}
              >
                {s.mode === "agent" ? "🔧" : "💬"} {s.title}
              </button>
            ))}
            <button onClick={createSession} className="btn btn-sm">+ New</button>
          </div>
        )}
      </div>

      <div style={{ padding: "0.5rem 1rem", background: "var(--bg-elevated)", borderRadius: 12, marginBottom: "0.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <input
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png"
            style={{ display: "none" }}
            onChange={e => setSelectedFiles(e.target.files)}
          />
          <button
            onClick={() => setSelectedFiles(prev => prev.filter(f => f.name !== window.event.target.name))}
            className="btn btn-sm btn-outline"
            style={{ display: "none" }}
          >
            Remove
          </button>
          <span className="muted" style={{ fontSize: "0.8rem" }}>
            {selectedFiles.length} file(s) selected
          </span>
        </div>
        {selectedFiles.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.4rem" }}>
            {selectedFiles.map((file, idx) => (
              <div
                key={idx}
                style={{
                  background: "var(--border)",
                  borderRadius: 999,
                  padding: "0.3rem 0.6rem",
                  fontSize: "0.75rem",
                  color: "var(--text-muted)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {file.name.length > 20 ? file.name.substring(0, 20) + "…" : file.name}
                <button
                  onClick={() =>
                    setSelectedFiles(selectedFiles.filter((_, i) => i !== idx))
                  }
                  style={{ marginLeft: "0.4rem", background: "none", border: "none", color: "var(--text-muted)", fontSize: "0.75rem", cursor: "pointer" }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <button
          onClick={() => setSelectedFiles([])}
          className="btn btn-sm btn-outline"
          style={{ marginTop: "0.5rem", width: "100%" }}
          disabled={selectedFiles.length === 0}
        >
          Clear selection
        </button>
      </div>
      <div style={{ padding: \"0.5rem 1rem 0\" }}>
        {sessions.length === 0 ? (
          <button onClick={createSession} className=\"btn btn-secondary btn-sm\" style={{ width: \"100%\" }}>
            Start New Chat
          </button>
        ) : (
          <div style={{ display: \"flex\", gap: \"0.4rem\", overflowX: \"auto\", marginBottom: \"0.6rem\", paddingBottom: \"0.4rem\" }}>
            {sessions.map(s => (
              <button
                key={s._id}
                onClick={() => setActiveSessionId(s._id)}
                className={\tn btn-sm \\}
                style={{ whiteSpace: \"nowrap\" }}
              >
                {s.mode === \"agent\" ? \"🔧\" : \"💬\"} {s.title}
              </button>
            ))}
            <button onClick={createSession} className=\"btn btn-sm\">+ New</button>
          </div>
        )}
      </div>

      {/* File upload area */}
      <div style={{ padding: \"0.5rem 1rem\", background: \"var(--bg-elevated)\", borderRadius: 12, marginBottom: \"0.5rem\" }}>
        <div style={{ display: \"flex\", alignItems: \"center\", gap: \"0.5rem\" }}>
          <button
            onClick={() => setSelectedFiles(prev => [...prev, ...window.event.target.files])}
            className=\"btn btn-sm btn-outline\"
            style={{ display: \"none\" }}
          >
            <input
              type=\"file\"
              multiple
              onChange={e => setSelectedFiles(e.target.files)}
              accept=\".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.png\"
            />
          </button>
          <button
            onClick={() => setSelectedFiles(prev => prev.filter(f => f.name !== window.event.target.name))}
            className=\"btn btn-sm btn-outline\"
            style={{ display: \"none\" }}
          >
            Remove
          </button>
          <span className=\"muted\" style={{ fontSize: \"0.8rem\" }}>
            {selectedFiles.length} file(s) selected
          </span>
        </div>
        {selectedFiles.length > 0 && (
          <div style={{ display: \"flex\", flexWrap: \"wrap\", gap: \"0.4rem\", marginTop: \"0.4rem\" }}>
            {selectedFiles.map((file, idx) => (
              <div
                key={idx}
                style={{
                  background: \"var(--border)\",
                  borderRadius: 999,
                  padding: \"0.3rem 0.6rem\",
                  fontSize: \"0.75rem\",
                  color: \"var(--text-muted)\",
                  whiteSpace: \"nowrap\",
                  overflow: \"hidden\",
                  textOverflow: \"ellipsis\",
                }}
              >
                {file.name.length > 20 ? file.name.substring(0, 20) + \"…\" : file.name}
                <button
                  onClick={() =>
                    setSelectedFiles(
                      selectedFiles.filter((_, i) => i !== idx)
                    )
                  }
                  style={{
                    marginLeft: \"0.4rem\",
                    background: \"none\",
                    border: \"none\",
                    color: \"var(--text-muted)\",
                    fontSize: \"0.75rem\",
                    cursor: \"pointer\",
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <button
          onClick={() => setSelectedFiles([])}
          className=\"btn btn-sm btn-outline\"
          style={{ marginTop: \"0.5rem\", width: \"100%\" }}
          disabled={selectedFiles.length === 0}
        >
          Clear selection
        </button>
      </div>
        <div className="alert alert-error" style={{ padding: "0.5rem 1rem", margin: 0 }}>{error}</div>
      )}

      <div style={{ padding: "0.5rem 1rem 0" }}>
        {sessions.length === 0 ? (
          <button onClick={createSession} className="btn btn-secondary btn-sm" style={{ width: "100%" }}>
            Start New Chat
          </button>
        ) : (
          <div style={{ display: "flex", gap: "0.4rem", overflowX: "auto", marginBottom: "0.6rem", paddingBottom: "0.4rem" }}>
            {sessions.map(s => (
              <button
                key={s._id}
                onClick={() => setActiveSessionId(s._id)}
                className={`btn btn-sm ${activeSessionId === s._id ? "btn-accent" : "btn-secondary"}`}
                style={{ whiteSpace: "nowrap" }}
              >
                {s.mode === "agent" ? "🔧" : "💬"} {s.title}
              </button>
            ))}
            <button onClick={createSession} className="btn btn-sm">+ New</button>
          </div>
        )}
      </div>

      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "1rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.75rem",
        }}
      >
        {messages.map(msg => (
          <div
            key={msg._id}
            style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}
          >
            {msg.role === "user" ? (
              <div
                style={{
                  padding: "0.6rem 0.9rem",
                  background: "linear-gradient(135deg, var(--primary), #4f46e5)",
                  color: "#fff",
                  borderRadius: 12,
                  maxWidth: "80%",
                  alignSelf: "flex-end",
                  fontSize: "0.92rem",
                  whiteSpace: "pre-wrap",
                }}
              >
                {msg.content}
              </div>
            ) : (
              <div style={{ alignSelf: "flex-start" }}>
                <div
                  style={{
                    padding: "0.6rem 0.9rem",
                    background: "linear-gradient(135deg, #10b981, #059669)",
                    color: "#fff",
                    borderRadius: 12,
                    maxWidth: "85%",
                    fontSize: "0.92rem",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  <LernMarkdown content={msg.content} />
                </div>
                {msg.mode === "agent" && msg.toolSteps && msg.toolSteps.length > 0 && (
                  <div style={{ marginTop: "0.4rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                    {msg.toolSteps.map((step: unknown, i: number) => {
                      const s = step as { type: string; content?: string; toolCall?: { name: string; arguments: unknown }; result?: string };
                      const icon = stepIcon[s.type] ?? "•";
                      if (s.type === "reasoning") {
                        return (
                          <div key={i} style={{ fontSize: "0.82rem", color: "var(--text-muted)", paddingLeft: "0.5rem" }}>
                            <span style={{ marginRight: "0.3rem" }}>{icon}</span>{" "}
                            {s.content}
                          </div>
                        );
                      }
                      if (s.type === "tool_call") {
                        return (
                          <div key={i} style={{ fontSize: "0.82rem", color: "var(--cyan)", paddingLeft: "0.5rem" }}>
                            <span style={{ marginRight: "0.3rem" }}>{icon}</span>{" "}
                            <strong>{s.toolCall?.name}</strong>({JSON.stringify(s.toolCall?.arguments ?? {})})
                          </div>
                        );
                      }
                      if (s.type === "tool_result") {
                        return (
                          <div key={i} style={{ fontSize: "0.82rem", color: "var(--text-muted)", paddingLeft: "0.5rem" }}>
                            <span style={{ marginRight: "0.3rem" }}>{icon}</span>{" "}
                            {s.result}
                          </div>
                        );
                      }
                      return null;
                    })}
                  </div>
                )}
                {uploadedFileRefs.length > 0 && (
                  <div style={{ marginTop: "0.4rem", display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                    {uploadedFileRefs.map((ref, i) => (
                      <div
                        key={i}
                        style={{
                          fontSize: "0.75rem",
                          color: "var(--text-muted)",
                          paddingLeft: "0.5rem",
                        }}
                      >
                        <span style={{ marginRight: "0.3rem" }}>{"📄"}</span>{" "}
                        {ref.name} ({ref.size > 1024 ? (ref.size / 1024).toFixed(1) + " KB" : ref.size + " bytes"})
                        <button
                          onClick={() => setSelectedFiles(prev => prev.filter(f => f.id !== ref.id))}
                          style={{
                            marginLeft: "0.8rem",
                            background: "none",
                            border: "none",
                            color: "var(--text-muted)",
                            fontSize: "0.75rem",
                            cursor: "pointer",
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form
        onSubmit={sendMessage}
        style={{ padding: "0.75rem 1rem", borderTop: "1px solid var(--border)", display: "flex", gap: "0.5rem", background: "var(--bg-elevated)", borderBottomLeftRadius: 18, borderBottomRightRadius: 18 }}
      >
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder={mode === "agent" ? "e.g. solve this numerical…, explain X with analogy…" : "Ask Lern about this course…"}
          disabled={sending || !activeSessionId}
          className="input"
          style={{ flex: 1 }}
        />
        <button
          type="submit"
          disabled={sending || !input.trim() || !activeSessionId}
          className="btn btn-sm btn-accent"
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </form>
    </section>
  );
}







