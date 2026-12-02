import type { Hemi } from "./load";

// Camera presets in brain coordinates (RAS: +x right, +y front, +z up).
// `direction` points from the brain's centre to the camera.

export type ViewId =
  | "default"
  | "left"
  | "right"
  | "top"
  | "bottom"
  | "front"
  | "back"
  | "medial-left"
  | "medial-right";

export const VIEWS: Record<
  ViewId,
  { label: string; direction: [number, number, number]; hemis: Hemi[] }
> = {
  default: {
    label: "Overview",
    direction: [-1, 0.55, 0.45],
    hemis: ["left", "right"],
  },
  left: { label: "Left side", direction: [-1, 0, 0], hemis: ["left", "right"] },
  right: {
    label: "Right side",
    direction: [1, 0, 0],
    hemis: ["left", "right"],
  },
  top: { label: "Top", direction: [0, -0.001, 1], hemis: ["left", "right"] },
  bottom: {
    label: "Underside",
    direction: [0, 0.001, -1],
    hemis: ["left", "right"],
  },
  front: { label: "Front", direction: [0, 1, 0], hemis: ["left", "right"] },
  back: { label: "Back", direction: [0, -1, 0], hemis: ["left", "right"] },
  // Medial views hide the other hemisphere so the inner surface is visible.
  "medial-left": {
    label: "Inside, left half",
    direction: [1, 0, 0],
    hemis: ["left"],
  },
  "medial-right": {
    label: "Inside, right half",
    direction: [-1, 0, 0],
    hemis: ["right"],
  },
};
