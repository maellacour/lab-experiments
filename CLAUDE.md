# CLAUDE.md — lab-experiments

Guidance for Claude Code working in this repository.

---

## Project

`lab.maellacour.com`: interactive, data-driven, educational visualisations by
Maël Lacour (Lead Engineer, XR & AI, Fondation Campus Biotech Geneva). A
sibling of the portfolio (`www.maellacour.com`, repo
`/home/eyp/Projects/portfolios/engineering-portfolio`), not a page inside it.

Each experiment is a polished, self-contained piece you would share on its own.
First experiment: **"Your brain, every day"** (`/brain`), a 3D brain with
anatomy, functional networks and NeuroQuery meta-analysis maps of everyday
activities.

- Web: Next.js 15 (App Router), TypeScript strict, Tailwind v4, next-themes,
  three.js + React Three Fiber (only on experiment routes).
- Data: an **offline** Python pipeline in `pipeline/` writes small static files
  to `public/data/`. No Python runs in production. No backend.
- One route per experiment, one card per experiment in
  `src/content/experiments.ts`.

---

## Behavioral Guidelines

> These guidelines bias toward caution over speed. For trivial tasks, use judgment.

### 1. Think Before Coding

- State assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them; don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- Before anything hard to undo (data format, renderer, file layout), state the
  trade-off.

### 2. Simplicity First

- No features beyond what was asked. No abstractions for single-use code.
- No state library unless React state/context is clearly not enough.
- No shared package or monorepo with the portfolio: components are copied on
  purpose. Revisit only if the duplication becomes painful.

### 3. Surgical Changes

- Touch only what you must. Match existing style.
- Remove what your change made unused; leave pre-existing dead code alone
  (mention it instead).

### 4. Git Commits

- Conventional Commits, one commit per logical step. No big-bang diffs.
- Never add a `Co-Authored-By` trailer.

### 5. Goal-Driven Execution

Define success criteria and verify them (build, lint, typecheck, visual check,
pipeline plots, Lighthouse) before calling something done.

---

## Audiences

1. Professional contacts (researchers, engineers), often on a phone. They
   should feel "this person knows the science and builds great software".
2. Friends and family, non-technical. Visuals and plain language, no jargon.

Mobile matters as much as desktop.

---

## Scientific honesty (non-negotiable)

- Activity maps are **meta-analytic** (NeuroQuery, Dockès et al., eLife 2020):
  where activity is *reported* for a concept across the literature. Not one
  person's brain, not "the music area".
- Going from activity to area is reverse inference; say so in plain words.
- fMRI shows relative differences: dark does not mean "switched off".
- Always show the source and the exact query text next to each map.
- One fixed, documented normalisation rule for every map. Never rescale a map
  on its own to make it look stronger.
- Never invent statistics or citations. Keep claims conservative.

---

## Content and copy

- All user-visible copy lives in `src/content/` (TypeScript, typed), ready for
  a later FR version. Components never hard-code copy.
- Brain texts are claims in `src/content/brain/*.json`: `id`, `text`, `refs`
  (keys of `sources/references.bib`), `status`. Set `needs-source` or
  `needs-review`, **never `approved`**: only Maël approves.
- Other drafted copy (`home.ts`, `experiments.ts`) has `reviewed: false` until
  Maël approves it.
- Copy rules (same as the portfolio): plain verbs, sentence case, active voice.
  No em dashes as sentence punctuation, no "not just X, but Y", no forced lists
  of three, no hollow connectors.

---

## Design

Same world as the portfolio: tokens in `src/app/globals.css` (palette derived
from `--accent-h: 316`), Bricolage Grotesque / Space Grotesk / Space Mono, the
`.bg-mesh` glow, the floating pill nav (`src/content/site.ts`), dark by default.
Experiments may go canvas-first and full-bleed.

- Hand-written Tailwind by default; restyle any primitive fully.
- Colour maps must be perceptually uniform and colour-blind safe
  (magma/inferno-like). No red/green coding.
- Quality floor: responsive to mobile, visible keyboard focus,
  `prefers-reduced-motion` respected, WCAG AA text contrast, a text
  alternative for anything shown only in the canvas, a no-WebGL2 fallback.
- Performance: three.js is lazy-loaded on experiment routes only; the index
  stays tiny. Target Lighthouse mobile ≥ 85 and LCP < 2.5 s on `/brain`.

---

## Data and licences

- Pipeline versions are pinned (`pipeline/requirements.lock`); the script is
  idempotent. Generated files in `public/data/` are committed.
- Provenance lives in `sources/` (see its README). **Never write a URL, DOI,
  version, licence, author, title, year or number from memory**: take it from
  something fetched or run in the session and record how. If it cannot be
  checked, write `UNVERIFIED` with the reason.
- References come from Crossref by DOI (`sources/fetch_references.py`); never
  type a citation by hand. `lock.json`, `derived.json`, `references.*` and the
  generated parts of `sources/README.md` are written by scripts only.
- Run `python sources/verify.py` before calling data or content work done.
- If a licence is unclear for something we ship, stop and ask Maël.

---

## Do not

- Modify the portfolio repo except in a dedicated branch/PR Maël asked for.
- Add analytics, tracking or third-party scripts beyond Vercel Analytics
  without asking.
- Hand-paint or tweak activation maps.
