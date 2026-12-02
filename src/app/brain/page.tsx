import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";

// Placeholder until the viewer lands (Phase 3).
export const metadata: Metadata = {
  title: "Your brain, every day",
  alternates: { canonical: "/brain" },
  robots: { index: false },
};

export default function BrainPage() {
  return (
    <PageShell>
      <section className="py-32 text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          Your brain, every day
        </h1>
        <p className="text-muted-foreground mt-3">Coming soon.</p>
      </section>
    </PageShell>
  );
}
