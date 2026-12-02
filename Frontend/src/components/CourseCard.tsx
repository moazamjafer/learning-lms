import Link from "next/link";
import { formatMoney, type CourseListItem } from "@/lib/types";

export function CourseCard({ course }: { course: CourseListItem }) {
  const { oneTimePriceCents, monthlyPriceCents } = course.pricing;

  return (
    <Link href={`/courses/${course._id}`} className="card card-hover" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "1rem" }}>
      <div>
        <div className="between">
          <span className="badge badge-primary">{course.lessonCount} lessons</span>
          <span className="muted">{course.enrolledCount} students</span>
        </div>

        <h3 style={{ marginTop: "0.75rem", fontSize: "1.1rem" }}>{course.title}</h3>
        <p className="muted mt-1" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {course.description}
        </p>
      </div>

      <div>
        <p className="muted" style={{ fontSize: "0.82rem", marginBottom: "0.6rem" }}>
          By {course.teacher?.name ?? "Instructor"}
        </p>
        <div className="row">
          {oneTimePriceCents ? (
            <span className="badge badge-success">{formatMoney(oneTimePriceCents)} one-time</span>
          ) : null}
          {monthlyPriceCents ? (
            <span className="badge">{formatMoney(monthlyPriceCents)}/mo</span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
