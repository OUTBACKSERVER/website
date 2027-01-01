import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DOCS, getDoc } from "@/lib/docs";

export const instant = false;

export function generateStaticParams() {
  return DOCS.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = getDoc(slug);
  return { title: doc?.title ?? "Docs" };
}

export default async function DocPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = getDoc(slug);
  if (!doc) notFound();

  const others = DOCS.filter((d) => d.slug !== slug).slice(0, 3);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/docs" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Knowledge Base
      </Link>
      <h1 className="mt-4 text-3xl font-bold">{doc.title}</h1>
      <p className="mt-2 text-sm text-muted">{doc.description}</p>
      <div className="mt-8 space-y-6">
        {doc.sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-lg font-semibold">{s.h}</h2>
            {s.body.map((p, i) => (
              <p key={i} className="mt-2 text-sm leading-relaxed text-muted">{p}</p>
            ))}
          </section>
        ))}
      </div>
      <div className="mt-10 border-t pt-6">
        <h3 className="text-sm font-semibold">More guides</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {others.map((d) => (
            <Link
              key={d.slug}
              href={`/docs/${d.slug}`}
              className="rounded-full border px-3 py-1.5 text-sm text-muted transition-colors hover:border-accent hover:text-foreground"
            >
              {d.title}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
