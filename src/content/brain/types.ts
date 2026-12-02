// A claim: one piece of text on the site that states a fact about the brain
// or about the data. The JSON files in this folder hold them; they are
// validated by sources/schema/claims.schema.json and checked by
// sources/verify.py.
//
// `refs` are keys of sources/references.bib. `status` is set by the drafter
// to needs-source or needs-review; only Maël sets `approved` (with
// reviewed_by and reviewed_on).
export type ClaimStatus = "needs-source" | "needs-review" | "approved";

export type Claim = {
  id: string;
  text: string;
  refs: string[];
  status: ClaimStatus;
  reviewed_by: string | null;
  reviewed_on: string | null;
  /** "method": describes this site's own processing, backed by `evidence`. */
  kind?: "method";
  /** Repository files that back a method claim. */
  evidence?: string[];
  /** For the reviewer: what the claim rests on, and what was not checked. */
  note?: string;
};
