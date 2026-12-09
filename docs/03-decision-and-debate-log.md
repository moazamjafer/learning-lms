# 03 — Decision & Debate Log

> Every significant product, role, and concept debate is logged here with the options considered, arguments raised, and the final decision.

---

## Log Index

| ID | Topic | Status | Decision Summary | Date |
| :--- | :--- | :--- | :--- | :--- |
| **DEC-001** | Day 1 Workflow & AI Persona | `[Finalized]` | Adopt Learning & Debate Partner persona; document everything in `docs/`; no coding on Day 1. | 2026-11-28 |
| **DEC-002** | Stripe Payment Architecture | `[Finalized]` | Single-merchant Stripe (platform collects payments; internal ledger tracks Teacher earnings for separate payout). | 2026-11-28 |
| **DEC-003** | Admin Role & Teacher Trust Model | `[Finalized]` | Admin is a role (not locked to 1 account); Admin approves Teacher *accounts* once, then Teachers publish courses live directly. | 2026-11-28 |
| **DEC-004** | v1 Student Tracking Scope | `[Finalized]` | Activity-based tracking only in v1; quizzes & formal assessments deferred to v2. | 2026-11-28 |
| **DEC-005** | Course Archival & Admin Ban Rights | `[Finalized]` | Paid courses cannot be hard-deleted (archived so existing buyers keep access); Admin can ban/suspend Teachers. | 2026-11-28 |
| **DEC-006** | Additive Teacher-as-Student Role | `[Finalized]` | Teachers can enroll as Students in *other* Teachers' courses (not their own). | 2026-11-28 |
| **DEC-007** | Teacher Ban & Existing Buyers | `[Finalized]` | Banning a Teacher blocks new sales/publishing, while already-paid Students keep access to courses they purchased. | 2026-11-28 |
| **DEC-008** | v1 Activity Metric | `[Finalized]` | Track lesson/course completion only in v1 (defer watch-time heatmaps & quizzes to v2). | 2026-11-28 |
| **DEC-009** | Refund Policy (One-Time vs. Monthly) | `[Finalized]` | One-time purchases are non-refundable (disclosed upfront); monthly subscriptions use time-based pro-rata refunds. | 2026-11-28 |
| **DEC-010** | v1 Feature Scope & Permissions Lock | `[Finalized]` | Finalized v1 features & Roles/Permissions matrix (per-course/teacher monthly default, optional free previews, quizzes/certificates in v2); moving to Tech Stack debate. | 2026-11-28 |
| **DEC-011** | Core Tech Stack Selection | `[Finalized]` | Next.js (Frontend), Express (Backend), MongoDB (DB), Cloudinary (Video Storage), JWT (Auth), Stripe (Payments). | 2026-11-29 |
| **DEC-012** | TypeScript (`tsx`) & Day 1 Lock | `[Finalized]` | Confirmed TypeScript (`tsx` / `.tsx`) and stack guardrails (signed Cloudinary uploads, webhook idempotency, JWT status check); Day 1 finalized. | 2026-11-29 |
| **DEC-013** | Phase 2 Kickoff & ≤300-Line Rule | `[Finalized]` | Transitioned to Phase 2 (coding alongside system-design & theory debate); enforced clean, simple code with max 300 lines per file. | 2026-11-29 |
| **DEC-014** | Separate Deployment Auth (`CORS` + `Bearer` JWT) | `[Finalized]` | Frontend and Backend deploy separately; use `Authorization: Bearer <JWT>` with strict `CORS` origin allowlist to avoid cross-site cookie blocking. | 2026-11-29 |
| **DEC-015** | User Identity Schema (`roles[]` Array + `teacherProfile` Object) | `[Finalized]` | Use `roles: ("student" | "teacher" | "admin")[]` + `teacherProfile: { status: "none" | "pending" | "approved" | "banned" }` to isolate permissions cleanly without wiping student rights on ban. | 2026-11-29 |
| **DEC-016** | Course Data Model (Embedded + Integer Cents) | `[Finalized]` | Embed `modules -> lessons` inside `Course` for fast single-query reads in v1; store prices in integer cents; enforce response stripping for unpaid users. | 2026-12-01 |
| **DEC-017** | Lern AI Agent (Chat + Agent Modes) | `[Finalized]` | Per-course chatbot "Lern" with two modes: Chat (direct GPT Q&A) and Agent (ReAct loop with tools: solve_numerical, explain_with_analogy, generate_practice_problem). Pluggable LLM provider (mock/dev + OpenAI-compatible). MongoDB ChatSession + ChatMessage models; wired into course player via button. | 2026-12-08 |

