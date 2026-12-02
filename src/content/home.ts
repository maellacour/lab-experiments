import type { Reviewable } from "./types";

// Copy for the Lab index page.
export const home = {
  reviewed: false,
  eyebrow: "Lab",
  title: "Interactive pieces built from open science data",
  description:
    "Small experiments by Maël Lacour, Lead Engineer at Fondation Campus Biotech Geneva. Each one takes real research data and makes it something you can explore.",
  experimentsHeading: "Experiments",
} satisfies Reviewable & Record<string, unknown>;
