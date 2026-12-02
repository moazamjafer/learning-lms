"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CourseCard } from "@/components/CourseCard";
import { apiFetch } from "@/lib/api";
import type { CourseListItem } from "@/lib/types";

export default function HomePage() {
  const [courses, setCourses] = useState<CourseListItem[]>([]);
  const [query, setQuery] = useState("");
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
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      (c.teacher?.name.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <main className="container">
      <section className="card" style={{ padding: "2rem" }}>
        <span className="badge badge-primary">Tutor Multi-Instructor LMS</span>
        <h1 style={{ fontSize: "2.1rem", marginTop: "0.75rem", letterSpacing: "-0.02em" }}>
          Learn Directly From Approved Tutors
        </h1>
        <p className="muted mt-1" style={{ maxWidth: 620 }}>
          Preview free lessons before enrolling, pay one-time or subscribe monthly with
          Stripe, and track your completion step by step.
        </p>

        <div className="row mt-3">
          <input
            className="input"
            style={{ maxWidth: 360 }}
            placeholder="Search courses or instructors..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Link href="/register" className="btn">
            Start Teaching or Learning
          </Link>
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
