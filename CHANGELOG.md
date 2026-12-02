# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-02

### Added

- The Lab: a site for interactive, data-driven visualisations at
  `lab.maellacour.com`, with the portfolio's design (colours, fonts, background
  glow, theme toggle) and the shared pill navigation, where Lab is the current
  section.
- An index page listing the experiments, one card each.
- **Your brain, every day** (`/brain`), the first experiment: a 3D brain you can
  turn, zoom, view from preset angles and switch between folded and inflated.
- Activities: maps for 14 everyday activities (reading, listening to music,
  recognising a face and others), computed with the NeuroQuery model from
  published brain imaging studies. Each one shows its exact query, the terms
  the model used, the regions and networks it falls in, and a colour scale that
  is the same for every map.
- Autoplay through the activities, with play, pause, previous and next. The
  brain turns to the view that shows the most of each map.
- A "Now showing" card on the brain with the current activity, its query and
  the colour scale, and a side panel that can be hidden.
- Anatomy: the lobes (with the insula and the cingulate cortex) and the seven
  Yeo 2011 networks, with a short text and sources for each. Hovering names a
  region; clicking selects it.
- "How to read these maps": what a meta-analytic map is, reverse inference, why
  grey does not mean switched off, and what the surface leaves out.
- "About the data" (`/brain/data`): every source with its licence and citation,
  how the maps are made, the exact queries, and how to check it all.
- A "Sources" list under each text, with the publications it relies on.
- Accessibility and fallbacks: everything reachable by keyboard, a text
  alternative for every map, reduced motion respected, and a static picture
  when WebGL2 is not available.
- Sharing and search: Open Graph images, a sitemap, `robots.txt`, and canonical
  URLs on `lab.maellacour.com`.
- An offline Python pipeline (`pipeline/`) that builds the brain data: the
  fsaverage5 surfaces, the Destrieux, lobes and Yeo layers, the activity maps
  and a static picture. Versions are pinned and the outputs are byte-identical
  from one run to the next.
- Provenance (`sources/`): a registry of the 7 external sources with their
  licences, a checksum lock for every input file, the recipe of each of the 44
  shipped files, a bibliography of 41 references fetched from Crossref by DOI,
  and `verify.py`, which checks all of it and runs on GitHub for every push and
  pull request.
- Project documentation: `README.md` (running the site and the pipeline,
  deploying on Vercel with Cloudflare DNS), `CREDITS.md` and `CLAUDE.md`.

### Known limits

- The texts on the brain page are drafted from the cited publications and
  await review: all 45 are marked `needs-review`, none is approved yet. The
  status is shown on `/brain/data` and tracked in `sources/REVIEW.md`.

[Unreleased]: https://github.com/maellacour/lab-experiments/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/maellacour/lab-experiments/releases/tag/v1.0.0
