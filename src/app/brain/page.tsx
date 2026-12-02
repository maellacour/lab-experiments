import type { Metadata } from "next";
import { brainIntro } from "@/content/brain/anatomy";
import { BrainExperience } from "@/components/brain/brain-experience";
// Importing the claims also runs the production check: a text without a
// source fails the build.
import "@/lib/brain/claims";

export const metadata: Metadata = {
  title: brainIntro.title,
  description: brainIntro.description,
  alternates: { canonical: "/brain" },
};

export default function BrainPage() {
  return (
    <main>
      <BrainExperience />
    </main>
  );
}
