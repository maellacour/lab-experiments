import type { Reviewable } from "./types";

export type Experiment = Reviewable & {
  slug: string;
  title: string;
  description: string;
  tags: string[];
  status: "live" | "in progress";
  /** Preview picture in public/, transparent background. */
  image: { src: string; alt: string };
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
    status: "live",
    image: {
      src: "/images/brain-music.png",
      alt: "A brain seen from the left, with the hearing areas glowing for listening to music.",
    },
  },
];
