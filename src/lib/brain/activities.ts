// Types and loader for public/data/brain/activities.json (written by the
// pipeline). No three.js here: the panel uses it too.

export type HemiFile = { file: string; dtype: "uint8"; length: number };

export type ActivityData = {
  id: string;
  query: string;
  recognisedTerms: string[];
  relatedTerms: string[];
  peakZ: number;
  coverage: number;
  topRegions: {
    hemi: "left" | "right";
    key: string;
    lobe: string | null;
    share: number;
  }[];
  networks: { key: string; share: number }[];
  /** Camera preset (a ViewId) that sees most of this map. */
  view: string;
  left: HemiFile;
  right: HemiFile;
};

export type ActivitiesDoc = {
  pipelineVersion: string;
  model: { name: string; version: string; data: string; corpusStudies: number };
  projection: string;
  normalisation: { zMin: number; zMax: number; rule: string };
  colormap: { name: string; range: [number, number]; stops: string[] };
  activities: ActivityData[];
};

let request: Promise<ActivitiesDoc> | null = null;

export function loadActivities(): Promise<ActivitiesDoc> {
  request ??= fetch("/data/brain/activities.json").then((r) => {
    if (!r.ok) throw new Error(`activities.json: HTTP ${r.status}`);
    return r.json();
  });
  return request;
}
