"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Gamepad2,
  Server,
  Package,
  Heart,
  Activity,
  ShieldCheck,
  BookOpen,
  LogOut,
  Menu,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logout } from "@/lib/actions";
import { ThemeToggle } from "@/components/theme-toggle";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  external?: boolean;
}

const STATUS_URL = process.env.NEXT_PUBLIC_STATUS_URL ?? "";

const nav: NavItem[] = [
  { href: "/games", label: "Games", icon: Gamepad2 },
  { href: "/dedicated", label: "Dedicated & VPS", icon: Server },
  { href: "/extras", label: "Extras", icon: Package },
  { href: "/donate", label: "Donate", icon: Heart },
  { href: STATUS_URL || "/status", label: "Status", icon: Activity, external: Boolean(STATUS_URL) },
  { href: "/docs", label: "Docs", icon: BookOpen },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
];

export function SiteSidebar({ username, isAdmin, siteName = "OutbackServers" }: { username: string | null; isAdmin: boolean; siteName?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center border-b px-5">
        <Link href="/" className="text-[15px] font-semibold tracking-tight">
          {siteName}
          <span className="ml-2 rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted">Store</span>
        </Link>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
        {nav.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const cls = cn(
            "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
            active
              ? "bg-primary font-medium text-primary-foreground"
              : "text-muted hover:bg-muted hover:text-foreground",
          );
          if (item.external) {
            return (
              <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className={cls}>
                <item.icon className="size-4 shrink-0" />
                {item.label}
              </a>
            );
          }
          return (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={cls}>
              <item.icon className="size-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}

        {isAdmin && (
          <Link
            href="/admin"
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
              pathname.startsWith("/admin")
                ? "bg-primary font-medium text-primary-foreground"
                : "text-muted hover:bg-muted hover:text-foreground",
            )}
          >
            <ShieldCheck className="size-4 shrink-0" />
            Admin
          </Link>
        )}
      </nav>

      <div className="flex items-center justify-center gap-3 border-t px-3 py-2 text-[11px] text-muted">
        <Link href="/terms" onClick={() => setOpen(false)} className="hover:text-foreground hover:underline">Terms</Link>
        <span>·</span>
        <Link href="/privacy" onClick={() => setOpen(false)} className="hover:text-foreground hover:underline">Privacy</Link>
        <span>·</span>
        <Link href="/refund" onClick={() => setOpen(false)} className="hover:text-foreground hover:underline">Refunds</Link>
      </div>

      <div className="border-t p-3">
        <div className="flex items-center justify-between px-2 pb-2">
          <span className="truncate text-xs text-muted">{username ?? "Guest"}</span>
          <ThemeToggle />
        </div>
        {username ? (
          <form action={logout}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted transition-colors hover:bg-muted hover:text-foreground"
            >
              <LogOut className="size-4" />
              Sign out
            </button>
          </form>
        ) : (
          <Link
            href="/login"
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted transition-colors hover:bg-muted hover:text-foreground"
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <>
      <button
        className="fixed top-3 left-3 z-50 rounded-lg border bg-card p-2 md:hidden"
        onClick={() => setOpen((v) => !v)}
        aria-label="Toggle navigation"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r bg-card md:flex">
        {content}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 border-r bg-card">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
