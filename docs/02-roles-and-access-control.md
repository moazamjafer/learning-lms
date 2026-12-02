# 02 — Roles & Access Control (Living Spec)

> **Status:** Finalized (v1 Roles & Permissions Locked)  
> **Rule:** Every role, boundary, and permission edge case will be debated before finalizing.

---

## 1. Access Control Model `[Finalized]`

- **Scoped / Contextual Role Model:** Users hold a base capability (`Student`), plus elevated roles (`Teacher` after Admin approval, or `Admin`).
- **Additive Capabilities & Self-Isolation:** An approved **Teacher** can also enroll as a **Student** in *other* Teachers' courses, but **cannot** enroll as a Student in their own course.

---

## 2. Finalized Roles `[Finalized]`

| Role | Scope & Finalized Rules | Status |
| :--- | :--- | :---: |
| **Guest** *(Unauthenticated)* | Browse public catalog, view course details & free preview lessons | `[Finalized]` |
| **Student** | Register/login, pay via Stripe (one-time non-refundable or monthly pro-rata), consume enrolled & archived paid courses, track own completion % | `[Finalized]` |
| **Teacher (Uploader)** *(Admin-approved)* | Apply/register -> approved by Admin; create, upload, and publish courses directly live on Stripe; archive (never hard-delete) courses with paid Students; view Student completion in *own* courses; view own earnings ledger; can enroll as Student in *other* Teachers' courses | `[Finalized]` |
| **Admin** *(Role, not single hardcoded account)* | Approve or ban/suspend Teacher accounts; unpublish/moderate violating courses; view platform-wide users, enrollments, Stripe revenue, Teacher payout ledger & pro-rata refunds; existing paid Students retain course access if a Teacher is banned | `[Finalized]` |

---

## 3. Permissions Matrix `[Finalized]`

| Capability / Resource | Guest | Student | Teacher (Approved) | Admin |
| :--- | :---: | :---: | :---: | :---: |
| Browse Public Catalog & Previews | Yes | Yes | Yes | Yes |
| Purchase / Subscribe via Stripe | No | Yes | Other Teachers' Courses Only | Optional / Test |
| Access Enrolled (incl. Archived Paid) Courses | No | Own Enrollments | Own Enrollments | Oversight |
| Track Own Lesson Completion | No | Yes | Other Teachers' Courses Only | No |
| Create / Edit / Publish Own Courses | No | No | Yes | Moderate / Unpublish |
| Hard-Delete Course *(0 paid students only)* | No | No | Own Courses Only | Yes |
| Archive Course *(≥1 paid student)* | No | No | Own Courses Only | Yes |
| View Student Completion Analytics | No | Own Only | Own Courses Only | All Courses |
| View Earnings / Payout Ledger | No | No | Own Earnings Only | All Teachers |
| Approve / Ban Teachers & Manage Roles | No | No | No | Yes |
| Trigger / Oversee Monthly Pro-Rata Refunds | No | Request/Cancel Sub | No | Yes |
