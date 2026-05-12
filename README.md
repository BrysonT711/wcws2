# WCWS Bracket Pool · 2026

A friends-and-family bracket pool for the **2026 NCAA Division I Softball
Championship**. Built on the verified official NCAA bracket data file shipped
in this repo at `src/data/verified.json`. Designed for static hosting on
**Cloudflare Pages** with **Supabase** as the database and realtime layer —
**no Node backend** in production.

## Features

- Editorial / sports-desk visual identity (newspaper rhythm, scorebug cards).
- Four routes (hash-based, deploy-safe):
  - `#/` — front page, scoring, source verification.
  - `#/picks` — full bracket entry: regionals → super regionals → WCWS
    finalists → champion → tiebreaker (total runs in the championship series).
  - `#/leaderboard` — live standings, picks revealed after first pitch.
  - `#/admin` — admin posts official results; live re-scoring via Supabase realtime.
- One bracket per display name, enforced by a unique normalized name column in
  Postgres.
- Picks lock automatically at the **verified first pitch** from the data file
  (`Fri, May 15, 10:00 AM CT`, Florida A&M vs. Florida at the Gainesville
  Regional). After lock, all submitted brackets are revealed.
- Scoring: 1 / 2 / 3 / 5 points for regional / super regional / WCWS finalist
  / champion. Tiebreaker is total runs in the championship series.
- No `localStorage`, `sessionStorage`, `indexedDB`, or cookies — only React
  state and Supabase.

## Quick start (local)

```bash
npm install
cp .env.example .env          # fill in your Supabase URL and anon key
npm run dev                   # http://localhost:5173
npm run build                 # produces dist/
```

If you skip `.env`, the app still renders the bracket and rules and shows a
"setup required" banner; submissions and results will be disabled.

## Supabase setup

1. Create a new Supabase project. Note the **Project URL** and **anon key**
   under *Project Settings → API*.
2. Open the SQL editor and run `supabase/migration.sql` (also in this repo).
   This creates:
   - `entries` (one bracket per display name, unique normalized name index)
   - `results` (singleton row with the official outcome)
   - row-level security policies for public reads, public inserts on
     `entries`, and public updates on `results` (gated client-side by your
     `VITE_ADMIN_PIN`).
   - Realtime publication of both tables.
3. Confirm Realtime is enabled (it is by default on the `supabase_realtime`
   publication).
4. (Optional but recommended) tighten admin writes: replace the open `results`
   update policy with a Supabase Edge Function that requires the service-role
   key and a server-side admin token.

## Cloudflare Pages deploy

1. Push this repository to GitHub.
2. In Cloudflare Pages → *Create a project* → connect the repo.
3. Build settings:
   - **Framework preset:** None (or Vite)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** `/` (or the path to this folder if you mono-repo it)
4. Environment variables (Production *and* Preview):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_ADMIN_PIN` *(optional)*
5. Save & deploy. Cloudflare Pages will run `npm run build` and serve `dist/`
   on a `*.pages.dev` subdomain. The included `public/_redirects` already
   forwards everything to `index.html`, so hash routing works on first load
   from any URL.

## Data source

`src/data/verified.json` is the source of truth and is imported directly by
the app. It was generated against the NCAA bracket GraphQL API for the 2026
Women's College World Series. Display times are Central Time. Super regional
hosts and game times are **TBA** in official NCAA data; the bracket *path*
from each regional winner is verified in the API and shown in the UI.

Official source URLs are listed inline on the front page. They include:

- Official bracket page
- Official bracket GraphQL endpoint
- Official broadcast info
- Official daily schedule
- Official 2026 schedule article
- Official 2026 field announcement

## Scripts

| Script              | What it does                                  |
|---------------------|-----------------------------------------------|
| `npm run dev`       | Vite dev server                               |
| `npm run build`     | Type-check + production build into `dist/`    |
| `npm run preview`   | Preview the production build locally          |
| `npm run typecheck` | TypeScript type-check only                    |
| `npm run test`      | Placeholder; build is the verification step   |

## Tech

- Vite 5 · React 18 · TypeScript 5 · Tailwind CSS 3
- `@supabase/supabase-js` for data + Postgres Changes realtime
- Hash router (no dependency) for static-host compatibility

## What still needs your setup

- Create the Supabase project, run the SQL migration, and put the URL/anon
  key into Cloudflare Pages env vars.
- (Optional) replace the open admin write policy with an Edge Function for
  production-grade access control.
- (Optional) tell people your admin URL is `<host>/#/admin` and share the PIN
  with whoever is running the pool.
