# 04 — Learning Journal (Concepts & Takeaways)

> As we debate features, roles, and design choices for our LMS, we extract and document the underlying concepts here so we genuinely master *why* systems are designed the way they are.

---

## Topics Queue (Upcoming Concepts to Explore Together)

1. **Two-Sided Platform Payments** (Single-Merchant Stripe + Payout Ledger vs. Stripe Connect Marketplace Splits; Per-Course vs. Subscription)
2. **Activity vs. Mastery Tracking** (What "Student Performance Tracking" really measures and why progress % alone is misleading)
3. **Content Publishing Gate & Trust** (Draft -> Pending Review -> Published state machine for Teacher uploaders)
4. **Access Control Models** (RBAC vs. Scoped RBAC vs. ABAC — and multi-role users)
5. **Webhook-Driven Enrollment & Idempotency** (Why Stripe payments must unlock courses via verified server webhooks, never client redirects)

---

## Learned Concepts

### 1. Single-Merchant Ledger vs. Marketplace Split (Stripe)
- **Single-Merchant:** One Stripe account collects 100% of checkout funds; the LMS tracks an internal **earnings ledger** (`gross - platform_fee = teacher_share`) and Admin handles payouts separately. Low friction for v1, easy refunds.
- **Stripe Connect:** Stripe splits funds automatically at checkout, but pushes KYC/bank-onboarding onto every Teacher before their first sale.
- **Takeaway:** Separate *payment collection* from *revenue accounting* in v1—you can always plug in Connect later if your ledger model is clean.

### 2. Trust-at-Onboarding vs. Per-Content Gatekeeping
- **Per-Content Gate:** Admin reviews every course before publishing. High quality control, low scalability (Admin becomes a bottleneck).
- **Trust-at-Onboarding:** Admin vets the **Teacher account** once; approved Teachers publish autonomously. Fast publishing, but requires **post-publish safety nets** (Admin takedown/unpublish rights + protection for already-enrolled buyers).

### 3. Role-Based Admin vs. Hardcoded Single Account ("Bus Factor")
- Treating "1 Admin" as a **role** (`role = ADMIN`) rather than a hardcoded single-user constraint prevents permanent system lockout if credentials are lost or an operator needs a backup, while still letting you run with a single primary Admin day-to-day.

### 4. Activity Tracking vs. Mastery Tracking
- **Activity** = *Did they show up and move through content?* (lesson clicks, video watch %, time spent, drop-off point).
- **Mastery** = *Did they actually understand it?* (quizzes, assignments, pass rates).
- **Takeaway:** Since v1 is activity-only, design tracking so it still gives Teachers real signal (e.g., *where* students drop off) rather than just a naive checkbox.

### 5. Archive vs. Hard Delete for Paid Entitlements
- Once a Student pays via Stripe, an **entitlement** exists. Hard-deleting the course breaks user trust and accounting/audit trails.
- **Pattern:** Use an `Archived` state when `enrollments > 0` — hide from public catalog and block new checkouts, while preserving read access for existing buyers.

### 6. Contextual / Scoped RBAC (Additive Capabilities)
- A user's permissions aren't just a global label — they depend on the **resource context**: User X is `Instructor` on Course A, `Student` on Course B, and blocked from enrolling as `Student` on Course A.

### 7. Refund Design & Incentive Traps (Pro-Rata Refunds)
- **Time-based pro-rata** (for monthly subscriptions: refund unused days) is objective and hard to game.
- **Progress-based pro-rata** (for one-time courses) creates an incentive trap when completion is self-reported — making one-time purchases **non-refundable** (with clear upfront disclosure + free preview lessons) cleanly eliminates that exploit.
- **Defensive Webhook Rule:** Even when business policy forbids self-serve refunds, payment systems must still handle `charge.refunded` and `charge.dispute.created` webhooks (because cardholders can trigger bank chargebacks or Admin can issue manual exceptions), revoking enrollment and reversing the Teacher's ledger credit.

