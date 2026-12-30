# Deploying OutbackServers Website to wispbyte.com

This is the public website (`outbackservers.xyz` content). It's a Next.js 16 app
that reads the shared Aiven PostgreSQL database.

## Requirements

Your wispbyte.com plan must support **Node.js applications** (cPanel "Setup Node.js
App" / CloudLinux Node.js Selector, or a VPS with Node 20+). Shared PHP-only hosting
cannot run this.

## Files in this zip

Everything needed to build and run the app — **no `node_modules`, no `.env`, no
build output**. Secrets stay out of the zip on purpose.

## Setup

### 1. Upload

Upload the zip to your hosting account and extract it, e.g. to
`/home/USER/outbackservers-website/`.

### 2. Install dependencies

```bash
cd outbackservers-website
npm install
```

### 3. Create `.env`

```bash
cp .env.example .env
```

Edit `.env`:

```env
DATABASE_URL="postgres://USER:PASSWORD@HOST:PORT/defaultdb?sslmode=require"
PGSSL_INSECURE=true
NEXT_PUBLIC_PANEL_URL="https://panel.outbackservers.xyz"
```

> For production, download the Aiven CA certificate and set
> `DATABASE_CA_CERT_PATH=/path/to/ca.pem` instead of `PGSSL_INSECURE`.

### 4. Generate the database client

```bash
npx prisma generate
```

### 5. Build

```bash
npm run build
```

### 6. Run

**Startup command** (paste into the wispbyte startup command box):

```bash
cd /home/container
/usr/local/bin/npm install-scripts approve argon2 esbuild prisma @prisma/engines 2>/dev/null || true
/usr/local/bin/npm install
if [ ! -f .next/BUILD_ID ]; then NODE_OPTIONS="--max-old-space-size=2048" /usr/local/bin/npm run build || /usr/local/bin/npx next build --webpack; fi
exec /usr/local/bin/npm start
```

> `npm install-scripts approve` is required on wispbyte — its npm blocks
> postinstall scripts (argon2 native build, prisma engines, esbuild) which the
> app needs. If `approve` isn't recognized, run `npm install-scripts ls` first
> to see pending scripts, then approve each by name.
>
> The build only runs when `.next/BUILD_ID` is missing, so restarts are fast.
> `NODE_OPTIONS` raises the heap for the Turbopack build; the `--webpack`
> fallback covers hosts where Turbopack crashes (exit 135).

### 7. Verify

- `https://wispbyte.com/` (or your mapped domain) → landing page
- `https://wispbyte.com/pricing` → live plans from the database
- `https://wispbyte.com/register` → account creation (shared with the panel)

## Updating

Re-upload the zip, extract over the old folder, then:

```bash
npm install
npx prisma generate
npm run build
pm2 restart outbackservers-website
```

## Troubleshooting

- **Blank page / 500:** check `pm2 logs` or the Node.js app error log; usually a
  missing env var or DB connectivity issue.
- **TLS error to Aiven:** set `PGSSL_INSECURE=true` (dev) or provide the CA cert.
- **Pricing page empty:** the `Product` table may have no active rows — seed them
  from the panel admin → Billing.