---

## Detailed Entries

### DEC-001 — Day 1 Workflow & AI Persona `[Finalized]`
- **Date:** 2026-11-28
- **Question:** How should we collaborate to design and build the Learning LMS?
- **Decision:** Start with a strict non-coding discussion & debate phase (Day 1). The AI acts as a Collaborative Learning & Debate Partner—challenging assumptions, explaining concepts, and documenting all outcomes in `docs/` (`GEMINI.md` enforces this persona across workspace chats).
- **Rationale:** Jumping into code before finalizing LMS identity, features, and role/access boundaries causes rework and shallow understanding.

### DEC-002 — Stripe Payment Architecture `[Finalized]`
- **Date:** 2026-11-28
- **Question:** Single-merchant Stripe vs. Stripe Connect marketplace split for v1?
- **Options Considered:**
  1. *Single-Merchant Stripe + Internal Ledger:* Platform collects 100%, records Teacher revenue share internally, Admin settles payouts offline/separately.
  2. *Stripe Connect:* Automated payment splits, requires Teacher KYC onboarding and complex dispute handling.
- **Decision:** Option 1 (Single-Merchant Stripe + Internal Earnings Ledger) for v1.
- **Rationale:** Avoids Teacher KYC friction and Connect complexity in v1 while keeping revenue accounting clean.

### DEC-003 — Admin Role & Teacher Trust Model `[Finalized]`
- **Date:** 2026-11-28
- **Question:** Should Admin be 1 hardcoded account, and should Admin approve every Teacher course?
- **Decision:**
  - Use an **Admin role** (normally operated by 1 primary Admin, but safe against lockout/bus-factor risk).
  - **Trust-at-Onboarding:** Admin approves the **Teacher account** (`Pending -> Approved`). Once approved, Teachers can publish courses live directly on Stripe without waiting for per-course approval.
- **Open Follow-Up:** Define Admin emergency takedown rights and rules preventing Teachers from deleting courses that already have paying students.

### DEC-004 — v1 Student Tracking Scope `[Finalized]`
- **Date:** 2026-11-28
- **Question:** Should v1 student performance tracking include quizzes/assignments or focus on activity only?
- **Decision:** **Activity-only tracking in v1**; formal assessments (quizzes/assignments) will be added in v2.
- **Open Follow-Up:** Define exact activity metrics (completion %, watch time, streaks/last-active) and whether certificates belong in v1 without assessments.

### DEC-005 — Course Archival & Admin Ban Rights `[Finalized]`
- **Date:** 2026-11-28
- **Question:** How do we protect paying students when a Teacher deletes a course or misbehaves?
- **Decision:**
  - Courses with paid enrollments move to **Archived** instead of hard-delete: hidden from catalog/new sales, while existing paying students keep access.
  - **Admin** holds moderation power to **ban/suspend Teachers**.

### DEC-006 — Additive Teacher-as-Student Role `[Finalized]`
- **Date:** 2026-11-28
- **Question:** Can an approved Teacher also enroll as a Student?
- **Decision:** **Yes (Option B — Additive capabilities):** Teachers can buy and learn in other Teachers' courses, but are blocked from enrolling in their own courses.

### DEC-007 — Teacher Ban & Existing Buyers `[Finalized]`
- **Date:** 2026-11-28
- **Question:** When Admin bans a Teacher, what happens to Students who already paid for their courses?
- **Decision:** **Existing paid Students keep access** to the courses they already purchased (treated similarly to archived courses for buyers), while the banned Teacher can no longer publish or accept new enrollments.

