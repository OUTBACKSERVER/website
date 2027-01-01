export const instant = false;

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Refund Policy" };

const sections: { h: string; body: string[] }[] = [
  {
    h: "1. Subscriptions",
    body: [
      "Monthly and annual subscriptions are refundable within 48 hours of the initial purchase if the service has not been meaningfully used. Renewal payments are generally non-refundable, but we may make exceptions at our discretion.",
    ],
  },
  {
    h: "2. One-time orders",
    body: [
      "Game server, VPS and dedicated server orders are refundable within 48 hours of purchase provided the server has not been provisioned or actively used. Once a server has run and been used, the fee is non-refundable.",
    ],
  },
  {
    h: "3. Donations",
    body: [
      "Donations are voluntary contributions and are non-refundable.",
    ],
  },
  {
    h: "4. How to request",
    body: [
      "Open a ticket via the Support page — choose the **Refund Request** category — within the refund window, including your order ID and reason. Approved refunds are returned to the original payment method and typically take 5–10 business days to appear.",
    ],
  },
  {
    h: "5. Exceptions",
    body: [
      "We may refund outside these windows where a service failure was clearly our fault. Chargebacks filed without contacting us first may result in account suspension.",
    ],
  },
];

export default function RefundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Refund Policy</h1>
      <p className="mt-2 text-sm text-muted">Last updated: 2026</p>
      <div className="mt-8 space-y-6">
        {sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-lg font-semibold">{s.h}</h2>
            {s.body.map((p, i) => (
              <p key={i} className="mt-2 text-sm leading-relaxed text-muted">{p}</p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
