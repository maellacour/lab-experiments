import data from "../../../sources/references.json";

// Publications cited on the site. sources/references.json is written by
// sources/fetch_references.py from Crossref records; nothing here is typed by
// hand.

export type Reference = {
  key: string;
  type: string;
  title: string;
  authors: { family: string; given: string }[];
  year: number | null;
  container: string;
  volume: string;
  issue: string;
  pages: string;
  publisher: string;
  doi: string;
  url: string;
};

export const references: Record<string, Reference> = Object.fromEntries(
  (data.references as Reference[]).map((r) => [r.key, r]),
);

/** "Dockès et al." style author list, from the Crossref family names. */
export function authorsShort(reference: Reference) {
  const names = reference.authors.map((a) => a.family);
  if (names.length === 0) return "";
  if (names.length <= 2) return names.join(" and ");
  return `${names[0]} et al.`;
}
