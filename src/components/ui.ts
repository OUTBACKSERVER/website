import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const inputClass =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export const btnPrimary = cn(buttonVariants());
export const btnGhost = cn(buttonVariants({ variant: "outline" }));
export const cardClass = "rounded-xl border bg-card text-card-foreground";
