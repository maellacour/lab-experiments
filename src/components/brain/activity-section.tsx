import { Info } from "lucide-react";
import { activities, activitiesIntro } from "@/content/brain/activities";
import { networks } from "@/content/brain/anatomy";
import { explainer } from "@/content/brain/explainer";
import { destrieuxNames, lobeNames } from "@/content/brain/regions";
import type { ActivitiesDoc } from "@/lib/brain/activities";
import { authorsShort, references } from "@/lib/brain/references";
import { cn } from "@/lib/utils";
import { activityIcons } from "./activity-icons";
import { ColorScale } from "./color-scale";
import { Sources } from "./sources";

const neuroquery = references["dockes2020neuroquery"];

const percent = (share: number) => `${Math.round(share * 100)}%`;

const label =
  "text-muted-foreground font-mono text-xs tracking-wider uppercase";

export function ActivitySection({
  doc,
  error,
  selected,
  onSelect,
  onExplain,
  playing,
}: {
  doc: ActivitiesDoc | null;
  error: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
  onExplain: () => void;
  playing: boolean;
}) {
  const copy = activities.find((a) => a.key === selected);
  const data = doc?.activities.find((a) => a.id === selected);
  const intro = activitiesIntro;

  return (
    <div className="flex flex-col gap-5">
      {/* Always in view: what these maps are, and where to read more. */}
      <p className="text-muted-foreground flex gap-2 text-xs text-pretty">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>
          {intro.reminder.text}{" "}
          <button
            onClick={onExplain}
            className="text-foreground focus-visible:ring-ring rounded font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
          >
            {explainer.linkText}
          </button>
        </span>
      </p>

      {/* Compact picker: one icon per activity. The name of the current one
          is the heading right below. */}
      <div
        role="group"
        aria-label={intro.label}
        className="grid grid-cols-7 gap-1.5"
      >
        {activities.map((a) => {
          const Icon = activityIcons[a.icon];
          const active = a.key === selected;
          return (
            <button
              key={a.key}
              aria-pressed={active}
              aria-label={a.name}
              title={a.name}
              onClick={() => onSelect(a.key)}
              className={cn(
                "focus-visible:ring-ring grid h-10 place-items-center rounded-xl border transition-colors focus-visible:ring-2 focus-visible:outline-none",
                active
                  ? "border-primary/50 bg-primary/10 text-foreground"
                  : "border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <Icon aria-hidden className="size-4.5" />
            </button>
          );
        })}
      </div>

      {error && <p className="text-sm">Could not load the activity data.</p>}

      {copy ? (
        // Silent while autoplay runs, so screen readers are not
        // interrupted every few seconds.
        <section
          aria-live={playing ? "off" : "polite"}
          className="flex flex-col gap-5"
        >
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight">
              {copy.name}
            </h2>
            <p className="mt-2 text-pretty">{copy.text}</p>
            {copy.aside && (
              <p className="border-border/60 bg-muted/40 mt-3 rounded-xl border px-3 py-2 text-sm text-pretty">
                {copy.aside.text}
              </p>
            )}
            <div className="mt-3">
              <Sources claims={[copy, copy.aside, intro.reminder]} />
            </div>
          </div>

          {doc && data && (
            <>
              {data.topRegions.length > 0 && (
                <div>
                  <h3 className={label}>{intro.regionsLabel}</h3>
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
                <h3 className={label}>{intro.networksLabel}</h3>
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

              {/* Provenance: what was asked, what the model used, the scale. */}
              <div className="border-border/60 bg-card/60 flex flex-col gap-3 rounded-2xl border p-3">
                <h3 className={label}>{intro.dataLabel}</h3>
                <div>
                  <p className="text-muted-foreground text-xs">
                    {intro.queryLabel}
                  </p>
                  <p className="mt-0.5 font-mono text-sm">“{data.query}”</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">
                    {intro.modelLabel}
                  </p>
                  <p className="mt-0.5 font-mono text-sm">
                    {doc.model.name} {doc.model.version} ·{" "}
                    {doc.model.corpusStudies.toLocaleString("en")}{" "}
                    {intro.studies}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">
                    {intro.termsLabel}
                  </p>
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
                <ColorScale doc={doc} />
                <p className="text-muted-foreground text-xs text-pretty">
                  <a
                    href={neuroquery.url}
                    className="hover:text-foreground underline underline-offset-4"
                  >
                    {intro.source} ({authorsShort(neuroquery)},{" "}
                    {neuroquery.container} {neuroquery.year})
                  </a>{" "}
                  {intro.scaleNote}
                </p>
              </div>
            </>
          )}
        </section>
      ) : (
        <p className="text-muted-foreground text-sm">{intro.prompt}</p>
      )}
    </div>
  );
}
