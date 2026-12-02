import type { Reviewable } from "../types";

// "How to read these maps": the scientific honesty section of /brain.
// Draft for Maël to review. Keep claims conservative; numbers here must come
// from the pipeline (activities.json) or the cited paper.

export type ExplainerSection = Reviewable & {
  title: string;
  body: string;
};

export const explainer = {
  label: "How to read",
  linkText: "How to read these maps",
  title: "How to read these maps",
  sections: [
    {
      reviewed: false,
      title: "Thousands of studies, not one brain",
      body: "Each activity map comes from NeuroQuery, a tool built from about 13,000 published brain imaging studies. It shows where studies tend to report activity when they talk about a task. It is a summary of the scientific literature, not a scan of you or of anyone in particular.",
    },
    {
      reviewed: false,
      title: "One area, many jobs",
      body: "A highlighted area is not “the music area” or “the pain area”. Brain areas take part in many activities, and most activities use many areas. Saying “this area lit up, so the person was doing X” is called reverse inference, and it is usually not reliable.",
    },
    {
      reviewed: false,
      title: "Dark does not mean switched off",
      body: "Brain imaging compares one situation with another, for example listening to music versus silence. A grey area is not inactive: it is simply not reported as more active in that comparison. The whole brain is working all the time.",
    },
    {
      reviewed: false,
      title: "Only the outer layer is shown",
      body: "This 3D model shows the cortex, the folded outer layer of the brain. Deep structures, like the hippocampus for memory or the striatum for reward, are not part of this surface, so activity there does not appear here.",
    },
    {
      reviewed: false,
      title: "How the colours are set",
      body: "Every map uses the same rule. Only areas above a statistical threshold (z ≥ 3.1) are coloured, and the colour reaches its brightest at z = 8. Maps are never rescaled one by one, so a faint map really is weaker than a bright one.",
    },
    {
      reviewed: false,
      title: "An average brain",
      body: "The brain shape is FreeSurfer’s fsaverage, an average of 40 people’s brains. The inflated view smooths out the folds so that areas hidden inside the grooves become visible.",
    },
  ] satisfies ExplainerSection[],
  sources: [
    {
      label: "NeuroQuery (Dockès et al., eLife 2020)",
      href: "https://doi.org/10.7554/eLife.53385",
    },
    {
      label: "Reverse inference (Poldrack, Trends Cogn Sci 2006)",
      href: "https://doi.org/10.1016/j.tics.2005.12.004",
    },
    {
      label: "Data sources and licences",
      href: "https://github.com/maellacour/lab-experiments/blob/main/CREDITS.md",
    },
  ],
};
