This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Visitor thoughts board

`/api/thoughts` accepts a public note (1–240 characters), a rating (1–5), two ASCII letter initials, and a pastel color. React renders note text as plain text. The board displays the latest 80 notes. Contributions have server validation, same-origin checks for browser requests, and a best-effort in-process rate limit of five posts per minute per IP.

Local development and a persistent Node server use one atomically written file per note under `.data/thoughts` (excluded from Git). Notes are shared across visitors and survive server restarts. Set `THOUGHTS_DATA_DIR` to a persistent mounted directory for a container deployment; back up that directory. The owner can remove a note's JSON file to moderate it. There is no public delete endpoint.

For Vercel or another serverless deployment, apply the `visitor_thoughts` table, index and RLS statements in `supabase/schema.sql`, then set `THOUGHTS_STORAGE=supabase`, `SUPABASE_URL`, and the server-only `SUPABASE_SERVICE_ROLE_KEY`. Never prefix the service key with `NEXT_PUBLIC_`. Moderate records in the Supabase dashboard. Vercel fails clearly until persistent storage is configured; it does not silently save into temporary files. A database migration has been provided, but is not applied automatically.

## Mailbox and leaderboards

The world's mailbox and the three leaderboards (100 m, biggest catch, beat the engine) share one Supabase database. The site is a static export on GitHub Pages, so the browser talks to Supabase directly (`src/lib/db.ts`) with the **publishable (anon) key**, which can only do what the row-level-security policies allow: anyone may send a letter (nobody but you can read one) and anyone may read the boards and post a score within the bounds.

1. In the Supabase SQL editor, run `supabase/schema.sql` (it is safe to run again).
2. Copy the project URL and the anon / publishable key from Project Settings → API.
3. Local development: add them to `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. GitHub Pages: add the same two names as repository **variables** (Settings → Secrets and variables → Actions → Variables). The Pages workflow passes them to the build.

Read your mail in the dashboard's Table Editor (`mail`), or with `select created_at, name as "from", message from mail order by created_at desc;`. Without the keys, scores are kept in the visitor's own browser and letters show "not sent".
