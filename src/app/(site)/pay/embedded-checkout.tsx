"use client";

import { useEffect, useRef, useState } from "react";

const APPEARANCE = {
  theme: "stripe",
  labels: "auto",
  inputs: "spaced",
  variables: {
    borderRadius: "4px",
    colorBackground: "#ffffff",
    colorDanger: "#df1b41",
    colorPrimary: "#0570de",
    colorSuccess: "#00c853",
    colorText: "#30313d",
    fontFamily: "default",
    fontSizeBase: "16px",
    spacingUnit: "4px",
  },
};

export function EmbeddedCheckout({ clientSecret, publishableKey }: { clientSecret: string; publishableKey: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      await loadStripeJs();
      const stripeFactory = (window as unknown as { Stripe?: (key: string) => any }).Stripe;
      if (!stripeFactory) {
        setError("Stripe.js failed to load. Check your connection and refresh.");
        return;
      }
      const stripe = stripeFactory(publishableKey);
      const checkout = stripe.initCheckoutFormSdk({ clientSecret, appearance: APPEARANCE });
      const form = checkout.createForm({ layout: "expanded" });
      form.mount(containerRef.current!);

      const loadActionsResult = await checkout.loadActions();
      if (loadActionsResult.type !== "success") {
        setError("Couldn't load the payment form. Please refresh and try again.");
        return;
      }
      form.on("confirm", async (event: unknown) => {
        try {
          await loadActionsResult.actions.confirm({ formConfirmEvent: event });
        } catch (e) {
          console.error("Payment confirmation error:", e);
          setError("Payment failed or was declined — check your details and try again. You can retry below.");
        }
      });
    }

    init().catch((e) => {
      console.error(e);
      if (!cancelled) setError("Something went wrong loading the payment form.");
    });
    return () => {
      cancelled = true;
    };
  }, [clientSecret, publishableKey]);

  return (
    <div>
      {error ? <p className="mb-3 text-sm text-red-500">{error}</p> : null}
      <div ref={containerRef} className="min-h-40" />
      <p className="mt-4 text-center text-xs text-muted">
        Changed your mind?{" "}
        <a href="/dashboard" className="underline">
          Return to dashboard
        </a>{" "}
        — your order will stay pending payment.
      </p>
    </div>
  );
}

function loadStripeJs(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as unknown as { Stripe?: unknown }).Stripe) return resolve();
    const script = document.createElement("script");
    script.src = "https://js.stripe.com/dahlia/stripe.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Stripe.js"));
    document.head.appendChild(script);
  });
}
