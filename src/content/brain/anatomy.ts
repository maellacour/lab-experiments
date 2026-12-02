import lobesData from "./lobes.json";
import networksData from "./networks.json";
import type { Claim } from "./types";

// Copy and colours for the anatomy mode of /brain. The texts, their
// references and their review status are in lobes.json and networks.json.
// Region keys must match the label keys in public/data/brain/manifest.json.
//
// Colours are a set chosen to stay apart for colour-blind readers (the values
// commonly given for the Okabe-Ito palette; not checked against a source).

export type AtlasId = "lobes" | "yeo7";

export type Region = Claim & {
  key: string;
  name: string;
  color: string;
  /** Everyday illustrations of the text, written by the drafter. */
  examples: string[];
};

export type AnatomyLayer = {
  id: AtlasId;
  label: string;
  /** Short data credit shown under the layer. */
  credit: string;
  intro: Claim;
  regions: Region[];
};

export const brainIntro = {
  eyebrow: "Experiment",
  title: "Your brain, every day",
  description:
    "Pick an everyday activity and see where brain imaging studies report activity. Drag to turn the brain, scroll or pinch to zoom.",
  anatomyHint: "Hover or pick an area",
  showPanel: "Show details",
  hidePanel: "Hide details",
  sources: "Sources",
  methodSource: "Describes how this site's data is made.",
  aboutData: "About the data",
  ogSubtitle:
    "A 3D brain showing where thousands of studies report activity for everyday tasks.",
  fallbackAlt:
    "The left side of the brain, with the hearing areas highlighted for listening to music.",
  fallback:
    "Your browser cannot show the 3D brain, so here is a picture of the music map. Everything in the panel still works.",
};

export const lobes = lobesData as AnatomyLayer;
export const networks = networksData as AnatomyLayer;

export const anatomyLayers = [lobes, networks] as const;
