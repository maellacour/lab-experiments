import type { Reviewable } from "./types";

export type Experiment = Reviewable & {
  slug: string;
  title: string;
  description: string;
  tags: string[];
  status: "live" | "in progress";
};

// One card per experiment on the Lab index, in display order.
export const experiments: Experiment[] = [
  {
    reviewed: false,
    slug: "brain",
    title: "Your brain, every day",
    description:
      "A 3D brain you can turn and explore. Pick an everyday activity, like reading or listening to music, and see which areas thousands of published studies link to it.",
    tags: ["Neuroscience", "3D", "Meta-analysis"],
    status: "in progress",
  },
];
