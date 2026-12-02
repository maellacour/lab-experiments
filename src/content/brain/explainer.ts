import data from "./explainer.json";
import type { Claim } from "./types";

// "How to read these maps": the scientific honesty section of /brain. The
// texts, their references and their review status are in explainer.json.

export type ExplainerSection = Claim & { title: string };

export const explainer = {
  label: "How to read",
  linkText: "How to read these maps",
  title: "How to read these maps",
  sections: data.sections as ExplainerSection[],
};
