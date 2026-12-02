"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  Canvas,
  useFrame,
  useThree,
  type ThreeEvent,
} from "@react-three/fiber";
import { CameraControls } from "@react-three/drei";
import type { AtlasId } from "@/content/brain/anatomy";
import {
  HEMIS,
  loadBrain,
  type BrainData,
  type Hemi,
  type Surface,
} from "@/lib/brain/load";
import type { HemiFile } from "@/lib/brain/activities";
import {
  colormapTexture,
  createBrainMaterial,
  setPalette,
} from "@/lib/brain/material";
import { VIEWS, type ViewId } from "@/lib/brain/views";

// Loaded with next/dynamic (no SSR), so three.js only ships on /brain.

export type BrainCanvasProps = {
  mode: "anatomy" | "activity";
  /** Activity map to show (activity mode), or null for none. */
  activity: { id: string; left: HemiFile; right: HemiFile } | null;
  /** Colour map stops for activation (sRGB hex), from activities.json. */
  colormap: string[] | null;
  /** Destrieux key -> readable name, for hover labels in activity mode. */
  regionNames: Record<string, string>;
  layer: AtlasId;
  surface: Surface;
  selected: string | null;
  view: { id: ViewId; nonce: number };
  colors: Record<AtlasId, Record<string, string>>;
  names: Record<AtlasId, Record<string, string>>;
  onSelect: (key: string | null) => void;
  reducedMotion: boolean;
  dark: boolean;
  /** Keep the brain turning slowly (used while autoplay runs). */
  drift: boolean;
  /** The visitor started dragging or zooming the brain. */
  onInteract: () => void;
};

// Accent (--primary, oklch(0.55 0.26 316)) as sRGB, for the silhouette glow.
const ACCENT = "#b02bb5";

// Activity maps are small and fetched on demand, once each.
const mapCache = new Map<string, Promise<Uint8Array>>();
function fetchMap(file: string) {
  if (!mapCache.has(file)) {
    mapCache.set(
      file,
      fetch(`/data/brain/${file}`).then(async (r) => {
        if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
        return new Uint8Array(await r.arrayBuffer());
      }),
    );
  }
  return mapCache.get(file)!;
}

