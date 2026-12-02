import * as THREE from "three";
import type { AtlasId } from "@/content/brain/anatomy";

// Loads the static files written by pipeline/build_brain_data.py. See
// pipeline/README.md for the format. Arrays are little-endian, which is what
// every browser platform uses, so they are read as typed arrays directly.

const BASE = "/data/brain/";

export type Hemi = "left" | "right";
export const HEMIS: readonly Hemi[] = ["left", "right"];
export type Surface = "pial" | "inflated";

type ArrayEntry = { file: string; dtype: "uint8" | "uint16"; length: number };
type PositionEntry = ArrayEntry & {
  components: 3;
  min: [number, number, number];
  max: [number, number, number];
};
type AtlasEntry = Record<Hemi, ArrayEntry> & {
  labels: { index: number; key: string | null }[];
};

export type Manifest = {
  pipelineVersion: string;
  space: string;
  sources: Record<string, string>;
  mesh: {
    verticesPerHemi: number;
    faces: Record<Hemi, ArrayEntry>;
    surfaces: Record<Surface, Record<Hemi, PositionEntry>>;
    sulc: Record<Hemi, ArrayEntry> & { limit: number };
  };
  atlases: Record<AtlasId | "destrieux", AtlasEntry>;
};

export type HemiData = {
  positions: Record<Surface, Float32Array>;
  normals: Record<Surface, Float32Array>;
  /** 0..255, 255 = deepest sulcus. */
  sulc: Uint8Array;
  atlases: Record<AtlasId, Uint8Array>;
  /** Fine anatomical labels (Destrieux), for names on hover. */
  destrieux: Uint8Array;
};

export type BrainData = {
  faces: Uint16Array;
  hemis: Record<Hemi, HemiData>;
  /** Label key per atlas index (index 0 = no region). */
  labels: Record<AtlasId | "destrieux", (string | null)[]>;
};

// Gap between the two hemispheres in the inflated view, in mm.
const INFLATED_GAP = 6;

export async function loadBrain(): Promise<BrainData> {
  const manifest: Manifest = await fetch(`${BASE}manifest.json`).then((r) => {
    if (!r.ok) throw new Error(`manifest: HTTP ${r.status}`);
    return r.json();
  });

  // Files can be shared (the faces are), so fetch each one once.
  const cache = new Map<string, Promise<ArrayBuffer>>();
  const buffer = (entry: ArrayEntry) => {
    if (!cache.has(entry.file)) {
      cache.set(
        entry.file,
        fetch(BASE + entry.file).then((r) => {
          if (!r.ok) throw new Error(`${entry.file}: HTTP ${r.status}`);
          return r.arrayBuffer();
        }),
      );
    }
    return cache.get(entry.file)!;
  };
  const u8 = async (e: ArrayEntry) => new Uint8Array(await buffer(e));
  const u16 = async (e: ArrayEntry) => new Uint16Array(await buffer(e));

  const { mesh, atlases } = manifest;
  const [faces, ...perHemi] = await Promise.all([
    u16(mesh.faces.left),
    ...HEMIS.map(async (hemi) => ({
      pial: decodePositions(
        await u16(mesh.surfaces.pial[hemi]),
        mesh.surfaces.pial[hemi],
      ),
      inflated: decodePositions(
        await u16(mesh.surfaces.inflated[hemi]),
        mesh.surfaces.inflated[hemi],
      ),
      sulc: await u8(mesh.sulc[hemi]),
      lobes: await u8(atlases.lobes[hemi]),
      yeo7: await u8(atlases.yeo7[hemi]),
      destrieux: await u8(atlases.destrieux[hemi]),
    })),
  ]);
  const raw = { left: perHemi[0], right: perHemi[1] };

  // Centre the folded brain on the origin, then place each inflated
  // hemisphere on its own side with a small gap (FreeSurfer centres both
  // inflated hemispheres on the same point, so they would overlap).
  const centre = boundsCentre([raw.left.pial, raw.right.pial]);
  for (const hemi of HEMIS) {
    translate(raw[hemi].pial, centre, 0);
    const [minX, maxX] = rangeX(raw[hemi].inflated);
    const shiftX =
      hemi === "left" ? -maxX - INFLATED_GAP / 2 : -minX + INFLATED_GAP / 2;
    translate(raw[hemi].inflated, [0, 0, 0], shiftX);
  }

  const hemis = {} as Record<Hemi, HemiData>;
  for (const hemi of HEMIS) {
    const r = raw[hemi];
    hemis[hemi] = {
      positions: { pial: r.pial, inflated: r.inflated },
      normals: {
        pial: vertexNormals(r.pial, faces),
        inflated: vertexNormals(r.inflated, faces),
      },
      sulc: r.sulc,
      atlases: { lobes: r.lobes, yeo7: r.yeo7 },
      destrieux: r.destrieux,
    };
  }

  const labelKeys = (id: AtlasId | "destrieux") =>
    atlases[id].labels.map((l) => l.key);
  return {
    faces,
    hemis,
    labels: {
      lobes: labelKeys("lobes"),
      yeo7: labelKeys("yeo7"),
      destrieux: labelKeys("destrieux"),
    },
  };
}

function decodePositions(q: Uint16Array, entry: PositionEntry): Float32Array {
  const out = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) {
    const axis = i % 3;
    const lo = entry.min[axis];
    out[i] = lo + (q[i] * (entry.max[axis] - lo)) / 65535;
  }
  return out;
}

function boundsCentre(arrays: Float32Array[]): [number, number, number] {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const a of arrays) {
    for (let i = 0; i < a.length; i++) {
      const axis = i % 3;
      if (a[i] < min[axis]) min[axis] = a[i];
      if (a[i] > max[axis]) max[axis] = a[i];
    }
  }
  return [0, 1, 2].map((k) => (min[k] + max[k]) / 2) as [
    number,
    number,
    number,
  ];
}

function rangeX(a: Float32Array): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < a.length; i += 3) {
    if (a[i] < min) min = a[i];
    if (a[i] > max) max = a[i];
  }
  return [min, max];
}

function translate(
  a: Float32Array,
  centre: [number, number, number],
  shiftX: number,
) {
  for (let i = 0; i < a.length; i += 3) {
    a[i] = a[i] - centre[0] + shiftX;
    a[i + 1] -= centre[1];
    a[i + 2] -= centre[2];
  }
}

function vertexNormals(positions: Float32Array, faces: Uint16Array) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(faces, 1));
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute("normal").array as Float32Array;
  geometry.dispose();
  return normals;
}
