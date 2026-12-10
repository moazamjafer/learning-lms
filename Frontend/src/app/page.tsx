"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CourseCard } from "@/components/CourseCard";
import { useAuth } from "@/context/auth-context";
import { apiFetch } from "@/lib/api";
import type { CourseListItem } from "@/lib/types";

type PriceFilter = "all" | "under50" | "monthly";

const FILTERS: Array<{ key: PriceFilter; label: string }> = [
  { key: "all", label: "Everything" },
  { key: "under50", label: "Under $50" },
  { key: "monthly", label: "Monthly" },
];

export default function HomePage() {
  const { user } = useAuth();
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((course) => {
      const matchesQuery =
        !q ||
        course.title.toLowerCase().includes(q) ||
        course.description.toLowerCase().includes(q) ||
        (course.teacher?.name.toLowerCase().includes(q) ?? false);
      if (!matchesQuery) return false;
      if (filter === "under50") return (course.pricing.oneTimePriceCents ?? 999999) < 5000;
      if (filter === "monthly") return Boolean(course.pricing.monthlyPriceCents);
      return true;
    });
  }, [courses, query, filter]);

  const totals = useMemo(
    () => ({
      courses: courses.length,
      lessons: courses.reduce((sum, course) => sum + course.lessonCount, 0),
      instructors: new Set(courses.map((course) => course.teacher?._id).filter(Boolean)).size,
    }),
    [courses],
  );

  return (
    <main className="container">
      {/* Masthead — editorial, no badge soup */}
      <section className="masthead">
        <div className="masthead-main">
          <div className="eyebrow">The catalog</div>
          <h1 className="masthead-title">
            Learn from people
            <br />
            who actually <em>ship</em>.
          </h1>
          <p className="masthead-lede">
            Short, dense courses by working engineers. Try any preview lesson free, then pay once
            or subscribe. Lern — your AI tutor — is beside every video.
          </p>

          <div className="masthead-actions">
            <label className="search-field">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M10 3a7 7 0 1 0 4.2 12.6l4.1 4.1 1.4-1.4-4.1-4.1A7 7 0 0 0 10 3zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z" />
              </svg>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search a course or instructor"
                aria-label="Search courses"
              />
            </label>
            {!user && (
              <Link href="/register" className="btn">
                Create an account
              </Link>
            )}
          </div>
        </div>

        <aside className="masthead-side" aria-label="Catalog summary">
          <div className="masthead-stat">
            <span className="k">Courses</span>
            <span className="v">{totals.courses}</span>
          </div>
          <div className="masthead-stat">
            <span className="k">Lessons</span>
            <span className="v">{totals.lessons}</span>
          </div>
          <div className="masthead-stat">
            <span className="k">Instructors</span>
            <span className="v">{totals.instructors}</span>
          </div>
        </aside>
      </section>

      {/* Index */}
      <section style={{ marginTop: "3rem" }}>
        <div className="section-head">
          <h2>
            Index
            <span className="section-count">{filtered.length}</span>
          </h2>
          <div className="tabs" role="tablist" aria-label="Filter courses">
            {FILTERS.map((entry) => (
              <button
                key={entry.key}
                type="button"
                role="tab"
                aria-selected={filter === entry.key}
                onClick={() => setFilter(entry.key)}
                className={filter === entry.key ? "is-active" : ""}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="index-skeleton">
            {[0, 1, 2].map((row) => (
              <div key={row} className="index-skeleton-row" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="index-empty">
            <h3>Nothing matches “{query || FILTERS.find((f) => f.key === filter)?.label}”</h3>
            <p className="muted">Try a different term, or clear the filter.</p>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Reset
            </button>
          </div>
        ) : (
          <div className="index">
            <div className="index-head" aria-hidden="true">
              <span>Course</span>
              <span>Instructor</span>
              <span>Lessons</span>
              <span>Price</span>
              <span />
            </div>
            {filtered.map((course, index) => (
              <CourseCard key={course._id} course={course} index={index + 1} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
