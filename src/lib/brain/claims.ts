import activityTexts from "@/content/brain/activity-texts.json";
import dataSteps from "@/content/brain/data-steps.json";
import explainer from "@/content/brain/explainer.json";
import lobes from "@/content/brain/lobes.json";
import networks from "@/content/brain/networks.json";
import regionNames from "@/content/brain/region-names.json";
import type { Claim } from "@/content/brain/types";

// Every claim shown on /brain, collected from the content files. Anything in
// those files with an id, a text and a status is a claim.

function collect(value: unknown, found: Claim[]) {
  if (Array.isArray(value)) {
    value.forEach((item) => collect(item, found));
  } else if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if ("id" in record && "text" in record && "status" in record) {
      found.push(record as unknown as Claim);
    }
    Object.values(record).forEach((item) => collect(item, found));
  }
}

export const allClaims: Claim[] = [];
for (const file of [
  activityTexts,
  dataSteps,
  explainer,
  lobes,
  networks,
  regionNames,
]) {
  collect(file, allClaims);
}

// A text without a source must not ship: fail the production build.
// (sources/verify.py --strict runs the same check, and more, in CI.)
const unsourced = allClaims.filter((c) => c.status === "needs-source");
if (process.env.NODE_ENV === "production" && unsourced.length > 0) {
  throw new Error(
    `Content without a source cannot ship: ${unsourced.map((c) => c.id).join(", ")}`,
  );
}
