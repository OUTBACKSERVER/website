export const instant = false;

import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, ArrowRight } from "lucide-react";
import { DOCS } from "@/lib/docs";

export const metadata: Metadata = { title: "Knowledge Base" };

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Knowledge Base</h1>
      <p className="mt-2 text-sm text-muted">
        Guides for getting the most out of your OutbackServers hosting.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {DOCS.map((d) => (
          <Link
            key={d.slug}
            href={`/docs/${d.slug}`}
            className="group rounded-lg border p-5 transition-colors hover:border-accent"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold group-hover:text-accent">{d.title}</h2>
                <p className="mt-1 text-sm text-muted">{d.description}</p>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted group-hover:text-accent" />
            </div>
          </Link>
        ))}
      </div>
      <div className="mt-10 flex items-center gap-2 text-sm text-muted">
        <BookOpen className="h-4 w-4" />
        <span>Still stuck? Open a support ticket from your panel dashboard.</span>
      </div>
    </div>
  );
}