### DEC-008 — v1 Activity Metric `[Finalized]`
- **Date:** 2026-11-28
- **Question:** How detailed should v1 activity tracking be?
- **Decision:** **Completion-based tracking only** (lesson completion status + course `%` completed) for v1; deeper telemetry (watch-time analytics, quizzes) deferred to v2.

### DEC-009 — Refund Policy (One-Time vs. Monthly) `[Finalized]`
- **Date:** 2026-11-28
- **Question:** How do pro-rata refunds apply across one-time vs. monthly payments?
- **Decision:**
  - **One-Time Purchases:** Explicitly **non-refundable** (policy shown clearly prior to Stripe checkout), eliminating the completion-gaming refund exploit.
  - **Monthly Subscriptions:** **Time-based pro-rata** refunds for unused time.
  - **System Safeguard:** Even without self-serve one-time refunds, Stripe refund/dispute webhooks still revoke access and reverse the Teacher ledger entry in case of Admin overrides or card chargebacks.

### DEC-010 — v1 Feature Scope & Permissions Matrix Lock `[Finalized]`
- **Date:** 2026-11-28
- **Decision:** Locked v1 features in [01-lms-vision-and-features.md](./01-lms-vision-and-features.md) and the full Permissions Matrix in [02-roles-and-access-control.md](./02-roles-and-access-control.md) (with sensible lean defaults: per-course/teacher monthly plans, optional free previews, certificates deferred with quizzes to v2). Transitioning Day 1 debate to **Tech Stack**.

### DEC-011 — Core Tech Stack Selection `[Finalized]`
- **Date:** 2026-11-29
- **Decision:** Selected **Next.js** (Frontend), **Express** (Backend), **MongoDB** (Database), **Cloudinary** (Video/Media Storage), and **JWT** (Authentication) alongside **Stripe**.

### DEC-012 — TypeScript (`tsx`) & Day 1 Finalization `[Finalized]`
- **Date:** 2026-11-29
- **Decision:** Confirmed **TypeScript** (`.tsx` in Next.js, `tsx` runtime in Express) plus the three architectural guardrails (MongoDB unique `stripeEventId`, signed direct Cloudinary uploads, JWT + live DB status checks). All Day 1 specs are finalized; ready to move to schema/architecture or Phase 2 coding whenever the user gives the go-ahead.

### DEC-013 — Phase 2 Kickoff & ≤300-Line Rule `[Finalized]`
- **Date:** 2026-11-29
- **Decision:** Entered Phase 2 to scaffold `Backend/` and `Frontend/` and build incrementally while continuing system-design & theory debates alongside code. All source files must stay clean, simple, and **≤ 300 lines**.

### DEC-014 — Separate Deployment Auth (`CORS` + `Bearer` JWT) `[Finalized]`
- **Date:** 2026-11-29
- **Decision:** Use `Authorization: Bearer <JWT>` over `CORS` (explicit `FRONTEND_URL` allowlist) instead of cross-site `httpOnly` cookies, so separate Frontend/Backend cloud deployments work reliably without browser third-party cookie blocking.

### DEC-015 — User Identity Schema (`roles[]` Array + `teacherProfile`) `[Finalized]`
- **Date:** 2026-11-29
- **Decision:**
  - Base user has `roles: ["student"]`.
  - When applying/approved as Teacher, `"teacher"` is added to `roles`, paired with `teacherProfile: { status: "pending" | "approved" | "banned", bio, appliedAt, approvedAt }`.
  - If a Teacher is banned, `teacherProfile.status = "banned"` blocks publishing and new courses, but `"student"` remains in `roles` so existing enrollments and learning access are preserved.

### DEC-016 — Course Data Model (Embedded + Integer Cents) `[Finalized]`
- **Date:** 2026-12-01
- **Decision:**
  - Embed `modules -> lessons` inside each `Course` document for fast single-query reads and simple ordering in v1.
  - Store all monetary amounts as integer **cents** (`oneTimePriceCents`, `monthlyPriceCents`) to eliminate floating-point rounding bugs and match Stripe's native unit.
  - Enforce server-side **payload stripping** on public/unpaid course fetches so `videoUrl`/`videoPublicId` are hidden for non-preview lessons until enrollment is verified.
