# Raw TCP Game Tunnel starter

This starter splits the project into **three separate apps**:

- `panel/` — auth, dashboard, admin, shop, tunnel management
- `node/` — the public tunnel node that accepts players and talks to tunnel clients over a framed **raw TCP** protocol
- `client/` — the small program a host runs next to their game server

## What changed in this version

- The actual tunnel transport is now **raw TCP**, not WebSocket JSON/base64.
- `panel` and `node` are in separate folders so you can deploy them separately.
- Tunnel creation auto-picks:
  - a node/location
  - a free public port on that node
  - a subdomain under your configured base domains
- Plans:
  - free: 1 tunnel max
  - vip: 5 tunnels max
- Tunnel visibility is private to the owner unless the viewer is an admin.
- Admins and owners can delete tunnels.
- Dead clients are cleaned up automatically.
- Nodes expose public locations and latency endpoints so the dashboard can choose the closest node.
- The create page includes service options for:
  - Minecraft Java
  - Minecraft Bedrock
  - Rust
  - Satisfactory

## Important honest limits

- **Minecraft Java** works best with this starter because it is TCP based.
- **Minecraft Bedrock** mainly uses UDP. This starter can create a Bedrock-labelled tunnel record, but the raw TCP tunnel path here is **not a full Bedrock/UDP implementation**.
- `Rust` and `Satisfactory` are included in the UI as service choices, but they may need protocol-specific handling and/or UDP support before they are production-ready.
- A subdomain can be auto-generated and made usable by pointing a wildcard DNS record like `*.games.example.com` to the node IP. Without your DNS provider API, the app cannot create DNS records by itself. Use wildcard DNS for automatic subdomain coverage.
- `one IP per tunnel` is only possible if you really have multiple public IPs attached to nodes. This starter uses **one node IP with one public port per tunnel**.

## How node/location auto-pick works

1. The dashboard loads the list of enabled nodes.
2. The browser pings each node's `/latency` endpoint.
3. The panel stores the tunnel on the node with the lowest measured latency that supports the selected service.

That means the node choice is based on the host's browser location/path, which is a practical way to estimate the closest available node without a paid GeoIP service.

## Folder setup

```
mc-tunnel-raw-split/
  panel/
  node/
  client/
```

## Panel setup

```bash
cd panel
cp .env.example .env
npm install
npm run seed-admin
npm start
```

## Node setup

On each VPS/node:

```bash
cd node
cp .env.example .env
npm install
npm start
```

## Client setup

After creating a tunnel in the dashboard, copy the shown token into `client/.env`.

```bash
cd client
cp .env.example .env
npm install
npm start
```

## DNS / automatic subdomains

Set wildcard A records to each node domain you use. Example:

- `*.games.example.com -> 173.208.144.124`
- `*.au.games.example.com -> 1.2.3.4`

Then a generated subdomain like `dylan-a1b2.games.example.com` will resolve automatically because the wildcard already points at the node.

## Separate deployment model

- Upload `panel/` to your website/app host.
- Upload `node/` to each VPS node.
- Hosts only run the `client/` app.

## Default pages

- `/` login + signup
- `/dashboard.html` dashboard and tunnel creation
- `/admin.html` admin page
- `/shop.html` shop page
