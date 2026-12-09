"use client";

import React from "react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import mermaid from "mermaid";

interface LernMarkdownProps {
  content: string;
}

mermaid.initialize({
  startOnLoad: false,
  theme: "dark",
  securityLevel: "loose",
  fontFamily: "Inter, system-ui, sans-serif",
  themeVariables: {
    primaryColor: "#6366f1",
    primaryTextColor: "#fff",
    primaryBorderColor: "#6366f1",
    lineColor: "#94a3b8",
    secondaryColor: "#10b981",
    tertiaryColor: "#38bdf8",
  },
});

export default function LernMarkdown({ content }: LernMarkdownProps) {
  const [mermaidReady, setMermaidReady] = useState(false);
  const diagramsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setMermaidReady(true);
  }, []);

  useEffect(() => {
    if (!mermaidReady) return;
    const els = document.querySelectorAll<HTMLElement>("[data-mermaid]");
    els.forEach((el) => {
      const id = el.id;
      const code = el.dataset.mermaid ?? "";
      if (!id || !code || diagramsRef.current.has(id)) return;
      mermaid.render(id, code).then(({ svg }) => {
        el.innerHTML = svg;
        diagramsRef.current.add(id);
      });
    });
  }, [content, mermaidReady]);

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        code: ({ node, inline, className, children, ...props }: any) => {
          const match = /language-(\w+)/.exec(className ?? "");
          if (!inline && match?.[1] === "mermaid") {
            const id = `mermaid-${Math.random().toString(36).slice(2)}`;
            return (
              <div
                key={props.key}
                data-mermaid={String(node?.value ?? "")}
                id={id}
                style={{
                  margin: "1rem 0",
                  padding: "1rem",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  background: "var(--bg-card)",
                  overflow: "auto",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontSize: "0.8rem",
                    color: "var(--text-muted)",
                    marginBottom: "0.5rem",
                  }}
                >
                  🧠 Mermaid diagram (mindmap / flowchart)
                </div>
                <div id={id} style={{ minHeight: "200px" }} />
              </div>
            );
          }
          return (
            <pre {...props} style={{ ...props.style, overflowX: "auto" }}>
              <code>{children}</code>
            </pre>
          );
        },
        table: () => (
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              margin: "1rem 0",
              fontSize: "0.9rem",
            }}
          />
        ),
        th: () => (
          <th
            style={{
              border: "1px solid var(--border)",
              padding: "0.5rem 0.75rem",
              background: "var(--bg-elevated)",
              color: "var(--cyan)",
              fontWeight: 600,
            }}
          />
        ),
        td: () => (
          <td
            style={{
              border: "1px solid var(--border)",
              padding: "0.5rem 0.75rem",
              color: "var(--text)",
            }}
          />
        ),
        tr: () => <tr />,
        thead: () => <thead />,
        tbody: () => <tbody />,
      }}
    >
      {content}
    </ReactMarkdown>
  );
}