export const instant = false;

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { stripe, stripeEnabled } from "@/lib/stripe";
import { EmbeddedCheckout } from "./embedded-checkout";
import { formatMoney } from "@/lib/currency";

export default async function PayPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string }>;
}) {
  const user = await requireUser();
  const { payment: paymentId } = await searchParams;

  if (!paymentId) {
    return <PayMessage title="Missing payment" body="No payment was specified." />;
  }

  const payment = await prisma.payment.findFirst({
    where: { id: paymentId, userId: user.id, provider: "stripe" },
  });
  if (!payment) {
    return <PayMessage title="Payment not found" body="This payment doesn't exist or isn't yours." />;
  }
  if (payment.status === "paid") {
    return <PayMessage title="Already paid" body="This payment has already been completed." link="/dashboard" linkLabel="Go to dashboard" />;
  }
  if (!payment.reference || !stripeEnabled()) {
    return <PayMessage title="Payment unavailable" body="This payment can't be completed online. Contact support if you were charged." link="/dashboard" linkLabel="Go to dashboard" />;
  }

  const s = stripe();
  const session = await s!.checkout.sessions.retrieve(payment.reference);
  const clientSecret = session.client_secret;
  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!clientSecret || !publishableKey) {
    return <PayMessage title="Payment unavailable" body="Stripe isn't fully configured yet. Please try again later." link="/dashboard" linkLabel="Go to dashboard" />;
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <h1 className="mb-1 text-2xl font-bold">Complete payment</h1>
      <p className="mb-6 text-sm text-muted">
        {formatMoney(payment.amountCents, payment.currency)}
      </p>
      <EmbeddedCheckout clientSecret={clientSecret} publishableKey={publishableKey} />
    </div>
  );
}

function PayMessage({ title, body, link, linkLabel }: { title: string; body: string; link?: string; linkLabel?: string }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-muted">{body}</p>
      {link && (
        <Link href={link} className="mt-6 inline-block text-sm font-medium text-primary underline">
          {linkLabel ?? "Continue"}
        </Link>
      )}
    </div>
  );
}
