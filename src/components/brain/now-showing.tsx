import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { activitiesIntro, type ActivityCopy } from "@/content/brain/activities";
import { brainIntro } from "@/content/brain/anatomy";
import type { ActivitiesDoc } from "@/lib/brain/activities";
import { cn } from "@/lib/utils";
import { activityIcons } from "./activity-icons";
import { ColorScale } from "./color-scale";

// Card on top of the brain that says what is on screen right now, so it
// stays readable when the side panel is scrolled away or hidden.

export type NowShowingContent =
  | {
      kind: "activity";
      copy: ActivityCopy;
      /** Exact text sent to NeuroQuery, once the data has loaded. */
      query?: string;
      doc: ActivitiesDoc | null;
    }
  | {
      kind: "anatomy";
      layer: string;
      region?: { name: string; color: string };
    };

export type Transport = {
  playing: boolean;
  onToggle: () => void;
  onStep: (delta: 1 | -1) => void;
  /** Time per activity while playing, for the progress bar. */
  durationMs: number;
};

const iconButton =
  "text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring grid size-8 shrink-0 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none";

export function NowShowing({
  content,
  transport,
  compact,
}: {
  content: NowShowingContent;
  transport?: Transport;
  /** Small screens with the panel open: one slim row, details in the panel. */
  compact: boolean;
}) {
  const intro = activitiesIntro;
  const Icon =
    content.kind === "activity" ? activityIcons[content.copy.icon] : null;

  const buttons = transport && (
    <>
      <button
        onClick={() => transport.onStep(-1)}
        aria-label={intro.previous}
        title={intro.previous}
        className={iconButton}
      >
        <SkipBack aria-hidden className="size-4" />
      </button>
      <button
        onClick={transport.onToggle}
        aria-label={transport.playing ? intro.pause : intro.play}
        title={transport.playing ? intro.pause : intro.play}
        className={cn(iconButton, "bg-muted text-foreground")}
      >
        {transport.playing ? (
          <Pause aria-hidden className="size-4" />
        ) : (
          <Play aria-hidden className="size-4" />
        )}
      </button>
      <button
        onClick={() => transport.onStep(1)}
        aria-label={intro.next}
        title={intro.next}
        className={iconButton}
      >
        <SkipForward aria-hidden className="size-4" />
      </button>
    </>
  );

  const progress = transport && (
    <div
      aria-hidden
      className="bg-muted h-1 flex-1 overflow-hidden rounded-full"
    >
      {transport.playing && content.kind === "activity" && (
        // Restarts with each activity (key) and fills over one step.
        <div
          key={content.copy.key}
          className="bg-primary h-full origin-left rounded-full motion-safe:animate-[autoplay-progress_linear_forwards]"
          style={{ animationDuration: `${transport.durationMs}ms` }}
        />
      )}
    </div>
  );

  return (
    <section
      aria-label={intro.nowShowing}
      className="border-border/60 bg-background/75 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border p-3 shadow-lg backdrop-blur-md lg:w-72"
    >
      <p
        className={cn(
          "text-muted-foreground mb-1 font-mono text-[0.65rem] tracking-widest uppercase",
          compact && "hidden lg:block",
        )}
      >
        {intro.nowShowing}
      </p>
      <div className="flex items-center gap-1">
        <p className="font-display flex min-w-0 flex-1 items-center gap-2 text-lg leading-tight font-bold tracking-tight">
          {Icon && (
            <Icon aria-hidden className="text-primary size-5 shrink-0" />
          )}
          <span className="truncate">
            {content.kind === "activity" ? content.copy.name : content.layer}
          </span>
        </p>
        {/* Slim row: the buttons sit next to the name. */}
        {buttons && (
          <div
            className={cn(
              "items-center gap-1",
              compact ? "flex lg:hidden" : "hidden",
            )}
          >
            {buttons}
          </div>
        )}
      </div>

      {content.kind === "activity" ? (
        <div
          className={cn(
            "mt-2 flex-col gap-2",
            compact ? "hidden lg:flex" : "flex",
          )}
        >
          {content.query && (
            <p className="text-muted-foreground font-mono text-xs">
              NeuroQuery: “{content.query}”
            </p>
          )}
          {content.doc && <ColorScale doc={content.doc} />}
        </div>
      ) : (
        <p className="mt-1.5 flex items-center gap-2 text-sm">
          {content.region ? (
            <>
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: content.region.color }}
              />
              {content.region.name}
            </>
          ) : (
            <span className="text-muted-foreground">
              {brainIntro.anatomyHint}
            </span>
          )}
        </p>
      )}

      {transport && (
        <>
          <div
            className={cn(
              "mt-2 items-center gap-1",
              compact ? "hidden lg:flex" : "flex",
            )}
          >
            {buttons}
            <span className="w-1" />
            {progress}
          </div>
          <div className={cn("mt-2", compact ? "flex lg:hidden" : "hidden")}>
            {progress}
          </div>
        </>
      )}
    </section>
  );
}
