import type { Reviewable } from "../types";

// Copy for the "Everyday activities" mode of /brain. Every text is a draft
// for Maël to review. `id` must match pipeline/activities.yml; the exact
// NeuroQuery query, top regions and network shares come from
// public/data/brain/activities.json, not from here.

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

export type ActivityCopy = Reviewable & {
  id: string;
  name: string;
  icon: ActivityIcon;
  summary: string;
  /** Shown when key structures are not visible on the cortex surface. */
  note?: string;
};

export const activitiesIntro = {
  reviewed: false,
  label: "Activities",
  prompt: "Pick an everyday activity to see where studies report activity.",
  nowShowing: "Now showing",
  play: "Play all activities",
  pause: "Pause",
  previous: "Previous activity",
  next: "Next activity",
  dataLabel: "The data behind this map",
  scaleNote: "Same colour scale for every activity.",
  reminder:
    "Each map sums up thousands of published brain imaging studies. It shows where activity is often reported for this kind of task, not a scan of one person.",
  queryLabel: "Query sent to NeuroQuery",
  termsLabel: "Terms the model used",
  regionsLabel: "Where the highlighted area falls",
  networksLabel: "Mostly in these networks",
  legendLow: "Weaker",
  legendHigh: "Stronger",
  source: "Maps: NeuroQuery (Dockès et al., eLife 2020).",
};

export const activities: ActivityCopy[] = [
  {
    reviewed: false,
    id: "reading",
    name: "Reading",
    icon: "book",
    summary:
      "Reading starts in visual areas, then reaches a patch on the underside of the left hemisphere that becomes tuned to written words as we learn to read. Areas linked to speech sounds and meaning take over from there.",
  },
  {
    reviewed: false,
    id: "music",
    name: "Listening to music",
    icon: "music",
    summary:
      "Listening to music mostly engages the hearing areas on the upper part of both temporal lobes. Studies also report frontal and motor areas, which may relate to rhythm and anticipation.",
  },
  {
    reviewed: false,
    id: "faces",
    name: "Recognising a face",
    icon: "face",
    summary:
      "Recognising faces relies on the fusiform gyrus, on the underside of the temporal lobe, usually more on the right. Nearby areas on the side of the temporal lobe respond to facial movement and expression.",
  },
  {
    reviewed: false,
    id: "speaking",
    name: "Speaking",
    icon: "mic",
    summary:
      "Speaking engages the hearing areas, since you hear your own voice, and the areas around the central sulcus that control the lips, tongue and throat.",
  },
  {
    reviewed: false,
    id: "understanding-speech",
    name: "Understanding speech",
    icon: "ear",
    summary:
      "Understanding speech involves the hearing areas and the long groove along the side of the temporal lobe, on both sides, as sounds become words and sentences.",
  },
  {
    reviewed: false,
    id: "hands",
    name: "Moving your hands",
    icon: "hand",
    summary:
      "Moving your fingers activates the strip on either side of the central sulcus: the motor cortex in front, which sends commands, and the touch area behind it. Studies often use the right hand, which the left hemisphere controls, so the left side tends to dominate.",
  },
  {
    reviewed: false,
    id: "motor-planning",
    name: "Planning a movement",
    icon: "target",
    summary:
      "Preparing a movement involves the motor strip and the areas just in front of it, together with the parietal cortex, which keeps track of where your body and your target are.",
    note: "Walking is hard to study, since people lie still in a scanner. Most studies look at planning or imagining movements instead.",
  },
  {
    reviewed: false,
    id: "pain",
    name: "Feeling pain",
    icon: "zap",
    summary:
      "Painful stimuli consistently activate the insula and the area at the back of the lateral fissure that processes touch and temperature. These areas also respond to other important events, so there is no single pain centre.",
  },
  {
    reviewed: false,
    id: "memories",
    name: "Remembering an event",
    icon: "images",
    summary:
      "Remembering a past event involves the inner side of the temporal lobe, including the parahippocampal gyrus, and the precuneus, part of the default mode network.",
    note: "The hippocampus, central to memory, sits deep inside the temporal lobe and is not part of this surface.",
  },
  {
    reviewed: false,
    id: "navigation",
    name: "Finding your way",
    icon: "compass",
    summary:
      "Finding your way activates the parahippocampal gyrus, which responds to places and scenes, together with parietal areas that keep track of directions.",
  },
  {
    reviewed: false,
    id: "arithmetic",
    name: "Mental arithmetic",
    icon: "calculator",
    summary:
      "Mental calculation relies on the intraparietal sulcus on both sides, often linked to our sense of quantity, along with frontal areas that hold numbers in mind.",
  },
  {
    reviewed: false,
    id: "inhibition",
    name: "Stopping yourself",
    icon: "stop",
    summary:
      "Stopping an action at the last moment involves the right inferior frontal gyrus and an area at the top of the frontal lobe, on its inner side, that together help cancel movements.",
  },
  {
    reviewed: false,
    id: "taste",
    name: "Tasting food",
    icon: "utensils",
    summary:
      "Taste first reaches the cortex in the insula and the nearby frontal operculum, hidden inside the deep fold on each side of the brain.",
  },
  {
    reviewed: false,
    id: "languages",
    name: "Switching languages",
    icon: "languages",
    summary:
      "Switching between languages involves the language areas of the left hemisphere and the left inferior frontal gyrus, which helps select one language and hold back the other.",
  },
];
