import { home } from "@/content/home";
import { ogImage, ogSize } from "@/lib/og";

export const alt = "Maël Lacour · Lab";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Maël Lacour · Lab",
    title: home.title.join(" "),
    subtitle: home.ogSubtitle,
  });
}
