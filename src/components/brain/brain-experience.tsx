"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useTheme } from "next-themes";
import {
  ChevronDown,
  ChevronUp,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import {
  anatomyLayers,
  brainIntro,
  type AtlasId,
} from "@/content/brain/anatomy";
import { activities, activitiesIntro } from "@/content/brain/activities";
import { explainer } from "@/content/brain/explainer";
import { destrieuxNames } from "@/content/brain/regions";
import { ReviewBadge } from "@/components/review-badge";
import { loadActivities, type ActivitiesDoc } from "@/lib/brain/activities";
import type { Surface } from "@/lib/brain/load";
import { VIEWS, type ViewId } from "@/lib/brain/views";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { useWebGL2 } from "@/lib/use-webgl2";
import brainImage from "../../../public/images/brain-music.png";
import { cn } from "@/lib/utils";
import { ActivitySection } from "./activity-section";
import { AnatomySection } from "./anatomy-section";
import { ExplainerSection } from "./explainer-section";
import { NowShowing, type NowShowingContent } from "./now-showing";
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

type Mode = "activity" | "anatomy" | "explain";

const MODES: { id: Mode; label: string }[] = [
  { id: "activity", label: activitiesIntro.label },
  { id: "anatomy", label: "Anatomy" },
  { id: "explain", label: explainer.label },
];

// The page opens on the Activities tab with this activity.
const FIRST_ACTIVITY = "music";
// Autoplay: time each activity stays on screen before the next one.
const AUTOPLAY_MS = 5000;

const roundButton =
  "text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring grid size-8 shrink-0 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none";

export function BrainExperience() {
  const [mode, setMode] = useState<Mode>("activity");
  const [layer, setLayer] = useState<AtlasId>("lobes");
  const [surface, setSurface] = useState<Surface>("pial");
  const [selected, setSelected] = useState<string | null>(null);
  const [activityId, setActivityId] = useState<string>(FIRST_ACTIVITY);
  const [doc, setDoc] = useState<ActivitiesDoc | null>(null);
  const [docError, setDocError] = useState(false);
  const [view, setView] = useState<{ id: ViewId; nonce: number }>({
    id: "default",
    nonce: 0,
  });
  const [playing, setPlaying] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const panelToggled = useRef(false);
  const reducedMotion = useReducedMotion();
  const webgl = useWebGL2();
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

  // Activity metadata is only fetched once it is needed.
  useEffect(() => {
    if (mode === "anatomy" || doc) return;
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

  const goTo = (id: ViewId) => setView((v) => ({ id, nonce: v.nonce + 1 }));
  const stepActivity = (delta: number) =>
    setActivityId((id) => {
      const index = activities.findIndex((a) => a.id === id);
      const count = activities.length;
      return activities[(index + delta + count) % count].id;
    });

  // Autoplay starts on its own once the brain can render, unless the
  // visitor prefers reduced motion. It stops when they take over: picking an
  // activity, changing tab, or moving the brain.
  useEffect(() => {
    if (webgl && !reducedMotion) setPlaying(true);
  }, [webgl, reducedMotion]);

  useEffect(() => {
    if (!playing || mode !== "activity") return;
    const timer = window.setTimeout(() => stepActivity(1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [playing, mode, activityId]);

  // The explainer keeps the current activity map on screen.
  const activity =
    mode !== "anatomy"
      ? (doc?.activities.find((a) => a.id === activityId) ?? null)
      : null;

  // Each activity comes with the camera preset that sees most of its map
  // (computed by the pipeline); turn the brain to it.
  const shownId = activity?.id;
  const bestView = activity?.view;
  useEffect(() => {
    if (shownId && bestView && bestView in VIEWS) goTo(bestView as ViewId);
  }, [shownId, bestView]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Keep keyboard focus on the button that brings the panel back (or hides
  // it again) after a toggle.
  useEffect(() => {
    if (!panelToggled.current) return;
    document.getElementById(panelOpen ? "panel-hide" : "panel-show")?.focus();
  }, [panelOpen]);
  const togglePanel = (open: boolean) => {
    panelToggled.current = true;
    setPanelOpen(open);
  };

  const changeLayer = (id: AtlasId) => {
    setLayer(id);
    setSelected(null);
  };
  const changeMode = (next: Mode) => {
    setPlaying(false);
    setMode(next);
    // Anatomy shows the whole brain; activity views may hide one half.
    if (next === "anatomy") goTo("default");
  };

  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  const onTabKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const index = MODES.findIndex((m) => m.id === mode);
    const next =
      e.key === "ArrowRight"
        ? (index + 1) % MODES.length
        : e.key === "ArrowLeft"
          ? (index - 1 + MODES.length) % MODES.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? MODES.length - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    changeMode(MODES[next].id);
    document.getElementById(`tab-${MODES[next].id}`)?.focus();
  };

  // What the card on top of the brain says is on screen.
  const currentLayer = anatomyLayers.find((l) => l.id === layer)!;
  const region = currentLayer.regions.find((r) => r.key === selected);
  const nowShowing: NowShowingContent =
    mode === "anatomy"
      ? { kind: "anatomy", layer: currentLayer.label, region }
      : {
          kind: "activity",
          copy: activities.find((a) => a.id === activityId)!,
          query: activity?.query,
          doc,
        };

  // View controls only make sense with the 3D brain.
  const controls =
    webgl === false ? null : (
      <ViewControls
        surface={surface}
        onSurface={setSurface}
        view={view.id}
        onView={(id) => {
          setPlaying(false);
          goTo(id);
        }}
        onReset={() => {
          setPlaying(false);
          setSelected(null);
          setSurface("pial");
          goTo("default");
        }}
      />
    );

  return (
    <div className="relative">
      {/* Canvas: top of the screen on mobile, left of the panel on desktop,
          the whole screen when the panel is hidden. */}
      <div
        className={cn(
          "fixed inset-x-0 top-0 z-0",
          panelOpen
            ? "h-[60svh] lg:right-[27rem] lg:bottom-0 lg:h-auto"
            : "h-svh",
        )}
      >
        {webgl === false ? (
          <figure className="flex h-full flex-col items-center justify-center gap-3 px-6 pt-16">
            <Image
              src={brainImage}
              alt={brainIntro.fallbackAlt}
              priority
              className="h-auto max-h-[70%] w-auto max-w-full"
            />
            <figcaption className="text-muted-foreground max-w-sm text-center text-sm">
              {brainIntro.fallback}
            </figcaption>
          </figure>
        ) : webgl ? (
          <>
            <BrainCanvas
              mode={mode === "anatomy" ? "anatomy" : "activity"}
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
              drift={playing && mode === "activity"}
              onInteract={() => setPlaying(false)}
            />
            <div className="absolute top-16 left-4 lg:top-20 lg:left-6">
              <NowShowing
                content={nowShowing}
                compact={panelOpen}
                transport={
                  mode === "activity"
                    ? {
                        playing,
                        onToggle: () => setPlaying((p) => !p),
                        onStep: stepActivity,
                        durationMs: AUTOPLAY_MS,
                      }
                    : undefined
                }
              />
            </div>
          </>
        ) : null}
        {/* On mobile the view controls live in the panel while it is open. */}
        <div
          className={cn(
            "absolute left-1/2 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2",
            panelOpen ? "bottom-6 hidden lg:block" : "bottom-20 lg:bottom-6",
          )}
        >
          {controls}
        </div>
      </div>

      {!panelOpen && (
        <button
          id="panel-show"
          onClick={() => togglePanel(true)}
          className="border-border/60 bg-background/75 hover:bg-muted focus-visible:ring-ring fixed bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium shadow-lg backdrop-blur-md transition-colors focus-visible:ring-2 focus-visible:outline-none lg:top-20 lg:right-4 lg:bottom-auto lg:left-auto lg:translate-x-0"
        >
          <ChevronUp aria-hidden className="size-4 lg:hidden" />
          <PanelRightOpen aria-hidden className="hidden size-4 lg:block" />
          {brainIntro.showPanel}
        </button>
      )}

      {/* Panel: a bottom sheet that scrolls over the canvas on mobile, a
          floating side panel on desktop. */}
      <aside
        aria-label="Brain explorer"
        className={cn(
          "border-border/60 bg-background/85 relative z-10 mt-[54svh] min-h-[46svh] rounded-t-3xl border px-5 pt-3 pb-12 shadow-2xl backdrop-blur-xl lg:fixed lg:top-20 lg:right-4 lg:bottom-4 lg:mt-0 lg:min-h-0 lg:w-[25rem] lg:overflow-y-auto lg:rounded-3xl lg:px-6 lg:pt-5",
          !panelOpen && "hidden",
        )}
      >
        <div className="flex flex-col gap-4">
          <div className="lg:hidden">{controls}</div>

          <header className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-primary font-mono text-xs tracking-widest uppercase">
                {brainIntro.eyebrow}
              </p>
              <h1 className="font-display mt-1.5 text-2xl leading-tight font-bold tracking-tight lg:text-3xl">
                {brainIntro.title}
              </h1>
            </div>
            <button
              id="panel-hide"
              onClick={() => togglePanel(false)}
              aria-label={brainIntro.hidePanel}
              title={brainIntro.hidePanel}
              className={roundButton}
            >
              <ChevronDown aria-hidden className="size-4 lg:hidden" />
              <PanelRightClose aria-hidden className="hidden size-4 lg:block" />
            </button>
          </header>
          <p className="text-muted-foreground -mt-2 text-sm text-pretty lg:text-base">
            {brainIntro.description}
            <ReviewBadge reviewed={brainIntro.reviewed} />
          </p>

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
                tabIndex={mode === m.id ? 0 : -1}
                onClick={() => changeMode(m.id)}
                onKeyDown={onTabKey}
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
            {mode === "anatomy" && (
              <AnatomySection
                layer={layer}
                onLayer={changeLayer}
                selected={selected}
                onSelect={setSelected}
              />
            )}
            {mode === "activity" && (
              <ActivitySection
                doc={doc}
                error={docError}
                selected={activityId}
                onSelect={(id) => {
                  setPlaying(false);
                  setActivityId(id);
                }}
                playing={playing}
                onExplain={() => changeMode("explain")}
              />
            )}
            {mode === "explain" && <ExplainerSection />}
          </div>
        </div>
      </aside>
    </div>
  );
}
