# Credits and licences

## Brain data

Every dataset, model, mesh and atlas behind `/brain` is listed, with its exact
version, licence, citation and checksums, in [`sources/`](sources/README.md).
That folder is the reference; nothing is repeated here so the two cannot
drift apart. The same information is on the site at
[lab.maellacour.com/brain/data](https://lab.maellacour.com/brain/data).

The brain data in `public/data/brain/` and `public/images/` is **derived**
from those sources (converted to raw arrays and quantised). It is for
education only and **not for clinical use**. Licence texts that must travel
with the data are in [`sources/LICENSES/`](sources/LICENSES/).

## Web stack

Licences as declared in each package's `package.json` (read from the
installed packages on 2026-12-02).

| Package | Licence |
|---|---|
| next, react, react-dom | MIT |
| tailwindcss, tailwind-merge, clsx | MIT |
| next-themes | MIT |
| three, @react-three/fiber, @react-three/drei | MIT |
| @vercel/analytics | MIT |
| lucide-react | ISC |
| yaml | ISC |
| class-variance-authority | Apache-2.0 |

## Fonts

Bricolage Grotesque, Space Grotesk and Space Mono, served by `next/font`.
Each is marked `license: "OFL"` (SIL Open Font License) in its `METADATA.pb`
in the `google/fonts` repository (read on 2026-12-02).
