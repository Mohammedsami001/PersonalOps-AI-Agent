# PersonalOps AI Agent

> A response prioritization engine for your inbox. Never miss replying to what actually matters.

PersonalOps connects to Gmail, scores every thread for importance, detects missed replies, and gives you a concise daily briefing with clear actions: **Reply now**, **Snooze**, **Mark done**.

This is the MVP described in the project brief — built with Next.js 14, NextAuth, Gmail API, Gemini, Prisma, and Tailwind + shadcn/ui.

## What it does

1. **Connect Gmail** — one-click OAuth (read, send, modify scopes).
2. **Onboarding** — add 5–10 important contacts.
3. **Importance scoring** — combines sender weight, sender frequency, urgent keywords, thread age, and missed-reply detection.
4. **Summarization** — Gemini compresses important threads into one-line summaries.
5. **Daily Brief** — 3–5 items max, with actions:
   - **Reply now** — opens an AI-drafted reply you can edit and send via Gmail.
   - **Snooze** — push the thread to later.
   - **Mark done** — close it out.
6. **Cron endpoint** — `POST /api/cron/daily-brief` builds briefings for all users (run from any scheduler).

## Quick start

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env.local
# Fill in:
#   NEXTAUTH_SECRET (openssl rand -base64 32)
#   GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET (see below)
#   GEMINI_API_KEY   (https://aistudio.google.com/app/apikey)

# 3. Init database
npm run db:push

# 4. Run
npm run dev
```

Open http://localhost:3000.

## Google OAuth setup

1. Go to [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** of type **Web application**.
3. Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`.
4. Enable the **Gmail API** on the project.
5. On the OAuth consent screen, add these scopes:
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.send`
   - `https://www.googleapis.com/auth/gmail.modify`
6. Add yourself as a test user.
7. Paste the client ID and secret into `.env.local`.

## Gemini

Grab a free key from https://aistudio.google.com/app/apikey and drop it in `GEMINI_API_KEY`. The app degrades gracefully (non-AI summaries and a template reply) if the key is missing, so you can demo without it.

## Architecture

```
src/
├── app/
│   ├── page.tsx                    # Landing
│   ├── login/                      # Google sign-in
│   ├── onboarding/                 # 3-step setup
│   ├── dashboard/                  # Today's Brief
│   ├── settings/                   # Manage contacts
│   └── api/
│       ├── auth/[...nextauth]/
│       ├── gmail/sync/             # Pull + score threads
│       ├── briefing/               # Read today's brief
│       ├── contacts/               # CRUD important contacts
│       ├── onboarding/complete/
│       ├── actions/reply/          # GET draft, POST send
│       ├── actions/snooze/
│       ├── actions/done/
│       └── cron/daily-brief/       # Nightly job (x-cron-secret)
├── lib/
│   ├── auth.ts                     # NextAuth + token refresh
│   ├── gmail.ts                    # Gmail API wrappers
│   ├── scoring.ts                  # Importance scoring engine
│   ├── gemini.ts                   # Summarize + draft reply
│   ├── prisma.ts
│   └── utils.ts
└── components/
    ├── ui/                         # shadcn-style primitives
    └── providers.tsx
prisma/schema.prisma                # User, Account, EmailItem, Briefing, ...
```

## Scoring signals (see `src/lib/scoring.ts`)

| Signal | Impact |
|---|---|
| Important contact (weight 1–10) | +5 per weight point |
| Frequent sender (≥10 msgs / 6 months) | +15 |
| Moderate sender (3–9 msgs / 6 months) | +8 |
| Urgent keywords (urgent, deadline, interview, …) | +20 |
| Promo / newsletter / no-reply | –30 |
| Unread | +5 |
| Missed reply (> 6h, last msg not from you) | +15 |

Score → category:
- **≥ 55** → `needs_reply`
- **25–54** → `fyi`
- **< 25** → `low`

## Cron / scheduled briefings

Deploy-anywhere approach: hit the endpoint from any scheduler (Vercel Cron, GitHub Actions, cron-job.org).

```bash
curl -X POST https://your-host/api/cron/daily-brief \
  -H "x-cron-secret: $CRON_SECRET"
```

## Roadmap (post-MVP)

- WhatsApp / Slack surfaces
- Smart snooze suggestions
- Learning loop (contact importance inferred from reply behavior)
- Morning email digest delivery
- Mobile PWA polish
