"use client";

import { useEffect, useRef } from "react";
import LernMarkdown from "@/components/LernMarkdown";
import type { ChatMessage } from "@/lib/chat-client";

function ToolSteps({ message }: { message: ChatMessage }) {
  if (!message.toolSteps || message.toolSteps.length === 0) return null;

  return (
    <details className="lern-steps">
      <summary>{message.toolSteps.length} step(s)</summary>
      {message.toolSteps.map((step, index) => (
        <div key={index}>
          {step.type === "reasoning" && <>💭 {step.content}</>}
          {step.type === "tool_call" && (
            <>🔧 {step.toolCall?.name}({JSON.stringify(step.toolCall?.arguments ?? {})})</>
          )}
          {step.type === "tool_result" && <>📤 {step.result}</>}
        </div>
      ))}
    </details>
  );
}

export default function LernTranscript({
  messages,
  sending,
  courseId,
  courseTitle,
}: {
  messages: ChatMessage[];
  sending: boolean;
  /** Null = general Lern chat; set = scoped to one course. */
  courseId: string | null;
  courseTitle: string;
}) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  return (
    <div className="lern-transcript">
      {messages.length === 0 && (
        <div style={{ padding: "1.5rem 0.5rem", maxWidth: 520 }}>
          {courseId ? (
            <>
              <h3 style={{ fontSize: "1.35rem", marginBottom: "0.4rem" }}>
                Let&apos;s learn about {courseTitle}
              </h3>
              <p className="muted" style={{ fontSize: "0.88rem" }}>
                Ask me anything about this course — its lessons, concepts, examples, or a
                practice problem. I&apos;ll answer from the course material first.
              </p>
            </>
          ) : (
            <>
              <h3 style={{ fontSize: "1.35rem", marginBottom: "0.4rem" }}>
                What should we learn today?
              </h3>
              <p className="muted" style={{ fontSize: "0.88rem" }}>
                I&apos;m Lern, your general tutor — ask about maths, science, programming,
                exams, or any topic. To chat about one course specifically, open it and use
                its Ask Lern button.
              </p>
            </>
          )}
        </div>
      )}

      {messages.map((message) =>
        message.role === "user" ? (
          <div key={message._id} className="lern-msg lern-msg-user">
            {message.content}
          </div>
        ) : (
          <div key={message._id} className="lern-msg lern-msg-ai">
            <LernMarkdown content={message.content} />
            <ToolSteps message={message} />
          </div>
        ),
      )}

      {sending && <div className="lern-thinking">Lern is thinking…</div>}
      <div ref={endRef} />
    </div>
  );
}
