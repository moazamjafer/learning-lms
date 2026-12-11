import Link from "next/link";
import { formatMoney, type CourseListItem } from "@/lib/types";

/**
 * A catalog entry rendered as an index row — ruled, horizontal, no floating box.
 * Deliberately different from the ticket/ledger structures used elsewhere.
 */
export function CourseCard({ course, index }: { course: CourseListItem; index: number }) {
  const { oneTimePriceCents, monthlyPriceCents } = course.pricing;

  const price = oneTimePriceCents
    ? formatMoney(oneTimePriceCents)
    : monthlyPriceCents
      ? `${formatMoney(monthlyPriceCents)}`
      : "Free";

  const cadence = oneTimePriceCents ? "once" : monthlyPriceCents ? "/mo" : "";

  return (
    <Link href={`/courses/${course._id}`} className="index-row">
      <div className="index-cell index-course">
        <span className="index-no">{String(index).padStart(2, "0")}</span>
        <span className="course-thumb" aria-hidden="true">
          {course.thumbnailUrl ? (
            <img src={course.thumbnailUrl} alt="" loading="lazy" />
          ) : (
            <span className="course-thumb-fallback">
              {course.title.charAt(0).toUpperCase()}
            </span>
          )}
        </span>
        <span className="index-title-wrap">
          <span className="index-title">{course.title}</span>
          <span className="index-desc">{course.description}</span>
        </span>
      </div>

      <div className="index-cell index-instructor">
        <span className="index-avatar">
          {(course.teacher?.name ?? "Tutor").charAt(0).toUpperCase()}
        </span>
        <span>{course.teacher?.name ?? "Tutor"}</span>
      </div>

      <div className="index-cell index-meta">
        <span className="num">{course.lessonCount}</span>
        <span className="index-unit">lessons</span>
        <span className="index-dot" />
        <span className="num">{course.enrolledCount}</span>
        <span className="index-unit">enrolled</span>
      </div>

      <div className="index-cell index-price">
        <span className="index-amount">{price}</span>
        <span className="index-cadence">{cadence}</span>
      </div>

      <div className="index-cell index-arrow" aria-hidden="true">
        →
      </div>
    </Link>
  );
}
