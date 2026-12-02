# 05 — Tech Stack & Architecture (Living Spec)

> **Status:** Finalized (Day 1 Stack & Guardrails Locked)  
> **Phase Gate:** Documentation only (no code in `Backend/` or `Frontend/` until Phase 2 coding is triggered).

---

## 1. Finalized Tech Stack `[Finalized]`

| Layer | Choice | Status | Finalized Architectural Pattern |
| :--- | :--- | :---: | :--- |
| **Language** | **TypeScript** *(Next.js `.tsx` + Express via `tsx`)* | `[Finalized]` | End-to-end TypeScript across `Frontend/` and `Backend/` |
| **Frontend (`Frontend/`)** | **Next.js (TypeScript / TSX)** | `[Finalized]` | SSR/SEO for public catalog + Teacher/Student/Admin dashboards |
| **Backend (`Backend/`)** | **Express.js (TypeScript via `tsx`)** | `[Finalized]` | REST API + Stripe Webhook endpoint (`express.raw` for signature verification) |
| **Database** | **MongoDB** *(Mongoose)* | `[Finalized]` | Unique index on `stripeEventId` for webhook idempotency; atomic ledger updates |
| **Video & Media Storage** | **Cloudinary** | `[Finalized]` | **Signed direct browser-to-Cloudinary uploads** (never proxy large videos through Express) |
| **Authentication** | **JWT** | `[Finalized]` | Short-lived access token + live DB status check (`approved` / `banned`) on protected routes |
| **Payments** | **Stripe** *(Single-Merchant)* | `[Finalized]` | Checkout Sessions (one-time & monthly) + Webhooks (`checkout.session.completed`, `invoice.*`, `charge.refunded`) |
