import { brainIntro } from "@/content/brain/anatomy";
import { ogImage, ogSize } from "@/lib/og";

export const alt = brainIntro.title;
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Lab · Experiment",
    title: brainIntro.title,
    subtitle: brainIntro.ogSubtitle,
  });
}
