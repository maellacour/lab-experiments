import {
  BookOpen,
  Calculator,
  Compass,
  Ear,
  EighthNotes,
  Hand,
  Images,
  Info,
  Languages,
  Mic,
  OctagonX,
  Pause,
  Play,
  ScanFace,
  Target,
  Utensils,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  activities,
  activitiesIntro,
  type ActivityIcon,
} from "@/content/brain/activities";
import { networks } from "@/content/brain/anatomy";
import { explainer } from "@/content/brain/explainer";
import { destrieuxNames, lobeNames } from "@/content/brain/regions";
import { ReviewBadge } from "@/components/review-badge";
import type { ActivitiesDoc } from "@/lib/brain/activities";
import { cn } from "@/lib/utils";

const icons: Record<ActivityIcon, LucideIcon> = {
  book: BookOpen,
  music: EighthNotes,
  face: ScanFace,
  mic: Mic,
  ear: Ear,
  hand: Hand,
  target: Target,
  zap: Zap,
  images: Images,
  compass: Compass,
  calculator: Calculator,
  stop: OctagonX,
  utensils: Utensils,
  languages: Languages,
};

const percent = (share: number) => `${Math.round(share * 100)}%`;

export function ActivitySection({
  doc,
  error,
  selected,
  onSelect,
  onExplain,
  playing,
  onTogglePlay,
  autoplayMs,
}: {
  doc: ActivitiesDoc | null;
  error: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
  onExplain: () => void;
  playing: boolean;
  /** Absent when autoplay is not available (no 3D brain). */
  onTogglePlay?: () => void;
  autoplayMs: number;
}) {
  const copy = activities.find((a) => a.id === selected);
  const data = doc?.activities.find((a) => a.id === selected);
  const intro = activitiesIntro;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-muted-foreground flex gap-2 text-sm text-pretty">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          {intro.reminder}{" "}
          <button
            onClick={onExplain}
            className="text-foreground focus-visible:ring-ring rounded font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
          >
            {explainer.linkText}
          </button>
          <ReviewBadge reviewed={intro.reviewed} />
        </span>
      </p>

      {onTogglePlay && (
        <div className="flex items-center gap-3">
          <button
            onClick={onTogglePlay}
            className="border-border/60 hover:bg-muted focus-visible:ring-ring flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            {playing ? (
              <Pause aria-hidden className="size-4" />
            ) : (
              <Play aria-hidden className="size-4" />
            )}
            {playing ? intro.pause : intro.play}
          </button>
          <div
            aria-hidden
            className="bg-muted h-1 flex-1 overflow-hidden rounded-full"
          >
            {playing && (
              // Restarts with each activity (key) and fills over one step.
              <div
                key={selected}
                className="bg-primary h-full origin-left rounded-full motion-safe:animate-[autoplay-progress_linear_forwards]"
                style={{ animationDuration: `${autoplayMs}ms` }}
              />
            )}
          </div>
        </div>
      )}

      <div
        role="group"
        aria-label="Activity"
        className="grid grid-cols-2 gap-1.5"
      >
        {activities.map((a) => {
          const Icon = icons[a.icon];
          const active = a.id === selected;
          return (
            <button
              key={a.id}
              aria-pressed={active}
              onClick={() => onSelect(a.id)}
              className={cn(
                "focus-visible:ring-ring flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
                active
                  ? "border-primary/50 bg-primary/10 text-foreground"
                  : "border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              <span className="leading-tight">{a.name}</span>
            </button>
          );
        })}
      </div>

      {error && <p className="text-sm">Could not load the activity data.</p>}

      {copy && (
        // Silent while autoplay runs, so screen readers are not
        // interrupted every few seconds.
        <section
          aria-live={playing ? "off" : "polite"}
          className="flex flex-col gap-4"
        >
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight">
              {copy.name}
              <ReviewBadge reviewed={copy.reviewed} />
            </h2>
            <p className="mt-2 text-pretty">{copy.summary}</p>
            {copy.note && (
              <p className="border-border/60 bg-muted/40 mt-3 rounded-xl border px-3 py-2 text-sm text-pretty">
                {copy.note}
              </p>
            )}
          </div>

          {doc && data && (
            <>
              <div>
                <div
                  aria-hidden
                  className="h-2.5 rounded-full"
                  style={{
                    background: `linear-gradient(to right, ${doc.colormap.stops.join(", ")})`,
                  }}
                />
                <div className="text-muted-foreground mt-1 flex justify-between font-mono text-xs">
                  <span>
                    {intro.legendLow} · z {doc.normalisation.zMin}
                  </span>
                  <span>
                    z ≥ {doc.normalisation.zMax} · {intro.legendHigh}
                  </span>
                </div>
              </div>

              <div className="border-border/60 bg-card/60 rounded-2xl border p-3">
                <h3 className="text-muted-foreground font-mono text-xs tracking-wider uppercase">
                  {intro.queryLabel}
                </h3>
                <p className="mt-1 font-mono text-sm">“{data.query}”</p>
                <h3 className="text-muted-foreground mt-3 font-mono text-xs tracking-wider uppercase">
                  {intro.termsLabel}
                </h3>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {data.relatedTerms.slice(0, 6).map((t) => (
                    <li
                      key={t}
                      className="border-border/60 rounded-full border px-2 py-0.5 font-mono text-xs"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              </div>

              {data.topRegions.length > 0 && (
                <div>
                  <h3 className="text-muted-foreground font-mono text-xs tracking-wider uppercase">
                    {intro.regionsLabel}
                  </h3>
                  <ol className="mt-2 flex flex-col gap-2">
                    {data.topRegions.map((r) => (
                      <li key={`${r.hemi}-${r.key}`} className="text-sm">
                        <div className="flex items-baseline justify-between gap-3">
                          <span>
                            {destrieuxNames.names[r.key] ?? r.key}
                            <span className="text-muted-foreground">
                              {" "}
                              · {r.hemi}
                              {r.lobe ? ` ${lobeNames[r.lobe]}` : ""}
                            </span>
                          </span>
                          <span className="text-muted-foreground font-mono text-xs">
                            {percent(r.share)}
                          </span>
                        </div>
                        <div
                          aria-hidden
                          className="bg-muted mt-1 h-1 overflow-hidden rounded-full"
                        >
                          <div
                            className="bg-primary h-full rounded-full"
                            style={{ width: percent(r.share) }}
                          />
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              <div>
                <h3 className="text-muted-foreground font-mono text-xs tracking-wider uppercase">
                  {intro.networksLabel}
                </h3>
                <ul className="mt-2 flex flex-col gap-1">
                  {data.networks
                    .filter((n) => n.share >= 0.1)
                    .slice(0, 3)
                    .map((n) => {
                      const network = networks.regions.find(
                        (r) => r.key === n.key,
                      );
                      return (
                        <li
                          key={n.key}
                          className="flex items-center gap-2 text-sm"
                        >
                          <span
                            aria-hidden
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: network?.color }}
                          />
                          <span className="flex-1">
                            {network?.name ?? n.key}
                          </span>
                          <span className="text-muted-foreground font-mono text-xs">
                            {percent(n.share)}
                          </span>
                        </li>
                      );
                    })}
                </ul>
              </div>

              <p className="text-muted-foreground border-border/60 border-t pt-4 text-xs text-pretty">
                <a
                  href={doc.model.paper}
                  className="hover:text-foreground underline underline-offset-4"
                >
                  {intro.source}
                </a>{" "}
                Shown: z ≥ {doc.normalisation.zMin}, same scale for every
                activity.
              </p>
            </>
          )}
        </section>
      )}

      {!copy && <p className="text-muted-foreground text-sm">{intro.prompt}</p>}
    </div>
  );
}
