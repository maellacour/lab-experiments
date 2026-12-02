# Human review log

What a person has checked, when, and the verdict. The drafting was done by an
AI assistant (Claude); only Maël Lacour approves.

A text becomes `approved` in `src/content/brain/*.json` when Maël has read it
against its references: set `"status": "approved"`, `"reviewed_by"` and
`"reviewed_on"` there, and add a line here.

## How to review a text

1. Open the file in `src/content/brain/` and find the entry by its `id`.
2. Read `text`, then `note` (what the drafter relied on and did not check).
3. Open each reference (`python sources/fetch_references.py abstract <doi>`
   prints the abstract; the DOIs are in `references.bib`).
4. If the text is right and supported: set it to `approved`. If not: edit the
   text, change the refs, or set `needs-source`.
5. Run `python sources/verify.py`.

The drafter read the **abstract** of every cited paper, not the full text.
The `examples` lists under the lobes and networks are everyday illustrations
written by the drafter; they come from no reference and are reviewed with
their entry.

## Log

| Date | Reviewer | What | Verdict |
|---|---|---|---|
| | | | |

Nothing has been reviewed by a human yet.

## Open questions for the reviewer

See the verification report in the pull request or commit that added this
folder, and the `notes` fields in `registry.yml`.
