"use client";

import { useEffect, useId, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

let mermaidConfigured = false;

async function renderMermaid(id: string, code: string): Promise<string> {
  const mermaid = (await import("mermaid")).default;
  if (!mermaidConfigured) {
    mermaid.initialize({
      startOnLoad: false,
      theme: "dark",
      securityLevel: "strict",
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
    mermaidConfigured = true;
  }
  const { svg } = await mermaid.render(id, code);
  return svg;
}

function MermaidDiagram({ code }: { code: string }) {
  const reactId = useId();
  const elementId = `mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [svg, setSvg] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSvg("");
    setFailed(false);

    // A fresh render id avoids collisions during React Strict Mode double-effects.
    const renderId = `${elementId}-${Math.random().toString(36).slice(2, 8)}`;
    renderMermaid(renderId, code)
      .then((result) => {
        if (!cancelled) setSvg(result);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [code, elementId]);

  if (failed) {
    return (
      <pre style={{ margin: "1rem 0", padding: "1rem", overflowX: "auto", borderRadius: 12, background: "var(--bg-card)", border: "1px solid var(--border)" }}>
        <code>{code}</code>
      </pre>
    );
  }

  return (
    <div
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
      <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.5rem" }}>
        🧠 Diagram
      </div>
      {svg ? (
        <div dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <div className="muted" style={{ minHeight: 120 }}>
          Rendering diagram…
        </div>
      )}
    </div>
  );
}

const components: Components = {
  code({ className, children }) {
    const language = /language-(\w+)/.exec(className ?? "")?.[1];
    if (language === "mermaid") {
      return <MermaidDiagram code={String(children).replace(/\n$/, "")} />;
    }

    const isInline = !className && !String(children).includes("\n");
    if (isInline) {
      return (
        <code
          style={{
            padding: "0.12rem 0.35rem",
            borderRadius: 6,
            background: "rgba(148, 163, 184, 0.18)",
            fontSize: "0.86em",
          }}
        >
          {children}
        </code>
      );
    }

    return <code className={className}>{children}</code>;
  },
  pre({ children }) {
    return (
      <pre
        style={{
          margin: "1rem 0",
          padding: "0.9rem",
          borderRadius: 10,
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          overflowX: "auto",
          fontSize: "0.85rem",
        }}
      >
        {children}
      </pre>
    );
  },
  table({ children }) {
    return (
      <div style={{ overflowX: "auto", margin: "1rem 0" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
          {children}
        </table>
      </div>
    );
  },
  th({ node: _node, children, ...props }) {
    return (
      <th
        {...props}
        style={{
          border: "1px solid var(--border)",
          padding: "0.5rem 0.75rem",
          background: "var(--bg-elevated)",
          color: "var(--cyan)",
          fontWeight: 600,
          textAlign: "left",
          ...props.style,
        }}
      >
        {children}
      </th>
    );
  },
  td({ node: _node, children, ...props }) {
    return (
      <td
        {...props}
        style={{
          border: "1px solid var(--border)",
          padding: "0.5rem 0.75rem",
          color: "var(--text)",
          ...props.style,
        }}
      >
        {children}
      </td>
    );
  },
  thead({ children }) {
    return <thead>{children}</thead>;
  },
  tbody({ children }) {
    return <tbody>{children}</tbody>;
  },
  tr({ children }) {
    return <tr>{children}</tr>;
  },
  a({ children, href }) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: "var(--cyan)" }}>
        {children}
      </a>
    );
  },
};

export default function LernMarkdown({ content }: { content: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {content}
    </ReactMarkdown>
  );
}
