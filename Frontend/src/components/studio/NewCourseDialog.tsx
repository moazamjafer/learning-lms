"use client";

import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import type { CourseDetail } from "@/lib/types";

/** Modal used to create a new draft course from the studio. */
export default function NewCourseDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (courseId: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [oneTimeUsd, setOneTimeUsd] = useState("49");
  const [monthlyUsd, setMonthlyUsd] = useState("15");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const parsePrice = (raw: string, label: string): number | null => {
        if (!raw.trim()) return null;
        const value = Number(raw);
        if (!Number.isFinite(value) || value < 0) {
          throw new Error(`${label} must be a non-negative number`);
        }
        return Math.round(value * 100);
      };

      const res = await apiFetch<{ course: CourseDetail }>("/courses", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          pricing: {
            oneTimePriceCents: parsePrice(oneTimeUsd, "One-time price"),
            monthlyPriceCents: parsePrice(monthlyUsd, "Monthly price"),
          },
        }),
      });
      onCreated(res.course._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create course");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="modal-scrim" onClick={onClose} aria-hidden="true" />
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="new-course-title">
        <form onSubmit={submit}>
          <div className="modal-head">
            <div>
              <h2 id="new-course-title">New course</h2>
              <p>Start with the basics. Lessons and video come next.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm"
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}

            <div className="field">
              <label className="label" htmlFor="nc-title">
                Title
              </label>
              <input
                id="nc-title"
                className="input"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Full-Stack System Design"
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="nc-desc">
                Description
              </label>
              <textarea
                id="nc-desc"
                className="textarea"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will students walk away with?"
              />
            </div>

            <div className="grid grid-2" style={{ gap: "0.75rem" }}>
              <div className="field">
                <label className="label" htmlFor="nc-once">
                  One-time (USD)
                </label>
                <input
                  id="nc-once"
                  type="number"
                  min="0"
                  step="1"
                  className="input"
                  value={oneTimeUsd}
                  onChange={(e) => setOneTimeUsd(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="nc-monthly">
                  Monthly (USD)
                </label>
                <input
                  id="nc-monthly"
                  type="number"
                  min="0"
                  step="1"
                  className="input"
                  value={monthlyUsd}
                  onChange={(e) => setMonthlyUsd(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-foot">
            <button type="button" onClick={onClose} className="btn btn-ghost">
              Cancel
            </button>
            <button type="submit" className="btn" disabled={saving}>
              {saving ? "Creating…" : "Create draft"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