export default function BrainCanvas(props: BrainCanvasProps) {
  const [data, setData] = useState<BrainData | null>(null);
  const [error, setError] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadBrain()
      .then((d) => !cancelled && setData(d))
      .catch((err) => {
        console.error(err);
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Tooltip follows the pointer by direct style updates, not React state.
  const showTooltip = (text: string | null, x = 0, y = 0) => {
    const el = tooltip.current;
    const box = wrapper.current;
    if (!el || !box) return;
    if (!text) {
      el.style.opacity = "0";
      box.style.cursor = "";
      return;
    }
    const rect = box.getBoundingClientRect();
    el.textContent = text;
    el.style.transform = `translate(${x - rect.left + 14}px, ${y - rect.top + 14}px)`;
    el.style.opacity = "1";
    box.style.cursor = "pointer";
  };

  return (
    <div ref={wrapper} className="relative h-full w-full touch-none">
      {data ? (
        <Canvas
          frameloop="demand"
          dpr={[1, 2]}
          camera={{ fov: 30, near: 5, far: 3000, up: [0, 0, 1] }}
          gl={{ antialias: true, alpha: true }}
          onPointerMissed={() => {
            if (props.mode === "anatomy") props.onSelect(null);
          }}
          aria-hidden
        >
          <Scene data={data} {...props} showTooltip={showTooltip} />
        </Canvas>
      ) : (
        <div className="absolute inset-0 grid place-items-center">
          <p className="text-muted-foreground animate-pulse font-mono text-sm motion-reduce:animate-none">
            {error ? "Could not load the brain data." : "Loading brain…"}
          </p>
        </div>
      )}
      <div
        ref={tooltip}
        aria-hidden
        className="bg-background/85 border-border/60 pointer-events-none absolute top-0 left-0 rounded-full border px-3 py-1 text-sm font-medium opacity-0 shadow-lg backdrop-blur transition-opacity"
      />
    </div>
  );
}

type SceneProps = BrainCanvasProps & {
  data: BrainData;
  showTooltip: (text: string | null, x?: number, y?: number) => void;
};

function Scene({
  data,
  mode,
  activity,
  colormap,
  regionNames,
  layer,
  surface,
  selected,
  view,
  colors,
  names,
  onSelect,
  reducedMotion,
  dark,
  drift,
  onInteract,
  showTooltip,
}: SceneProps) {
  const invalidate = useThree((s) => s.invalidate);
  const { material, uniforms } = useMemo(createBrainMaterial, []);
  const hovered = useRef<string | null>(null);

  // Geometries: shader attributes for both surfaces, plus a CPU-side
  // `position` per surface used only for picking (raycasting).
  const meshes = useMemo(
    () =>
      HEMIS.map((hemi) => {
        const h = data.hemis[hemi];
        const g = new THREE.BufferGeometry();
        g.setIndex(new THREE.BufferAttribute(data.faces, 1));
        g.setAttribute("aPial", new THREE.BufferAttribute(h.positions.pial, 3));
        g.setAttribute(
          "aInflated",
          new THREE.BufferAttribute(h.positions.inflated, 3),
        );
        g.setAttribute(
          "aNormalPial",
          new THREE.BufferAttribute(h.normals.pial, 3),
        );
        g.setAttribute(
          "aNormalInflated",
          new THREE.BufferAttribute(h.normals.inflated, 3),
        );
        g.setAttribute("aSulc", new THREE.BufferAttribute(h.sulc, 1, true));
        g.setAttribute("aLobe", new THREE.BufferAttribute(h.atlases.lobes, 1));
        g.setAttribute(
          "aNetwork",
          new THREE.BufferAttribute(h.atlases.yeo7, 1),
        );
        const n = h.sulc.length;
        const actA = new THREE.BufferAttribute(new Uint8Array(n), 1, true);
        const actB = new THREE.BufferAttribute(new Uint8Array(n), 1, true);
        g.setAttribute("aActA", actA);
        g.setAttribute("aActB", actB);
        const picking = {
          pial: new THREE.BufferAttribute(h.positions.pial, 3),
          inflated: new THREE.BufferAttribute(h.positions.inflated, 3),
        };
        g.setAttribute("position", picking.pial);
        return { hemi, geometry: g, picking, actA, actB };
      }),
    [data],
  );

  useEffect(
    () => () => {
      meshes.forEach((m) => m.geometry.dispose());
      material.dispose();
    },
    [meshes, material],
  );

  // Picking follows the surface we are moving to.
  useEffect(() => {
    for (const m of meshes) {
      m.geometry.setAttribute("position", m.picking[surface]);
      m.geometry.computeBoundingSphere();
    }
  }, [meshes, surface]);

  useEffect(() => {
    setPalette(uniforms.uLobeColors.value, data.labels.lobes, colors.lobes);
    setPalette(uniforms.uNetworkColors.value, data.labels.yeo7, colors.yeo7);
    invalidate();
  }, [uniforms, data, colors, invalidate]);

  useEffect(() => {
    uniforms.uRimColor.value.set(ACCENT);
    uniforms.uRimStrength.value = dark ? 0.55 : 0.12;
    uniforms.uGlow.value = dark ? 0.35 : 0.1;
    invalidate();
  }, [uniforms, dark, invalidate]);

  useEffect(() => {
    if (!colormap) return;
    const previous = uniforms.uColormap.value;
    uniforms.uColormap.value = colormapTexture(colormap);
    previous.dispose();
    invalidate();
  }, [uniforms, colormap, invalidate]);

  // Crossfade to a new activity map: freeze what is on screen into A, load
  // the new map into B, then blend A -> B.
  useEffect(() => {
    let cancelled = false;
    const load = activity
      ? Promise.all(HEMIS.map((h) => fetchMap(activity[h].file)))
      : Promise.resolve(null);
    load
      .then((maps) => {
        if (cancelled) return;
        const t = uniforms.uActMix.value;
        meshes.forEach((m, i) => {
          const a = m.actA.array as Uint8Array;
          const b = m.actB.array as Uint8Array;
          for (let k = 0; k < a.length; k++) {
            a[k] = Math.round(a[k] + (b[k] - a[k]) * t);
          }
          if (maps) b.set(maps[i]);
          else b.fill(0);
          m.actA.needsUpdate = true;
          m.actB.needsUpdate = true;
        });
        uniforms.uActMix.value = reducedMotion ? 1 : 0;
        invalidate();
      })
      .catch((err) => console.error(err));
    return () => {
      cancelled = true;
    };
    // Only a new activity should restart the crossfade.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity, meshes]);

  const indexOf = (atlas: AtlasId, key: string | null) =>
    key ? data.labels[atlas].indexOf(key) : -1;

  useEffect(() => {
    const index = indexOf(layer, selected);
    uniforms.uFocus.value.set(
      layer === "lobes" ? index : -1,
      layer === "yeo7" ? index : -1,
    );
    invalidate();
    // indexOf only reads `data`, which is already a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uniforms, data, layer, selected, invalidate]);

  // Blend toward the requested surface and layer.
  useFrame((_, delta) => {
    const targets = [
      [uniforms.uInflate, surface === "inflated" ? 1 : 0],
      [uniforms.uAtlasMix, layer === "yeo7" ? 1 : 0],
      [uniforms.uActivity, mode === "activity" ? 1 : 0],
      [uniforms.uActMix, 1],
    ] as const;
    let moving = false;
    for (const [u, target] of targets) {
      if (reducedMotion) {
        u.value = target;
        continue;
      }
      u.value = THREE.MathUtils.damp(u.value, target, 7, delta);
      if (Math.abs(u.value - target) < 0.001) u.value = target;
      else moving = true;
    }
    if (moving) invalidate();
  });

  const setHover = (key: string | null) => {
    if (key !== hovered.current) {
      hovered.current = key;
      const index = mode === "anatomy" ? indexOf(layer, key) : -1;
      uniforms.uHover.value.set(
        layer === "lobes" ? index : -1,
        layer === "yeo7" ? index : -1,
      );
      invalidate();
    }
  };

  // Region under the pointer: the anatomy layer in anatomy mode, the fine
  // Destrieux region (with its side) in activity mode.
  const hoverAt = (e: ThreeEvent<PointerEvent>, hemi: Hemi) => {
    const vertex = pick(e, hemi);
    const { clientX: x, clientY: y } = e.nativeEvent;
    let key: string | null = null;
    let text: string | null = null;
    if (vertex !== null && mode === "anatomy") {
      key = data.labels[layer][data.hemis[hemi].atlases[layer][vertex]];
      text = key ? (names[layer][key] ?? null) : null;
    } else if (vertex !== null) {
      const fine = data.labels.destrieux[data.hemis[hemi].destrieux[vertex]];
      const name = fine ? regionNames[fine] : undefined;
      key = name ? `${hemi}:${fine}` : null;
      text = name ? `${name} (${hemi})` : null;
    }
    setHover(key);
    showTooltip(text, x, y);
  };

  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>, hemi: Hemi) => {
    if (!e.face) return null;
    const positions = data.hemis[hemi].positions[surface];
    let best = e.face.a;
    let bestDist = Infinity;
    for (const v of [e.face.a, e.face.b, e.face.c]) {
      const dx = positions[v * 3] - e.point.x;
      const dy = positions[v * 3 + 1] - e.point.y;
      const dz = positions[v * 3 + 2] - e.point.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  };

  const visible = VIEWS[view.id].hemis;

  return (
    <>
      <CameraRig
        view={view}
        surface={surface}
        reducedMotion={reducedMotion}
        drift={drift}
        onInteract={onInteract}
      />
      {meshes.map(({ hemi, geometry }) => (
        <mesh
          key={hemi}
          geometry={geometry}
          material={material}
          visible={visible.includes(hemi)}
          // Both surfaces share one bounding volume; skip culling.
          frustumCulled={false}
          onPointerMove={(e) => {
            e.stopPropagation();
            if (e.pointerType !== "mouse") return;
            hoverAt(e, hemi);
          }}
          onPointerOut={() => {
            setHover(null);
            showTooltip(null);
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (mode !== "anatomy" || e.delta > 4) return; // drag, not click
            const vertex = pick(e, hemi);
            if (vertex === null) return;
            const key =
              data.labels[layer][data.hemis[hemi].atlases[layer][vertex]] ??
              null;
            onSelect(key === selected ? null : key);
          }}
        />
      ))}
    </>
  );
}

function CameraRig({
  view,
  surface,
  reducedMotion,
  drift,
  onInteract,
}: {
  view: { id: ViewId; nonce: number };
  surface: Surface;
  reducedMotion: boolean;
  drift: boolean;
  onInteract: () => void;
}) {
  const controls = useRef<CameraControls>(null);
  const invalidate = useThree((s) => s.invalidate);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const [idle, setIdle] = useState(true);
  const applied = useRef<{ id: ViewId; nonce: number } | null>(null);

  // Distance that fits the brain in the viewport, portrait or landscape.
  const radius = surface === "inflated" ? 118 : 96;
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  const halfFovX = Math.atan(Math.tan(halfFov) * aspect);
  const distance = (radius / Math.sin(Math.min(halfFov, halfFovX))) * 1.05;

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    if (applied.current !== view) {
      // A new view was requested: turn to it.
      applied.current = view;
      const dir = new THREE.Vector3(...VIEWS[view.id].direction)
        .normalize()
        .multiplyScalar(distance);
      c.setLookAt(dir.x, dir.y, dir.z, 0, 0, 0, !reducedMotion);
    } else {
      // The viewport or the surface changed: keep the visitor's angle and
      // only refit the distance.
      c.dollyTo(distance, !reducedMotion);
    }
  }, [view, distance, reducedMotion]);

  // Slow turn: until the visitor first touches the brain, and while autoplay
  // runs. It eases toward a moving target, so it blends with view changes.
  const spinning = !reducedMotion && (drift || (idle && view.id === "default"));
  useFrame((_, delta) => {
    if (spinning) {
      controls.current?.rotate(delta * (drift ? 0.07 : 0.12), 0, true);
    }
  });
  // The canvas only renders on demand; kick it when the turn (re)starts.
  useEffect(() => {
    if (spinning) invalidate();
  }, [spinning, invalidate]);

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={radius * 1.2}
      maxDistance={distance * 2}
      smoothTime={reducedMotion ? 0 : 0.35}
      onStart={() => {
        setIdle(false);
        onInteract();
      }}
    />
  );
}
