"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CourseCard } from "@/components/CourseCard";
import { apiFetch } from "@/lib/api";
import type { CourseListItem } from "@/lib/types";

type PriceFilter = "all" | "under50" | "monthly";

export default function HomePage() {
  const [courses, setCourses] = useState<CourseListItem[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PriceFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<{ courses: CourseListItem[] }>("/courses")
      .then((data) => setCourses(data.courses))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = courses.filter((c) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      (c.teacher?.name.toLowerCase().includes(q) ?? false);

    if (!matchesQuery) return false;
    if (filter === "under50") return (c.pricing.oneTimePriceCents ?? 999999) < 5000;
    if (filter === "monthly") return Boolean(c.pricing.monthlyPriceCents);
    return true;
  });

  return (
    <main className="container">
      <section className="hero-card">
        <span className="badge badge-primary">Tutor Multi-Instructor LMS</span>
        <h1 style={{ fontSize: "2.25rem", marginTop: "0.75rem", letterSpacing: "-0.025em" }}>
          Learn Directly From Approved Tutors
        </h1>
        <p className="muted mt-1" style={{ maxWidth: 620 }}>
          Watch free preview lessons before enrolling, pay one-time or subscribe monthly
          with Stripe, and track your completion step by step.
        </p>

        <div className="row mt-3">
          <input
            className="input"
            style={{ maxWidth: 340 }}
            placeholder="Search courses or instructors..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Link href="/register" className="btn">
            Start Teaching or Learning
          </Link>
        </div>

        <div className="row mt-2">
          {(["all", "under50", "monthly"] as PriceFilter[]).map((key) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`btn btn-sm ${filter === key ? "" : "btn-secondary"}`}
            >
              {key === "all" ? "All Courses" : key === "under50" ? "Under $50" : "Monthly Available"}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-3">
        <div className="between" style={{ marginBottom: "1rem" }}>
          <h2>Published Courses</h2>
          <span className="muted">{filtered.length} available</span>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {loading ? (
          <div className="card">Loading courses...</div>
        ) : filtered.length === 0 ? (
          <div className="card muted">
            No published courses match your search yet.
          </div>
        ) : (
          <div className="grid grid-3">
            {filtered.map((course) => (
              <CourseCard key={course._id} course={course} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
