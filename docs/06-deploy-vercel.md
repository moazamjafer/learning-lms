# 06 — Deploying to Vercel

The repo is a **monorepo with two Vercel projects**. They must be imported
separately because each has a different root directory.

```
learning-lms/
├── Backend/    → Vercel project #1 (Node functions)
└── Frontend/   → Vercel project #2 (Next.js)
```

Deploy the **backend first**, because the frontend needs its URL at build time.

---

## 1. Backend project

| Setting | Value |
| --- | --- |
| Root Directory | `Backend` |
| Framework Preset | Other |
| Build Command | `npm run build` (from `vercel.json`) |
| Output Directory | *(leave empty)* |
| Install Command | `npm install` (from `vercel.json`) |

### How the function is wired

- `api/_handler.js` boots the Express app from the **compiled `dist/`**.
  It imports compiled JS on purpose: the sources use NodeNext `.js` import
  specifiers, which Vercel's function bundler does not map back to `.ts`.
- `api/index.js` → `export { default } from "./_handler.js"` serves `/api`.
- `api/[...path].js` serves `/api/*` via filesystem routing, which preserves
  `req.url`. There are deliberately **no path rewrites** in `vercel.json` —
  rewrite-to-function rules are the usual cause of "everything 404s".
- Routes are mounted at both `/api` and `/` in `src/app.ts`, so a proxy that
  strips or keeps the prefix both work.

### Environment variables (Project → Settings → Environment Variables)

| Key | Example / notes |
| --- | --- |
| `MONGODB_URI` | Atlas SRV string. Allow `0.0.0.0/0` in Atlas → Network Access. |
| `JWT_SECRET` | 32+ random chars. **Required in production** (the app refuses to boot without it). |
| `JWT_EXPIRES_IN` | `7d` |
| `FRONTEND_URL` | `https://your-frontend.vercel.app` — comma-separated for previews, e.g. `https://app.vercel.app,https://app-git-main.vercel.app`. Drives CORS *and* Stripe redirects. |
| `STRIPE_SECRET_KEY` | `sk_test_…` or `sk_live_…` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` from the endpoint you create in step 3 |
| `PLATFORM_FEE_PERCENT` | `20` |
| `CLOUDINARY_CLOUD_NAME` | from the Cloudinary dashboard |
| `CLOUDINARY_API_KEY` | 15 chars |
| `CLOUDINARY_API_SECRET` | **27 chars, no `*`** — a masked value produces `Invalid Signature` |
| `CLOUDINARY_AUTH_TOKEN_KEY` | optional; enables expiring playback URLs |
| `MEDIA_PLAYBACK_TTL_SECONDS` | `7200` |
| `LLM_MODE` | `auto` (real provider) or `mock` (no key) |
| `LLM_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta/openai` |
| `LLM_API_KEY` | Gemini key |
| `LLM_MODEL` | `gemini-3.5-flash-lite` |
| `LLM_MAX_OUTPUT_TOKENS` | `1024` |
| `LLM_MAX_AGENT_STEPS` | `5` |
| `LLM_REQUESTS_PER_MINUTE` | `20` |

> Never commit these. `.env` and `.env.local` are gitignored.

### After the first deploy

```bash
curl https://<backend>.vercel.app/api/health
# {"status":"ok","db":"connected",...}
```

---

## 2. Frontend project

| Setting | Value |
| --- | --- |
| Root Directory | `Frontend` |
| Framework Preset | Next.js (auto-detected) |

### Environment variables

| Key | Value |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://<backend>.vercel.app/api` |

`NEXT_PUBLIC_*` is **inlined at build time** — set it before building, and
redeploy whenever it changes.

---

## 3. Stripe webhook

Dashboard → Developers → Webhooks → Add endpoint:

```
https://<backend>.vercel.app/api/stripe/webhook
```

Events:

- `checkout.session.completed`
- `invoice.paid`
- `customer.subscription.deleted`
- `charge.refunded`

Copy the signing secret into `STRIPE_WEBHOOK_SECRET` and redeploy the backend.

---

## 4. Cloudinary

Enable **token-based authentication** (Settings → Security) if you want
playback URLs to expire, then set `CLOUDINARY_AUTH_TOKEN_KEY`.

Run the one-time migration to close already-published public URLs:

```bash
cd Backend
npx tsx src/scripts/migrateVideosToAuthenticated.ts --dry-run
npx tsx src/scripts/migrateVideosToAuthenticated.ts
```

---

## 5. Local sanity checks before deploying

```bash
cd Backend  && npm run typecheck && npm run build
cd Frontend && npm run typecheck && npm run build
```

Pre-deploy verification script (checks the compiled function and both route
prefixes without needing Vercel):

```bash
cd Backend
npm run build
set PORT=5055 && node dist/server.js
# then: curl localhost:5055/api/health  and  curl localhost:5055/health
```

---

## Known platform limits

- **Serverless cold starts** reconnect to Mongo per instance; the connection is
  memoised so warm requests reuse it.
- The chat rate limiter is **in-memory per instance**. With several concurrent
  lambda instances the effective limit multiplies. Move it to Redis/Upstash
  before relying on it for billing-grade control.
- Function `maxDuration` is 60s (`vercel.json`). Long agent turns are fine;
  extremely long LLM responses may be cut on the Hobby plan.
- Uploads bypass the backend entirely (browser → Cloudinary), so Vercel's
  request size limit is irrelevant to video upload.
