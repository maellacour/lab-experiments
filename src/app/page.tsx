import type { Metadata } from "next";
import { home } from "@/content/home";
import { experiments } from "@/content/experiments";
import { PageShell } from "@/components/layout/page-shell";
import { ExperimentCard } from "@/components/experiment-card";
import { ReviewBadge } from "@/components/review-badge";

export const metadata: Metadata = {
  description: home.description,
  alternates: { canonical: "/" },
};

export default function LabIndex() {
  return (
    <PageShell>
      <section className="max-w-3xl py-8 sm:py-14">
        <p className="text-primary font-mono text-sm tracking-widest uppercase">
          {home.eyebrow}
        </p>
        <h1 className="font-display text-foreground mt-4 text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
          <span className="block">{home.title[0]}</span>
          <span className="text-muted-foreground block">
            {home.title[1]}
            <ReviewBadge reviewed={home.reviewed} />
          </span>
        </h1>
        <p className="text-muted-foreground mt-6 max-w-xl text-xl leading-relaxed text-pretty">
          {home.description}
        </p>
      </section>

      <section aria-labelledby="experiments-heading" className="py-8">
        <h2
          id="experiments-heading"
          className="font-display text-2xl font-bold tracking-tight sm:text-3xl"
        >
          {home.experimentsHeading}
        </h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {experiments.map((experiment) => (
            <ExperimentCard key={experiment.slug} experiment={experiment} />
          ))}
        </div>
      </section>
    </PageShell>
  );
}
