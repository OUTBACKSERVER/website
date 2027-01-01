import { NextResponse } from "next/server";

// Customer cancelled on PayPal's side — send them back to the dashboard
// where the order still shows as awaiting payment.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? url.origin;
  return NextResponse.redirect(`${origin}/dashboard?payment=cancelled`);
}
