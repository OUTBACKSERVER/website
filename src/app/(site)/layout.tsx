import { SiteSidebar } from "@/components/site-sidebar";
import { getSession } from "@/lib/auth";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getSession();
  const isAdmin = ctx?.user.role === "ADMIN";

  return (
    <div className="min-h-screen">
      <SiteSidebar username={ctx?.user.username ?? null} isAdmin={isAdmin} />
      <main className="md:pl-60">
        <div className="mx-auto max-w-6xl px-4 py-6 pt-16 md:pt-6">{children}</div>
      </main>
    </div>
  );
}
