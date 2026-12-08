import Link from "next/link";
import { formatMoney, type CourseListItem } from "@/lib/types";

export function CourseCard({ course }: { course: CourseListItem }) {
  const { oneTimePriceCents, monthlyPriceCents } = course.pricing;

  return (
    <Link
      href={`/courses/${course._id}`}
      className="card card-hover"
      style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "0.75rem" }}
    >
      <div>
        <div
          className="course-cover"
          style={
            course.thumbnailUrl
              ? { backgroundImage: `url(${course.thumbnailUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
              : undefined
          }
        >
          <div className="between" style={{ width: "100%" }}>
            <span className="badge badge-primary">{course.lessonCount} lessons</span>
            <span className="badge">{course.enrolledCount} enrolled</span>
          </div>
        </div>

        <h3 style={{ fontSize: "1.12rem", lineHeight: 1.35 }}>{course.title}</h3>
        <p
          className="muted mt-1"
          style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
        >
          {course.description}
        </p>
      </div>

      <div style={{ paddingTop: "0.5rem", borderTop: "1px solid var(--border)" }}>
        <p className="muted" style={{ fontSize: "0.82rem", marginBottom: "0.55rem" }}>
          Instructor: <strong style={{ color: "var(--text)" }}>{course.teacher?.name ?? "Tutor"}</strong>
        </p>
        <div className="row">
          {oneTimePriceCents ? (
            <span className="badge badge-success">{formatMoney(oneTimePriceCents)} one-time</span>
          ) : null}
          {monthlyPriceCents ? (
            <span className="badge badge-primary">{formatMoney(monthlyPriceCents)}/mo</span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
