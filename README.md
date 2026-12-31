# OutbackServers — Website (`outbackservers.xyz`)

Public storefront: marketing pages, game/VPS/dedicated product catalog,
registration, Stripe checkout, donations, and customer dashboard links into
the panel. Shares the same PostgreSQL database as the panel.

Next.js 16 (App Router, Turbopack), TypeScript, Tailwind CSS v4, Prisma 7,
argon2id auth, DB-backed sessions, Stripe (checkout + webhooks).

## Setup

```bash
npm install
cp .env.example .env   # DATABASE_URL, Stripe keys, panel/status URLs
npm run db:push        # sync schema (shared DB — see panel repo)
npm run dev            # http://localhost:3001
```

## Env

- `DATABASE_URL` — shared Postgres (same DB as the panel)
- `PGSSL_INSECURE` — set `true` only for local non-TLS Postgres
- `NEXT_PUBLIC_PANEL_URL` — links into the panel (default dev: `http://localhost:40001`)
- `NEXT_PUBLIC_STATUS_URL` — links to the status page
- `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`

## Structure

- `src/app/(site)/` — public pages (games, dedicated, donate, order, pay, dashboard)
- `src/app/api/` — checkout, order, pay, promo, donate, Stripe webhooks
- `src/lib/` — prisma client, auth, stripe helpers
- `prisma/` — schema (subset of the shared panel schema)

## Notes

- `postinstall` runs `prisma generate`.
- Payments are Stripe test keys in dev; webhooks need `stripe listen` locally.
- Orders created here are picked up by the panel's provisioning sweep.
