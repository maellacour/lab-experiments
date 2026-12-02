"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { anatomyLayers, type AtlasId } from "@/content/brain/anatomy";
import type { Surface } from "@/lib/brain/load";
import type { ViewId } from "@/lib/brain/views";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { AnatomyPanel } from "./anatomy-panel";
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

export function BrainExperience() {
  const [layer, setLayer] = useState<AtlasId>("lobes");
  const [surface, setSurface] = useState<Surface>("pial");
  const [selected, setSelected] = useState<string | null>(null);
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
        <AnatomyPanel
          layer={layer}
          onLayer={changeLayer}
          selected={selected}
          onSelect={setSelected}
          controls={<div className="lg:hidden">{controls}</div>}
        />
      </aside>
    </div>
  );
}
