import { X } from "lucide-react";
import {
  anatomyLayers,
  brainIntro,
  type AtlasId,
} from "@/content/brain/anatomy";
import { ReviewBadge } from "@/components/review-badge";
import { cn } from "@/lib/utils";

export function AnatomyPanel({
  layer,
  onLayer,
  selected,
  onSelect,
  controls,
}: {
  layer: AtlasId;
  onLayer: (id: AtlasId) => void;
  selected: string | null;
  onSelect: (key: string | null) => void;
  controls: React.ReactNode;
}) {
  const current = anatomyLayers.find((l) => l.id === layer)!;
  const region = current.regions.find((r) => r.key === selected);

  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className="text-primary font-mono text-xs tracking-widest uppercase">
          {brainIntro.eyebrow}
        </p>
        <h1 className="font-display mt-2 text-3xl leading-tight font-bold tracking-tight">
          {brainIntro.title}
        </h1>
        <p className="text-muted-foreground mt-2 text-pretty">
          {brainIntro.description}
          <ReviewBadge reviewed={brainIntro.reviewed} />
        </p>
      </header>

      {controls}

      <div
        role="radiogroup"
        aria-label="Map"
        className="bg-muted/60 grid grid-cols-2 rounded-full p-1"
      >
        {anatomyLayers.map((l) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={layer === l.id}
            onClick={() => onLayer(l.id)}
            className={cn(
              "focus-visible:ring-ring rounded-full px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none",
              layer === l.id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {l.label}
          </button>
        ))}
      </div>

      {region ? (
        <section
          aria-live="polite"
          className="border-border/60 bg-card/60 relative rounded-2xl border p-4"
          style={{ boxShadow: `inset 4px 0 0 ${region.color}` }}
        >
          <button
            onClick={() => onSelect(null)}
            aria-label="Close"
            className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring absolute top-2 right-2 grid size-8 place-items-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
          >
            <X className="size-4" />
          </button>
          <h2 className="font-display pr-8 text-xl font-bold tracking-tight">
            {region.name}
            <ReviewBadge reviewed={region.reviewed} />
          </h2>
          <p className="mt-2 text-pretty">{region.summary}</p>
          <h3 className="text-muted-foreground mt-3 font-mono text-xs tracking-wider uppercase">
            For example
          </h3>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {region.examples.map((ex) => (
              <li key={ex}>{ex}</li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="text-muted-foreground text-sm text-pretty">
          {current.intro}
          <ReviewBadge reviewed={current.reviewed} />
        </p>
      )}

      <ul className="flex flex-col gap-1" aria-label={current.label}>
        {current.regions.map((r) => (
          <li key={r.key}>
            <button
              aria-pressed={selected === r.key}
              onClick={() => onSelect(selected === r.key ? null : r.key)}
              className={cn(
                "focus-visible:ring-ring flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
                selected === r.key
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-full ring-1 ring-black/10"
                style={{ backgroundColor: r.color }}
              />
              {r.name}
            </button>
          </li>
        ))}
      </ul>

      <p className="text-muted-foreground border-border/60 border-t pt-4 text-xs text-pretty">
        {current.source} Brain surface: FreeSurfer fsaverage5.{" "}
        <a
          href="https://github.com/maellacour/lab-experiments/blob/main/CREDITS.md"
          className="hover:text-foreground underline underline-offset-4"
        >
          Credits
        </a>
      </p>
    </div>
  );
}
