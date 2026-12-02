import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Experiment } from "@/content/experiments";
import { ReviewBadge } from "@/components/review-badge";

// Image-forward card with a gradient scrim, like the portfolio's project cards.
// The preview picture sits on a soft accent glow.
export function ExperimentCard({ experiment }: { experiment: Experiment }) {
  return (
    <Link
      href={`/${experiment.slug}`}
      className="group border-border/60 bg-card/40 hover:border-primary/40 focus-visible:ring-ring relative flex flex-col overflow-hidden rounded-2xl border transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      <div
        className="relative aspect-[16/10] overflow-hidden"
        style={{
          background:
            "radial-gradient(60% 70% at 35% 45%, oklch(0.75 0.17 60 / 0.55), transparent 60%), radial-gradient(55% 65% at 65% 55%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.6), transparent 65%), oklch(0.12 0.02 280)",
        }}
      >
        <Image
          src={experiment.image.src}
          alt={experiment.image.alt}
          fill
          sizes="(min-width: 640px) 36rem, 100vw"
          className="object-contain p-6 transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
        <div className="from-card/90 absolute inset-0 bg-gradient-to-t via-transparent to-transparent" />
        <span className="bg-background/70 absolute top-3 left-3 rounded-full px-2.5 py-1 font-mono text-[0.7rem] tracking-wide uppercase backdrop-blur">
          {experiment.status}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5 sm:p-6">
        <h3 className="font-display flex items-start justify-between gap-3 text-xl font-bold tracking-tight sm:text-2xl">
          <span>
            {experiment.title}
            <ReviewBadge reviewed={experiment.reviewed} />
          </span>
          <ArrowUpRight className="text-muted-foreground group-hover:text-primary mt-1 size-5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </h3>
        <p className="text-muted-foreground text-pretty">
          {experiment.description}
        </p>
        <ul className="mt-auto flex flex-wrap gap-2 pt-2" aria-label="Topics">
          {experiment.tags.map((tag) => (
            <li
              key={tag}
              className="border-border/60 text-muted-foreground rounded-full border px-2.5 py-0.5 font-mono text-xs"
            >
              {tag}
            </li>
          ))}
        </ul>
      </div>
    </Link>
  );
}
