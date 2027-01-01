export const instant = false;

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of Service" };

const sections: { h: string; body: string[] }[] = [
  {
    h: "1. Agreement",
    body: [
      "These Terms of Service govern your use of OutbackServers and any services we provide, including game server hosting, VPS, dedicated servers, and related extras. By creating an account or using the service you agree to these terms. If you do not agree, do not use the service.",
    ],
  },
  {
    h: "2. Accounts",
    body: [
      "You must provide accurate registration information and keep your credentials secure. You are responsible for all activity under your account. You must be old enough to form a binding contract in your jurisdiction.",
    ],
  },
  {
    h: "3. Services & Billing",
    body: [
      "Subscriptions are billed in advance on the selected interval and renew automatically until cancelled. Prices are listed in Australian Dollars (AUD); if you pay in another currency, the amount charged is converted at the payment provider's exchange rate.",
      "We may change plans, pricing or features with reasonable notice. Continued use after a change constitutes acceptance.",
    ],
  },
  {
    h: "4. Acceptable Use",
    body: [
      "You may not use the service for anything illegal, to attack or disrupt other customers or networks, to host malware, or to violate the terms of any game or software you run. We may suspend or terminate accounts that abuse the service.",
    ],
  },
  {
    h: "5. Server Data",
    body: [
      "You are responsible for your server data. We recommend keeping backups. We do not guarantee against data loss and are not liable for it except where required by law.",
    ],
  },
  {
    h: "6. Availability",
    body: [
      "We aim for high availability but do not guarantee uninterrupted service. Scheduled maintenance will be announced where possible.",
    ],
  },
  {
    h: "7. Termination",
    body: [
      "You may cancel at any time; service continues until the end of the paid period. We may terminate accounts for breaches of these terms. Refunds on termination are governed by our Refund Policy.",
    ],
  },
  {
    h: "8. Liability",
    body: [
      "The service is provided \"as is\". To the maximum extent permitted by law, our liability is limited to the amount you paid us in the 12 months before the claim.",
    ],
  },
  {
    h: "9. Changes",
    body: [
      "We may update these terms from time to time. Material changes will be announced via the website or Discord. Continued use after changes take effect constitutes acceptance.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Terms of Service</h1>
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
