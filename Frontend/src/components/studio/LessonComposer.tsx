"use client";

import { useState, type FormEvent } from "react";
import { LessonUploader } from "@/components/LessonUploader";

export interface UploadedVideo {
  videoUrl: string;
  videoPublicId: string;
  durationSeconds: number;
}

/** Inline lesson composer rendered inside a module of the course builder. */
export default function LessonComposer({
  onSubmit,
  onCancel,
}: {
  onSubmit: (
    payload: UploadedVideo | null,
    title: string,
    isFreePreview: boolean,
  ) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [isFreePreview, setIsFreePreview] = useState(false);
  const [video, setVideo] = useState<UploadedVideo | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    const ok = await onSubmit(video, title.trim(), isFreePreview);
    setBusy(false);
    if (ok) {
      setTitle("");
      setVideo(null);
      setIsFreePreview(false);
      onCancel();
    }
  };

  return (
    <form className="inline-form" onSubmit={submit}>
      <div className="field" style={{ marginBottom: 0 }}>
        <label className="label">Lesson title</label>
        <input
          className="input"
          required
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Setting up the workspace"
        />
      </div>

      <div className="field" style={{ marginBottom: 0 }}>
        <label className="label">Video</label>
        <LessonUploader onUploaded={setVideo} />
      </div>

      <label className="row" style={{ gap: "0.5rem", cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={isFreePreview}
          onChange={(e) => setIsFreePreview(e.target.checked)}
        />
        <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Free preview</span>
      </label>

      <div className="row" style={{ gap: "0.5rem" }}>
        <button type="submit" className="btn btn-sm" disabled={busy || !title.trim()}>
          {busy ? "Saving…" : "Add lesson"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
