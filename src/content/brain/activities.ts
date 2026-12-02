import data from "./activity-texts.json";
import type { Claim } from "./types";

// Copy for the "Everyday activities" mode of /brain. The texts, their
// references and their review status are in activity-texts.json. `key` must
// match pipeline/activities.yml; the exact NeuroQuery query, top regions and
// network shares come from public/data/brain/activities.json.

export type ActivityIcon =
  | "book"
  | "music"
  | "face"
  | "mic"
  | "ear"
  | "hand"
  | "target"
  | "zap"
  | "images"
  | "compass"
  | "calculator"
  | "stop"
  | "utensils"
  | "languages";

export type ActivityCopy = Claim & {
  /** Activity id, as in pipeline/activities.yml. */
  key: string;
  name: string;
  icon: ActivityIcon;
  /** Second, smaller text shown under the summary. */
  aside?: Claim;
};

export const activities = data.activities as ActivityCopy[];

export const activitiesIntro = {
  label: "Activities",
  prompt: "Pick an everyday activity to see where studies report activity.",
  nowShowing: "Now showing",
  play: "Play all activities",
  pause: "Pause",
  previous: "Previous activity",
  next: "Next activity",
  dataLabel: "The data behind this map",
  scaleNote: "Same colour scale for every activity.",
  reminder: data.reminder as Claim,
  queryLabel: "Query sent to NeuroQuery",
  modelLabel: "Model",
  studies: "studies",
  termsLabel: "Terms the model used",
  regionsLabel: "Where the highlighted area falls",
  networksLabel: "Mostly in these networks",
  legendLow: "Weaker",
  legendHigh: "Stronger",
  source: "Maps: NeuroQuery",
};
