# lab-experiments

Source of [lab.maellacour.com](https://lab.maellacour.com): interactive,
data-driven visualisations by Maël Lacour. A sibling of the portfolio at
[www.maellacour.com](https://www.maellacour.com).

First experiment: **Your brain, every day** (`/brain`), a 3D brain showing the
lobes, the Yeo 7 functional networks, and where published brain imaging studies
report activity for 14 everyday activities (maps from
[NeuroQuery](https://doi.org/10.7554/eLife.53385)).

## Stack

- Next.js 15 (App Router), TypeScript strict, Tailwind CSS v4, next-themes
- three.js with React Three Fiber, loaded only on experiment routes
- An offline Python pipeline that writes small static data files
- No backend: every page is prerendered and the data is static

## Run the site

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run format` | Prettier |

`next dev` and `next build` share the `.next/` folder. Stop the dev server
before building, or the dev server starts returning errors.

## Layout

```
src/app/            routes: / (index), /brain, Open Graph images, sitemap, robots
src/components/     layout (nav, footer) and brain/ (viewer, panel, card)
src/content/        all copy, as typed TypeScript (nav, index, brain texts)
src/lib/brain/      data loading, shader material, camera views
public/data/brain/  pipeline outputs (committed)
public/images/      static brain picture (pipeline output)
pipeline/           offline Python pipeline, see pipeline/README.md
sources/            provenance: registry, checksums, references, verify.py
```

## Content

Every text on the site lives in `src/content/`. The brain texts are in
`src/content/brain/*.json`: each factual text has an `id`, the `refs` it
relies on (keys of `sources/references.bib`) and a `status` (`needs-source`,
`needs-review` or `approved`). Only Maël sets `approved`; the review log is
`sources/REVIEW.md`. A production build fails if any text is `needs-source`.
Activity queries are in `pipeline/activities.yml`, and the lobe grouping in
`pipeline/lobes.yml`.

To add an experiment: add a route under `src/app/`, and a card in
`src/content/experiments.ts`.

## Brain data

The files in `public/data/brain/` are generated, small (under 1 MB in total)
and deterministic, so they are committed. Nothing Python runs on Vercel. To
regenerate them:

```bash
cd pipeline
python3 -m venv .venv
.venv/bin/pip install -r requirements.lock
.venv/bin/python build_brain_data.py --plots
```

Details, file formats and the normalisation rule: [pipeline/README.md](pipeline/README.md).
The brain data is for education only, not for clinical use.

## Sources and verification

[`sources/`](sources/README.md) is the single entry point for provenance:
where every source comes from (URL, version, licence, citation), the checksum
of every input file, how every shipped file was produced, and the publication
behind each sentence on the site. One command checks it all:

```bash
pip install -r sources/requirements.txt
python sources/verify.py
```

The same check runs on GitHub for every push and pull request. The site shows
the same information at `/brain/data`.

## Deployment

The site is a standard Next.js app on Vercel, served at `lab.maellacour.com`.
No environment variables are needed: the canonical origin is set in
`src/content/site.ts`.

### 1. Vercel project

1. In Vercel, **Add New → Project** and import `maellacour/lab-experiments`.
2. Keep the detected **Next.js** preset and the default build settings.
3. Set the **production branch** to `main` (Settings → Environments →
   Production). Other branches, like `develop`, get preview deployments.
4. Deploy, and check the `*.vercel.app` URL works.
5. **Analytics** tab → enable Web Analytics (the `<Analytics />` component is
   already in the layout).

### 2. Domain

1. In the Vercel project: Settings → **Domains** → add `lab.maellacour.com`.
2. Vercel shows the DNS record it expects: a `CNAME` for `lab` and its target.
   Use the exact target Vercel displays.
3. In Cloudflare, DNS for `maellacour.com`, add that record:

   | Type | Name | Target | Proxy status |
   |---|---|---|---|
   | CNAME | `lab` | the target shown by Vercel | **DNS only** (grey cloud) |

   Keep it DNS only. The orange-cloud proxy interfered with Vercel's SSL on
   the main domain before.
4. Back in Vercel, wait for the domain to show as valid and the certificate to
   be issued.

### 3. Redirects and indexing

- If you add a redirecting domain in Vercel (for example another hostname that
  should lead here), choose **308 Permanent**, not 307.
- Every page sets a canonical URL on `lab.maellacour.com`, so the
  `*.vercel.app` copies point search engines to the real address.
- `robots.txt` and `sitemap.xml` are generated (`src/app/robots.ts`,
  `src/app/sitemap.ts`).

### 4. After the first deployment

- Open `https://lab.maellacour.com/brain` on a phone and on a desktop.
- Run Lighthouse (mobile) on `/` and `/brain`. Targets: performance ≥ 85,
  LCP < 2.5 s.
- Check a shared link preview (the Open Graph image) for `/` and `/brain`.
- Merge the portfolio's `feature/lab-nav` branch, which adds the Lab link to
  the portfolio's navigation, once this site is live.

## Later ideas

Not built, kept for after v1:

- "A day in your brain": a 7am to 11pm timeline that plays through the day.
- Compare two activities; a myth quiz; links with the portfolio's Stroop and
  Go/No-Go demos.
- A Lab teaser on the portfolio's homepage.
- Sharing the theme choice across subdomains (a cookie on `.maellacour.com`).
- A finer brain mesh (fsaverage6), to compare side by side on a phone first.
- The nav and theme toggle are copied from the portfolio on purpose. A shared
  package only becomes worth it if the duplication starts to hurt.
