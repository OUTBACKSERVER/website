"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type AuthResult } from "@/lib/actions";
import { inputClass, btnPrimary } from "@/components/ui";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState<AuthResult | null, FormData>(login, null);

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm flex-col justify-center px-4 py-16">
      <h1 className="mb-6 text-center text-2xl font-bold">Sign in</h1>
      <form action={formAction} className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <label className="mb-1 block text-sm font-medium">Username or email</label>
          <input name="login" required autoComplete="username" className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Password</label>
          <input name="password" type="password" required autoComplete="current-password" className={inputClass} />
        </div>
        {state?.error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{state.error}</div>}
        <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
        <p className="text-center text-sm text-muted">
          No account? <Link href="/register" className="text-accent hover:underline">Register</Link>
        </p>
      </form>
    </div>
  );
}
