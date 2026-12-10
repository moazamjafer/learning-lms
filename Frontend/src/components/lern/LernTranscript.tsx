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
  hasSession,
}: {
  messages: ChatMessage[];
  sending: boolean;
  hasSession: boolean;
}) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  return (
    <div className="lern-transcript">
      {messages.length === 0 && (
        <p className="muted" style={{ fontSize: "0.85rem" }}>
          {hasSession
            ? "Ask anything about this course."
            : "Send a message to start a conversation."}
        </p>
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
