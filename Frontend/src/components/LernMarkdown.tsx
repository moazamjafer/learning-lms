"use client";

import { useEffect, useId, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

let mermaidConfigured = false;

async function renderMermaid(id: string, code: string): Promise<string> {
  const mermaid = (await import("mermaid")).default;
  if (!mermaidConfigured) {
    mermaid.initialize({
      startOnLoad: false,
      theme: "base",
      securityLevel: "strict",
      fontFamily: "'Bricolage Grotesque', system-ui, sans-serif",
      fontSize: 15,
      themeVariables: {
        // Ink & ochre to match the app, not the default purple.
        background: "#14110e",
        primaryColor: "#241d15",
        primaryTextColor: "#f4efe4",
        primaryBorderColor: "#e0a458",
        secondaryColor: "#1b2422",
        tertiaryColor: "#1a1713",
        lineColor: "#9d9484",
        textColor: "#f4efe4",
        mainBkg: "#1a1611",
        nodeBorder: "#e0a458",
        clusterBkg: "#191512",
        clusterBorder: "#3a3229",
        titleColor: "#f4efe4",
        edgeLabelBackground: "#14110e",
        fontFamily: "'Bricolage Grotesque', system-ui, sans-serif",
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
      <pre className="lern-pre">
        <code>{code}</code>
      </pre>
    );
  }

  return (
    <figure className="lern-mermaid">
      <div className="lern-mermaid-svg">
        {svg ? (
          <div dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <div className="muted" style={{ minHeight: 120, display: "grid", placeItems: "center" }}>
            Rendering diagram…
          </div>
        )}
      </div>
      <figcaption>Diagram</figcaption>
    </figure>
  );
}

const components: Components = {
  h1({ children }) {
    return <h3 className="lern-h1">{children}</h3>;
  },
  h2({ children }) {
    return <h3 className="lern-h2">{children}</h3>;
  },
  h3({ children }) {
    return <h4 className="lern-h3">{children}</h4>;
  },
  h4({ children }) {
    return <h5 className="lern-h3">{children}</h5>;
  },
  p({ children }) {
    return <p className="lern-p">{children}</p>;
  },
  ul({ children }) {
    return <ul className="lern-ul">{children}</ul>;
  },
  ol({ children }) {
    return <ol className="lern-ol">{children}</ol>;
  },
  li({ children }) {
    return <li className="lern-li">{children}</li>;
  },
  strong({ children }) {
    return <strong className="lern-strong">{children}</strong>;
  },
  em({ children }) {
    return <em className="lern-em">{children}</em>;
  },
  blockquote({ children }) {
    return <blockquote className="lern-quote">{children}</blockquote>;
  },
  hr() {
    return <hr className="lern-hr" />;
  },
  code({ className, children }) {
    const language = /language-(\w+)/.exec(className ?? "")?.[1];
    if (language === "mermaid") {
      return <MermaidDiagram code={String(children).replace(/\n$/, "")} />;
    }
    const isInline = !className && !String(children).includes("\n");
    if (isInline) return <code className="lern-inline-code">{children}</code>;
    return <code className={className}>{children}</code>;
  },
  pre({ children }) {
    return <pre className="lern-pre">{children}</pre>;
  },
  table({ children }) {
    return (
      <div className="lern-table-wrap">
        <table className="lern-table">{children}</table>
      </div>
    );
  },
  th({ children }) {
    return <th className="lern-th">{children}</th>;
  },
  td({ children }) {
    return <td className="lern-td">{children}</td>;
  },
  a({ children, href }) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className="lern-link">
        {children}
      </a>
    );
  },
};

/**
 * Models frequently emit display math on a single line: $$a = b$$.
 * remark-math only treats `$$` as FLOW math when the fences are on their own
 * lines, so single-line display math silently downgrades to inline. Normalise
 * it to block form before parsing.
 */
function normalizeMath(input: string): string {
  return input.replace(
    /(^|\n)[ \t]*\$\$[ \t]*([^\n$]+?)[ \t]*\$\$[ \t]*(?=\n|$)/g,
    (_match, lead: string, body: string) => `${lead}\n$$\n${body}\n$$\n`,
  );
}

export default function LernMarkdown({ content }: { content: string }) {
  return (
    <div className="lern-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false }]]}
        components={components}
      >
        {normalizeMath(content)}
      </ReactMarkdown>
    </div>
  );
}
