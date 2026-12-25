import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { LEGAL } from "@/lib/legal";
import { Footer } from "@/components/Footer";

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="legal-paper rounded-md border border-[#E5DEC9] bg-[#FAF8F5] p-6 sm:p-8 text-[#18181B]">
      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#18181B]">{title}</h2>
      <div className="my-4 h-px bg-[#E5DEC9]" />
      <div className="space-y-3 text-sm leading-relaxed text-[#52525B] [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-[#18181B]">
        {children}
      </div>
    </section>
  );
}

export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#0D0E11] text-[#F4F4F5]">
      <main className="mx-auto max-w-4xl px-5 pt-10 pb-20">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-sans font-medium text-[#C9A227] hover:text-[#DFB842] transition-colors mb-6"
        >
          ← Back to Scanner
        </Link>

        <h1 className="font-display text-3xl font-bold text-[#F4F4F5] sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A1A1AA]">{intro}</p>
        <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#71717A]">
          Last updated {LEGAL.lastUpdated} · Maintained by {LEGAL.operator}
        </p>

        <div className="mt-8 space-y-5">{children}</div>
      </main>

      <Footer />
    </div>
  );
}
