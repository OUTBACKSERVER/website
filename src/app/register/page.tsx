"use client";

import Link from "next/link";
import { useActionState } from "react";
import { register, type RegisterResult } from "@/lib/actions";
import { inputClass, btnPrimary } from "@/components/ui";

export default function RegisterPage() {
  const [state, formAction, pending] = useActionState<RegisterResult | null, FormData>(register, null);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 text-accent text-lg font-bold">OB</div>
          <h1 className="text-xl font-bold">Create your account</h1>
          <p className="mt-1 text-sm text-muted">One account for the website and panel</p>
        </div>
        <form action={formAction} className="space-y-4 rounded-xl border border-border bg-card p-6">
          {state?.error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{state.error}</div>
          )}
          <div>
            <label className="mb-1 block text-sm font-medium">Username</label>
            <input name="username" required minLength={3} maxLength={32} autoComplete="username" className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Email</label>
            <input name="email" type="email" required autoComplete="email" className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Password</label>
            <input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
          </div>
          <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
            {pending ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-muted">
          Already have an account?{" "}
          <a href={`${process.env.NEXT_PUBLIC_PANEL_URL ?? "http://localhost:3000"}/login`} className="text-accent hover:underline">Sign in</a>
        </p>
      </div>
    </div>
  );
}
