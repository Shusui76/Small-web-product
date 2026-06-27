# BlockerDesk

BlockerDesk is a small, local-first launch blocker triage board for founders and builders who need to clear the last issues before shipping.

It is intentionally frontend-only: no backend, no database, no auth, no API routes, and no environment variables. Blockers persist in browser `localStorage`.

## What It Does

- Track blockers across New, Investigating, Waiting, and Ready to Clear.
- Filter by owner, severity, and launch-critical status.
- Sort by due date or severity.
- Edit blocker stage, owner, severity, and critical status inline.
- Show launch readiness and launch-critical counts.
- Copy a concise Markdown action plan for the highest-priority blockers.

## Tech Stack

- Framework: Next.js App Router
- Runtime: React 19 on Next.js 15
- Language: TypeScript
- Styling: Tailwind CSS
- Icons: lucide-react
- Package manager: npm with `package-lock.json`

## Run Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Next.js, usually `http://localhost:3000`.

## Production Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

`npm test` currently runs the TypeScript check.

## Deploy To Vercel

1. Push this folder to a GitHub, GitLab, or Bitbucket repository.
2. In Vercel, create a new project from that repository.
3. Use the settings below.
4. Leave environment variables empty.
5. Deploy.

### Vercel Settings

- Framework Preset: `Next.js`
- Root Directory: `.` if this folder is the repository root
- Install Command: `npm install`
- Build Command: `npm run build`
- Output Directory: leave empty
- Development Command: `npm run dev`
- Node.js Version: Vercel default, or Node 22.x
- Environment Variables: none required

## Deployment Notes

- The production build is static for the current app routes.
- No service credentials are required at runtime.
- User data is stored per browser/device in `localStorage`.
- The QA report is in `design-qa.md`.
