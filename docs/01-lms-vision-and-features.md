# 01 — LMS Vision & Features (Living Spec)

> **Status:** Finalized (v1 Scope Locked) — Moving to Tech Stack Debate  
> **Rule:** Nothing is locked until discussed, challenged, and marked `[Finalized]`.

---

## 1. Core Vision & Identity `[Finalized]`

A **Tutor-Focused Multi-Instructor LMS** built around three core roles (**Admin**, **Teacher / Uploader**, and **Student**), powered by **Single-Merchant Stripe Payments** (one-time & monthly) and **Student Completion Tracking** in v1 (with quizzes/assignments planned for v2).

---

## 2. Finalized v1 Feature Scope `[Finalized]`

1. **Identity & Role Onboarding** `[Finalized]`
   - **Admin** as a role (safe against single-account lockout).
   - **Teacher** signup with **Admin account approval** required before uploading/publishing.
   - **Student** self-registration.
   - **Teacher-as-Student (Additive):** Approved Teachers can also enroll as Students in *other* Teachers' courses (not their own).
2. **Course Authoring, Lifecycle & Moderation** `[Finalized]`
   - Approved Teachers create/upload courses (Modules -> Lessons: video, text/markdown, attachments) and **publish directly live** without per-course Admin approval.
   - **Archive vs. Delete:** Courses with paid enrollments cannot be hard-deleted; archiving hides them from new buyers while existing paid Students keep access.
   - **Admin Moderation:** Admin can **ban/suspend** Teachers (existing paid Students keep access to purchased courses).
   - *v1 Default:* Teachers can mark 1–2 lessons as Free Preview to build buyer confidence before checkout.
3. **Catalog, Discovery & Single-Merchant Stripe Payments** `[Finalized]`
   - Public catalog & course details.
   - **Single-Merchant Stripe Checkout:** Admin's Stripe collects payments; internal earnings ledger tracks each Teacher's share for separate payout.
   - **Billing & Refund Policy:** Supports **one-time purchases** (explicitly **non-refundable**, disclosed pre-checkout) and **monthly subscriptions** (*v1 Default: per-course/per-teacher plan* with **time-based pro-rata refunds**).
   - Webhook-driven enrollment unlock and refund/dispute access & ledger handling.
4. **Learning Experience & Activity Tracking (v1)** `[Finalized]`
   - Lesson consumption + **completion-only tracking** (lesson completed state, course completion %, resume position).
   - Dashboards: Student (own courses & completion %), Teacher (enrolled students' completion per course), Admin (platform users, courses, revenue & payout ledger).
5. **Deferred to v2** `[Finalized]`
   - Quizzes, assignments & manual grading, deep watch-time heatmaps, and completion certificates (unless added later).

---

## 3. Next Up

- **Tech Stack Selection** (`Backend/`, `Frontend/`, Database, Auth, Video/File Storage, Stripe SDK) — currently under debate.
