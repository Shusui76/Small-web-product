# TrustAgent

An AI agent platform built on a simple inversion: **the agent starts with zero permissions**, and you unlock its autonomy over time. Zero-trust security meets gamified progression.

The agent can only take actions on an explicit allowlist, enforced **server-side** — never by the client, never by the model itself. Every action it attempts (allowed, queued, or blocked) is written to an audit log. Consistent, safe usage builds a trust score that unlocks higher autonomy.

## How it works

```
user message ──▶ Claude proposes a tool call
                      │
                      ▼
              ┌─── THE GATE (server) ───┐
              │ category locked?  ──────┼──▶ BLOCKED   (logged, nothing runs)
              │ risk ≤ ceiling?   ──────┼──▶ EXECUTED  (logged as auto-approved)
              │ risk > ceiling?   ──────┼──▶ PENDING   (parked in approval queue)
              └─────────────────────────┘
```

- **5 action categories** — file access, email, web browsing, code execution, spending — each locked at signup.
- **Risk levels per tool** are fixed in server code (`lib/actions/registry.ts`). The model can't argue its way to a lower risk level.
- **Auto-approve ceiling** per category (`none`/`low`/`medium`): anything above it waits for explicit sign-off. High-risk actions *always* queue, at every tier.
- **Trust progression**: reviewing queued actions earns +5 XP (approve *and* deny both count), daily activity extends a streak worth +10 XP/day.

| Tier | Unlock | Grants |
|------|--------|--------|
| 1 · Probation | signup | Unlock categories; everything queues; one-at-a-time approvals |
| 2 · Trusted | 100 XP + 3-day streak | Ceiling up to `low`; batch approve/deny |
| 3 · Autonomous | 300 XP + 7-day streak | Ceiling up to `medium` (semi-autonomous mode) |

> **MVP note:** tool *execution* is simulated — the agent "sends" an email or "runs" code and gets a realistic mock result. The zero-trust pipeline (gate, risk scoring, queue, audit log, RLS) is fully real. Each simulator lives next to its tool definition in `lib/actions/registry.ts`, so swapping in a real executor is a one-function change.

## Tech stack

Next.js 16 (App Router) · Vercel AI SDK 5 + `@ai-sdk/anthropic` · Supabase (auth + Postgres + RLS) · Tailwind CSS 4

## Setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Run the migration**: paste `supabase/migrations/0001_init.sql` into the Supabase SQL editor and run it. This creates all tables, row-level security policies, and a signup trigger.
3. **(Recommended for local dev)** In Supabase → Authentication → Providers → Email, disable "Confirm email" so sign-ups work without an SMTP setup.
4. **Configure env vars**: `cp .env.example .env.local` and fill in your Supabase URL, anon key, service-role key, and Anthropic API key.
5. **Install and run**:

   ```bash
   npm install
   npm run dev
   ```

6. Open http://localhost:3000, sign up, and ask the agent to do something. Watch it get **blocked**, then unlock your first permission.

## Where the security actually lives

- `lib/actions/gate.ts` — the single enforcement point. Every model tool call passes through it; the model and the browser are both just proposal sources.
- `lib/actions/registry.ts` — server-defined risk levels and (simulated) executors.
- `supabase/migrations/0001_init.sql` — RLS: users can `SELECT` their own rows; **no table accepts client writes**. Only the server (service-role key) writes permissions, actions, and trust state.
- `app/api/permissions/route.ts` — tier caps on auto-approve ceilings, enforced server-side.
- `app/api/actions/decide/route.ts` — approvals/denials, ownership-checked, batch gated to tier 2+.
- `proxy.ts` — session refresh + route guarding (UX only; RLS is the real wall).

## Scripts

```bash
npm run dev        # start dev server
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
npm run build      # production build
```

## Deploy

Works on Vercel out of the box: import the repo, set the four env vars from `.env.example`, deploy. No other configuration required.
