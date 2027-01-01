"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Gamepad2, ArrowRight } from "lucide-react";
import { inputClass, btnPrimary } from "@/components/ui";

export type GameCard = {
  id: string;
  slug: string;
  name: string;
  description: string;
  coverImage: string;
  featured: boolean;
  startingPriceCents: number | null;
  planCount: number;
  provisionable: boolean;
  comingSoon?: boolean;
};

function money(cents: number | null) {
  return cents == null ? "—" : `A$${(cents / 100).toFixed(2)}/mo`;
}

export function GameGrid({ games, signedIn }: { games: GameCard[]; signedIn: boolean }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return games;
    return games.filter((g) => g.name.toLowerCase().includes(needle) || g.description.toLowerCase().includes(needle));
  }, [games, q]);

  const featured = filtered.filter((g) => g.featured);
  const rest = filtered.filter((g) => !g.featured);

  const card = (g: GameCard) => (
    <div key={g.id} className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition hover:border-accent/50">
      <div className="flex h-36 items-center justify-center bg-gradient-to-br from-accent/20 via-border/40 to-transparent text-5xl">
        {g.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={g.coverImage} alt={g.name} className="h-full w-full object-cover" />
        ) : (
          <Gamepad2 className="h-12 w-12 text-accent/60" />
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold">{g.name}</h3>
          {g.comingSoon && <span className="rounded-full bg-border/60 px-2 py-0.5 text-[10px] text-muted">Coming soon</span>}
          {!g.comingSoon && g.planCount === 0 && <span className="rounded-full bg-border/60 px-2 py-0.5 text-[10px] text-muted">Coming soon</span>}
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{g.description}</p>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm font-medium text-muted">{g.comingSoon ? "Planned" : `From ${money(g.startingPriceCents)}`}</span>
          {g.comingSoon ? (
            <span className={`${btnPrimary} cursor-not-allowed px-3 py-1.5 text-xs opacity-50`}>
              Coming soon
            </span>
          ) : signedIn ? (
            <Link href={`/order/${g.slug}`} className={`${btnPrimary} px-3 py-1.5 text-xs`}>
              {g.planCount > 0 ? "Configure" : "View"} <ArrowRight className="h-3 w-3" />
            </Link>
          ) : (
            <Link href={`/login?next=/order/${g.slug}`} className={`${btnPrimary} px-3 py-1.5 text-xs`}>
              Sign in to order
            </Link>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="mt-10">
      <div className="relative mx-auto max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search games…"
          className={`${inputClass} pl-9`}
        />
      </div>

      {featured.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-lg font-semibold">Featured</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{featured.map(card)}</div>
        </section>
      )}

      <section className="mt-10">
        {featured.length > 0 && <h2 className="mb-4 text-lg font-semibold">All games</h2>}
        {filtered.length === 0 ? (
          <p className="rounded-xl border border-border bg-card p-8 text-center text-muted">No games match “{q}”.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{rest.map(card)}</div>
        )}
      </section>
    </div>
  );
}