### 8. Stack-Specific Guardrails (MERN + Next.js + Cloudinary + JWT)
- **MongoDB + Stripe Idempotency:** Because MongoDB isn't relational SQL by default, store processed `stripeEventId` values with a **unique index** so retried Stripe webhooks never create duplicate enrollments or double-credit Teacher earnings.
- **Signed Direct Uploads (Cloudinary):** Never upload big video files *through* Express (causes memory/timeout bottlenecks). Express generates a short-lived signed upload signature; Next.js uploads straight to Cloudinary and saves the returned `public_id` / URL.
- **JWT + Instant Ban/Approval:** Pure stateless JWTs don't reflect a Teacher ban or approval until the token expires—pair short-lived JWTs with a fast user-status check on protected actions.

### 9. Cross-Origin Deployment & Auth Transport (`CORS` + `Bearer` vs. Cookies)
- When Frontend and Backend live on **separate domains**, `httpOnly` cookies from the API become **third-party cookies** and get blocked by modern browsers (Safari ITP, strict privacy settings).
- Using `Authorization: Bearer <JWT>` with an explicit `CORS` origin allowlist works reliably across any separate hosting providers (`localhost` and production) without domain coupling—provided XSS hygiene is maintained and tokens are short-lived.

### 10. Deep Auth Anatomy: Hashing vs. Encryption & The JWT Lifecycle
- **Hashing vs. Encryption:** Passwords are NEVER encrypted (reversible); they are cryptographically hashed using **bcrypt** with a unique salt (one-way math). If a DB leaks, hashes cannot be decrypted.
- **JWT Anatomy:** Composed of 3 Base64Url strings separated by dots: `Header.Payload.Signature`.
  - Header: Algorithm used (e.g., HS256).
  - Payload: Claims/data (e.g., `id`, `email`, `roles`). **Visible to anyone who decodes Base64! Never put passwords or secrets in the payload.**
  - Signature: `HMAC-SHA256(Base64(Header) + "." + Base64(Payload), SECRET)`. Ensures tampering is impossible without knowing the server's secret key.
- **The Lifecycle Chain:**
  1. `POST /api/auth/login` sends email + raw password over HTTPS.
  2. Backend fetches user, runs `bcrypt.compare(rawPassword, hash)`.
  3. On success, backend mints JWT signed with `JWT_SECRET` and sends back `{ token, user }`.
  4. Frontend stores token and sends it on every protected request as `Authorization: Bearer <token>`.
  5. Backend middleware splits header, runs `jwt.verify(token, JWT_SECRET)`.
  6. Valid signature -> extracts payload into `req.user` -> calls `next()`.
  7. Route handler executes with guaranteed authenticated identity.
- **The "Revocation" Edge Case:** Pure stateless JWTs cannot be invalidated before expiration if a user is banned. Solution: Hybrid Auth (token verified fast, then live DB lookup for critical actions like publishing or teacher approval).

### 11. Admin State Mutation vs. JWT Lifecycle (The Critical Distinction)
- **Common Junior Misconception:** "Admin ek click se Teacher ke JWT token ko verify/update karega."
- **Why this is impossible in HTTP/JWT:** A JWT lives completely on the *client browser* (in memory or storage). An Admin cannot reach into a Teacher's browser to touch or edit their token.
- **The True Production Pattern:**
  1. Admin logs in with their own JWT (`roles: ["admin"]`).
  2. Admin hits a backend route: `PATCH /api/admin/teachers/:id/status` with `{ status: "approved" | "banned" }`.
  3. Backend verifies Admin's JWT, then updates the Teacher's record in **MongoDB** (`teacherProfile.status = "approved"`, `approvedAt = new Date()`).
  4. Next time the Teacher attempts any teacher-gated action (e.g. upload course), the server runs our hybrid middleware (`requireApprovedTeacher`), checks MongoDB, sees `status: "approved"`, and lets them proceed! No token regeneration required.

### 12. MongoDB Embedding vs. Referencing & Integer Money Math
- **Embedded (`Course -> Modules -> Lessons`):** Best when child items belong strictly to one parent and are always read together (1 DB query, atomic updates). Must guard against leaking sensitive embedded fields (like paid `videoUrl`) by stripping them server-side for non-buyers.
- **Integer Cents:** Never store prices as floats (`19.99`) due to IEEE-754 binary rounding drift (`0.1 + 0.2 !== 0.3`). Store integer cents (`1999`) to stay exact and Stripe-compatible.

