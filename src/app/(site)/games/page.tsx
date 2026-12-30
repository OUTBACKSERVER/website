export const instant = false;

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { GameGrid } from "@/components/game-grid";

export const metadata = { title: "Choose Your Game" };

// Games we plan to support — shown as "coming soon" cards until they're
// added to the database with plans.
const COMING_SOON: { name: string; description: string }[] = [
  { name: "7 Days to Die", description: "A horde-survival sandbox where you scavenge by day and defend by night." },
  { name: "Factorio", description: "Design, build and optimize an automated factory complex." },
  { name: "V Rising", description: "Rise as a vampire lord — gather, build and conquer in a gothic world." },
  { name: "Conan Exiles", description: "Thrall-based survival in the Hyborian Age — build, craft and conquer." },
  { name: "DayZ", description: "A hardcore zombie-survival experience set in the fictional post-Soviet state of Chernarus." },
  { name: "Squad", description: "Large-scale military FPS with realistic logistics and combined arms warfare." },
  { name: "Enshrouded", description: "Survival RPG with flame-powered crafting in a dark fantasy world." },
  { name: "Core Keeper", description: "Mine, craft and automate in a vast underground cavern world." },
  { name: "RimWorld", description: "Manage a colony of colonists on a hostile alien rimworld." },
  { name: "Garry's Mod", description: "The sandbox physics game — build, roleplay and create with endless addons." },
  { name: "Counter-Strike 2", description: "Tactical 5v5 bomb-defusal and hostage-rescue shooter." },
  { name: "Team Fortress 2", description: "Classic class-based hero shooter with dozens of game modes." },
  { name: "Killing Floor 2", description: "Co-op wave-based FPS against horrific clones and specimens." },
  { name: "Insurgency: Sandstorm", description: "Modern tactical FPS with realistic weapon handling and co-op PvE." },
  { name: "Hell Let Loose", description: "WWII combined-arms warfare with 100-player battles and realistic logistics." },
  { name: "Arma 3", description: "Military simulation sandbox — huge open maps, vehicles and mil-sim tactics." },
  { name: "Unturned", description: "Free zombie survival sandbox with crafting, building and vehicle driving." },
  { name: "Eco", description: "Eco-simulation survival — build a civilization, farm, and grow a living world." },
  { name: "Astroneer", description: "Explore, mine and automate across alien planets with a charming low-poly world." },
  { name: "Space Engineers", description: "Build functional spacecraft and space stations with realistic physics." },
  { name: "Empyrion: Galactic Survival", description: "Space survival MMO — pilot starships, mine asteroids and build bases." },
  { name: "Starbound", description: "2D sandbox adventure across thousands of procedurally generated planets." },
  { name: "Oxygen Not Included", description: "Manage a space-colony duplicant base in a sealed asteroid." },
  { name: "Don't Starve Together", description: "Co-op survival in a gothic wilderness — eat, craft and don't starve." },
  { name: "They Are Billions", description: "Real-time strategy survival — defend your colony from zombie hordes." },
  { name: "Sven Co-op", description: "Co-op Half-Life campaign — play the classic FPS with friends." },
];

export default async function GamesPage() {
  const [games, ctx] = await Promise.all([
    prisma.game.findMany({
      where: { active: true },
      include: { plans: { where: { active: true }, include: { product: true } } },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    }),
    getSession(),
  ]);

  const comingSoon = COMING_SOON.map((g, i) => ({
    id: `coming-soon-${i}`,
    slug: "",
    name: g.name,
    description: g.description,
    coverImage: "",
    featured: false,
    startingPriceCents: null,
    planCount: 0,
    provisionable: false,
    comingSoon: true,
  }));

  const data = [...games.map((g) => {
    const prices = g.plans.map((gp) => gp.priceCents ?? gp.product.priceCents).filter((n) => n > 0);
    return {
      id: g.id,
      slug: g.slug,
      name: g.name,
      description: g.description,
      coverImage: g.coverImage,
      featured: g.featured,
      startingPriceCents: prices.length ? Math.min(...prices) : null,
      planCount: g.plans.length,
      provisionable: Boolean(g.templateId),
    };
  }), ...comingSoon];

  return (
    <div>
      <main className="mx-auto max-w-6xl px-4 py-2">
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tight">Choose Your Game</h1>
          <p className="mt-3 text-muted">Find your game, configure your server and start playing.</p>
        </div>
        <GameGrid games={data} signedIn={Boolean(ctx)} />
        {!ctx && (
          <p className="mt-8 text-center text-sm text-muted">
            <Link href="/login" className="text-accent hover:underline">Sign in</Link> or{" "}
            <Link href="/register" className="text-accent hover:underline">create an account</Link> to order a server.
          </p>
        )}
      </main>
    </div>
  );
}
