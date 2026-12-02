import type { Metadata } from "next";
import { brainIntro } from "@/content/brain/anatomy";
import { BrainExperience } from "@/components/brain/brain-experience";

export const metadata: Metadata = {
  title: brainIntro.title,
  description: brainIntro.description,
  alternates: { canonical: "/brain" },
  // Not indexed until v1 is complete.
  robots: { index: false },
};

export default function BrainPage() {
  return (
    <main>
      <BrainExperience />
    </main>
  );
}
