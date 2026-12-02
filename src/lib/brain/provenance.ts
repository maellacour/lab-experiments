import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

// Server-only: reads the provenance files of the repository at build time,
// for /brain/data. Nothing here reaches the browser bundle.

export type RegistrySource = {
  id: string;
  name: string;
  kind: string;
  publisher: string;
  homepage: string;
  version: string;
  licence: {
    spdx: string;
    as_stated: string;
    text_file: string;
    redistribution_allowed: boolean | "UNVERIFIED";
    attribution_required: boolean | "UNVERIFIED";
  };
  citation_keys: string[];
  used_for: string;
  redistributed: boolean;
};

type Derived = {
  built_from: { commit: string | null; dirty: boolean };
  environment: { python: string; packages: Record<string, string> };
  files: { path: string }[];
};

type ActivitiesFile = {
  model: { name: string; version: string; data: string; corpusStudies: number };
  normalisation: { zMin: number; zMax: number };
  activities: { id: string; query: string }[];
};

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

export function loadProvenance() {
  return {
    registry: parse(read("sources/registry.yml")) as RegistrySource[],
    derived: JSON.parse(read("sources/derived.json")) as Derived,
    lockedFiles: (JSON.parse(read("sources/lock.json")) as { files: unknown[] })
      .files.length,
    activities: JSON.parse(
      read("public/data/brain/activities.json"),
    ) as ActivitiesFile,
  };
}
