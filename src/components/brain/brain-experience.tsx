"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import {
  anatomyLayers,
  brainIntro,
  type AtlasId,
} from "@/content/brain/anatomy";
import { activitiesIntro } from "@/content/brain/activities";
import { destrieuxNames } from "@/content/brain/regions";
import { ReviewBadge } from "@/components/review-badge";
import { loadActivities, type ActivitiesDoc } from "@/lib/brain/activities";
import type { Surface } from "@/lib/brain/load";
import type { ViewId } from "@/lib/brain/views";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { ActivitySection } from "./activity-section";
import { AnatomySection } from "./anatomy-section";
import { ViewControls } from "./view-controls";

const BrainCanvas = dynamic(() => import("./brain-canvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <p className="text-muted-foreground animate-pulse font-mono text-sm motion-reduce:animate-none">
        Loading brain…
      </p>
    </div>
  ),
});

type Mode = "anatomy" | "activity";

const MODES: { id: Mode; label: string }[] = [
  { id: "activity", label: activitiesIntro.label },
  { id: "anatomy", label: "Anatomy" },
];

// The page opens on the Activities tab with this activity.
const FIRST_ACTIVITY = "music";

export function BrainExperience() {
  const [mode, setMode] = useState<Mode>("activity");
  const [layer, setLayer] = useState<AtlasId>("lobes");
  const [surface, setSurface] = useState<Surface>("pial");
  const [selected, setSelected] = useState<string | null>(null);
  const [activityId, setActivityId] = useState<string | null>(FIRST_ACTIVITY);
  const [doc, setDoc] = useState<ActivitiesDoc | null>(null);
  const [docError, setDocError] = useState(false);
  const [view, setView] = useState<{ id: ViewId; nonce: number }>({
    id: "default",
    nonce: 0,
  });
  const reducedMotion = useReducedMotion();
  const { resolvedTheme } = useTheme();

  // Key -> colour / name lookups per atlas, from the content files.
  const { colors, names } = useMemo(() => {
    const colors = {} as Record<AtlasId, Record<string, string>>;
    const names = {} as Record<AtlasId, Record<string, string>>;
    for (const l of anatomyLayers) {
      colors[l.id] = Object.fromEntries(l.regions.map((r) => [r.key, r.color]));
      names[l.id] = Object.fromEntries(l.regions.map((r) => [r.key, r.name]));
    }
    return { colors, names };
  }, []);

  // Activity metadata is only fetched once the Activities tab is opened.
  useEffect(() => {
    if (mode !== "activity" || doc) return;
    let cancelled = false;
    loadActivities()
      .then((d) => !cancelled && setDoc(d))
      .catch((err) => {
        console.error(err);
        if (!cancelled) setDocError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, doc]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const goTo = (id: ViewId) => setView((v) => ({ id, nonce: v.nonce + 1 }));
  const changeLayer = (id: AtlasId) => {
    setLayer(id);
    setSelected(null);
  };
  const changeMode = (next: Mode) => {
    setMode(next);
    if (next === "activity" && !activityId) setActivityId(FIRST_ACTIVITY);
  };

  const activity =
    mode === "activity"
      ? (doc?.activities.find((a) => a.id === activityId) ?? null)
      : null;

  const controls = (
    <ViewControls
      surface={surface}
      onSurface={setSurface}
      view={view.id}
      onView={goTo}
      onReset={() => {
        setSelected(null);
        setSurface("pial");
        goTo("default");
      }}
    />
  );

  return (
    <div className="relative">
      {/* Canvas: top of the screen on mobile, left of the panel on desktop. */}
      <div className="fixed inset-x-0 top-0 z-0 h-[60svh] lg:right-[27rem] lg:bottom-0 lg:h-auto">
        <BrainCanvas
          mode={mode}
          activity={activity}
          colormap={doc?.colormap.stops ?? null}
          regionNames={destrieuxNames.names}
          layer={layer}
          surface={surface}
          selected={selected}
          view={view}
          colors={colors}
          names={names}
          onSelect={setSelected}
          reducedMotion={reducedMotion}
          dark={resolvedTheme !== "light"}
        />
        <div className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 lg:block">
          {controls}
        </div>
      </div>

      {/* Panel: a bottom sheet that scrolls over the canvas on mobile, a
          floating side panel on desktop. */}
      <aside
        aria-label="Brain explorer"
        className="border-border/60 bg-background/85 relative z-10 mt-[54svh] min-h-[46svh] rounded-t-3xl border px-5 pt-3 pb-12 shadow-2xl backdrop-blur-xl lg:fixed lg:top-20 lg:right-4 lg:bottom-4 lg:mt-0 lg:min-h-0 lg:w-[25rem] lg:overflow-y-auto lg:rounded-3xl lg:px-6 lg:pt-6"
      >
        <div
          aria-hidden
          className="bg-border mx-auto mb-4 h-1.5 w-10 rounded-full lg:hidden"
        />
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

          <div className="lg:hidden">{controls}</div>

          <div
            role="tablist"
            aria-label="Mode"
            className="border-border/60 flex gap-4 border-b"
          >
            {MODES.map((m) => (
              <button
                key={m.id}
                role="tab"
                id={`tab-${m.id}`}
                aria-selected={mode === m.id}
                aria-controls={`panel-${m.id}`}
                onClick={() => changeMode(m.id)}
                className={cn(
                  "focus-visible:ring-ring -mb-px border-b-2 px-1 pb-2 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none",
                  mode === m.id
                    ? "border-primary text-foreground"
                    : "text-muted-foreground hover:text-foreground border-transparent",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div
            role="tabpanel"
            id={`panel-${mode}`}
            aria-labelledby={`tab-${mode}`}
          >
            {mode === "anatomy" ? (
              <AnatomySection
                layer={layer}
                onLayer={changeLayer}
                selected={selected}
                onSelect={setSelected}
              />
            ) : (
              <ActivitySection
                doc={doc}
                error={docError}
                selected={activityId}
                onSelect={setActivityId}
              />
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
