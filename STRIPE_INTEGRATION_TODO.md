# Stripe Integration — Remaining Setup

The Checkout Session calls now use `ui_mode: "form"` (embedded payment form, Dahlia+ API via stripe-node 23.4 / API `2026-12-16.endive`). Checkout routes no longer redirect to Stripe's hosted page — they return `/pay?payment=<id>`, which mounts the embedded form client-side.

## Values to Replace

The following values are placeholders and must be updated before going live.

**Files containing placeholders:**
- [.env](.env) / [.env.example](.env.example)

| Field | Current Value | What to Set |
|-------|--------------|-------------|
| `STRIPE_SECRET_KEY` | *(empty)* | Your Stripe secret key — `sk_test_...` for testing, `sk_live_...` for production ([dashboard.stripe.com/apikeys](https://dashboard.stripe.com/apikeys)) |
| `STRIPE_WEBHOOK_SECRET` | *(empty)* | Signing secret (`whsec_...`) from the webhook endpoint you create |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | *(empty)* | Your Stripe publishable key — `pk_test_...` / `pk_live_...` (must pair with the secret key's mode) |

All existing `mode`, `line_items`, `return_url`, and `metadata` parameters already contain real application values — nothing to replace there.

## Configured Parameters

These parameters were configured in Checkout Studio and are set in all four Checkout Session calls:

**Files containing these parameters:**
- [src/app/api/order/checkout/route.ts](src/app/api/order/checkout/route.ts) — game server orders
- [src/app/api/plan-order/checkout/route.ts](src/app/api/plan-order/checkout/route.ts) — VPS/dedicated plan orders
- [src/app/api/checkout/route.ts](src/app/api/checkout/route.ts) — subscriptions
- [src/app/api/donate/route.ts](src/app/api/donate/route.ts) — donations

| Parameter | Value |
|-----------|-------|
| ui_mode | `"form"` |
| billing_address_collection | `"auto"` |
| phone_number_collection | `{ enabled: false }` |
| automatic_tax | `{ enabled: false }` |
| submit_type | `"auto"` |
| integration_identifier | `"custom_embedded_web_0001"` |

**Note:** `payment_method_collection` was intentionally omitted — all sessions use `mode: "payment"` (one-time charges), and the API only accepts that parameter for `mode: "subscription"`. If you later add recurring Stripe subscriptions, add `payment_method_collection: "always"` to that call only.

## Setup and Next Steps

1. **Stripe account**: complete activation at [dashboard.stripe.com](https://dashboard.stripe.com) (business details + bank account) before live payments work.
2. **Keys**: add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to `.env` (and to Vercel env vars if deployed there). Test keys start with `sk_test_`/`pk_test_`.
3. **Webhook** (required — this is what marks orders paid): Stripe Dashboard → Developers → Webhooks → Add endpoint → `https://<your-domain>/api/webhooks/stripe`, events `checkout.session.completed` + `checkout.session.expired`. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`. For local testing use `stripe listen --forward-to localhost:3001/api/webhooks/stripe`.
4. **Deploy**: `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is inlined at build time — set it before `npm run build` / Vercel deploy.

## How It Works

1. Wizard submits order → API route creates a `Payment` row + Stripe Checkout Session (`ui_mode: "form"`) → stores `session.id` in `payment.reference` → returns `/pay?payment=<id>`.
2. `/pay` (server component) verifies the payment belongs to the logged-in user, retrieves the session's `client_secret`, and renders `EmbeddedCheckout`.
3. `EmbeddedCheckout` loads `https://js.stripe.com/dahlia/stripe.js` (never bundled — PCI), calls `stripe.initCheckoutFormSdk({ clientSecret, appearance })`, mounts the form, and wires `confirm` → `actions.confirm(...)`.
4. On success Stripe redirects the customer to the session's `return_url` (the dashboard with the order's paid flag). The webhook independently marks the payment/order paid and triggers provisioning.

## Testing

- Test card: `4242 4242 4242 4242`, any future expiry, any CVC/ZIP.
- Use `sk_test_` + `pk_test_` together; use `stripe listen` locally for webhook delivery.
- Decline card for failure-path testing: `4000 0000 0000 0002`.

## Project Structure (new files)

- `src/app/(site)/pay/page.tsx` — payment page (server component, auth + session retrieval)
- `src/app/(site)/pay/embedded-checkout.tsx` — client component mounting the Stripe Checkout Form SDK

## Resources

- https://support.stripe.com
- https://docs.stripe.com/mcp
- https://docs.stripe.com/checkout/embedded-form
