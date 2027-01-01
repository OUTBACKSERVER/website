export const instant = false;

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy" };

const sections: { h: string; body: string[] }[] = [
  {
    h: "1. What we collect",
    body: [
      "Account data: username, email address and a hashed password. Billing data is processed by our payment providers (Stripe and PayPal) — we never see or store your full card details.",
      "Service data: server configurations, usage statistics, and technical logs needed to run and secure the service.",
    ],
  },
  {
    h: "2. How we use it",
    body: [
      "We use your information to provide and improve the service, process payments, send service-related notifications, prevent abuse, and comply with legal obligations.",
    ],
  },
  {
    h: "3. Third parties",
    body: [
      "Payments are handled by Stripe and PayPal under their own privacy policies. We do not sell your personal information.",
    ],
  },
  {
    h: "4. Cookies",
    body: [
      "We use essential cookies for login sessions and preferences. No advertising trackers are used.",
    ],
  },
  {
    h: "5. Retention & security",
    body: [
      "We keep account data while your account is active and as required for billing/tax records. Passwords are stored using Argon2id hashing; connections are encrypted in transit.",
    ],
  },
  {
    h: "6. Your rights",
    body: [
      "You may request access to, correction of, or deletion of your personal data by contacting support. Some data must be retained for legal or billing reasons.",
    ],
  },
  {
    h: "7. Changes",
    body: [
      "We may update this policy from time to time; material changes will be announced on the website.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Privacy Policy</h1>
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