### 13. Auth vs. Signed Direct Uploads (Three Distinct Secrets)
- **Login (Once):** `bcrypt.compare` checks user password against `passwordHash` -> issues a **JWT** signed with `JWT_SECRET`.
- **Every Protected Request:** `jwt.verify` validates the JWT (no password re-checking!) + checks `teacherProfile.status === "approved"` in DB.
- **Cloudinary Upload Ticket (Signed Direct Upload):** Express signs `{ timestamp, folder: "lms-courses/<teacherId>" }` with `CLOUDINARY_API_SECRET`. Next.js uploads the raw video **directly to Cloudinary**, then saves only `secure_url` (playback) + `public_id` (management/deletion) in MongoDB. Scoping the folder by `<teacherId>` prevents one Teacher from deleting another Teacher's media.

### 14. Express Middleware Pipeline & Why Stripe Webhooks Need `express.raw()`
- **Middleware ≠ Only JWT:** A middleware is *any* function sitting between the incoming request and final controller (`cors`, `express.json`, `express.raw`, `requireAuth` [JWT], `errorHandler`).
- **Why Webhooks Don't Use JWT:** Stripe webhooks come server-to-server from Stripe, not from the Student's browser. Authentication happens via the `stripe-signature` HMAC header instead of a user JWT.
- **Why `express.raw()` Must Come Before `express.json()`:** Stripe hashes the **exact raw byte stream** to produce `stripe-signature`. If `express.json()` parses the body first, the raw buffer is consumed and altered, breaking `stripe.webhooks.constructEvent()` on every single webhook.

### 15. Stripe One-Time vs. Subscription Webhook Trap (Avoiding 2x Credit)
- For a **one-time purchase**, Stripe emits `checkout.session.completed` (`mode: "payment"`).
- For a **monthly subscription**, Stripe emits **BOTH** `checkout.session.completed` (`mode: "subscription"`) **AND** `invoice.paid` on Month 1, then `invoice.paid` alone on Month 2, 3, ...
- **Rule:** Record ledger earnings inside `onCheckoutCompleted` *only* for `mode === "payment"`, and record all subscription earnings inside `onInvoicePaid` so Month 1 is never double-credited.

### 16. Append-Only Financial Ledgers (`refund_reversal` vs. `DELETE`)
- Real financial systems **never delete or overwrite** past transactions (`earning` rows).
- On a partial/pro-rata refund or after a Teacher payout has already been sent, deleting an earning row destroys the audit trail and causes incorrect payouts.
- Instead, append a negative **`refund_reversal`** entry (`-grossCents`, `-platformFeeCents`, `-teacherShareCents`). Summing all rows gives the exact true balance and automatically deducts overpayments from future payouts.

### 17. Progress Tracking: `$addToSet` Idempotency & Dynamic Intersection
- Storing `completedLessonIds` in a dedicated `Progress` collection (unique `(studentId, courseId)`) keeps `Course` and `User` documents lean.
- MongoDB `$addToSet` makes "Mark Complete" idempotent against double-clicks; computing completion `%` by **intersecting** `completedLessonIds` against current `Course.modules` lesson IDs prevents `>100%` bugs when Teachers add or remove lessons.

### 18. AI Agent Pattern: ReAct (Reason + Act)
- **Simple GPT (Chat mode):** User message → LLM → direct text response. Good for open questions, summaries, explanations.
- **Agent mode (ReAct):** User task → LLM reasons → selects a tool → tool executes → LLM observes result → LLM gives final answer. Repeats up to N iterations.
- **Tools are functions** with JSON Schema definitions; the LLM picks which to call by matching the user's intent to tool descriptions.
- **Pluggable provider:** Abstract `LLMProvider` interface with a `MockLLMProvider` (works without API keys for dev/demo) and `OpenAILLMProvider` (real LLM API). Switch via `LLM_MODE` / `LLM_API_KEY` env vars.
- **Security:** Chat is scoped to a course session owned by the authenticated user; tool results never expose raw DB internals.
- Storing `completedLessonIds` in a dedicated `Progress` collection (unique `(studentId, courseId)`) keeps `Course` and `User` documents lean.
- MongoDB `$addToSet` makes "Mark Complete" idempotent against double-clicks; computing completion `%` by **intersecting** `completedLessonIds` against current `Course.modules` lesson IDs prevents `>100%` bugs when Teachers add or remove lessons.
