# Deploying Rampremi to Vercel

This project is a TanStack Start app built with Nitro. Nitro auto-detects the
Vercel build environment, so deploying from GitHub → Vercel works out of the
box with no code changes.

## One-time setup

1. Push this repo to GitHub (Lovable → Plus → GitHub → Connect project).
2. In Vercel: New Project → Import your GitHub repo.
3. Framework preset: **Other** (Vercel auto-detects Vite / Nitro).
4. Build command: `bun run build` (or `npm run build`).
5. Output directory: leave default (Nitro emits `.vercel/output`).
6. Add environment variable:
   - `NVIDIA_API_KEY` = your NVIDIA API key
   - (optional) `NITRO_PRESET` = `vercel` (Nitro sets this automatically on Vercel)
7. Deploy.

## Local editable content

- Daily Pro password and Super Key: `config/pro-password.ts`
- Editable UI text: `config/site-content.ts` (mirrored for reference in
  `public/text.html`)

## Notes

- The in-memory IP rate limiter resets on each serverless cold start. This is
  fine as a soft abuse deterrent. For strict enforcement, back it with a KV
  store (Vercel KV / Upstash Redis).
- Never commit real secrets. `NVIDIA_API_KEY` must live in Vercel's project
  settings, not in the repo.