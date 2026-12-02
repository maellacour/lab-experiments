# Brain data pipeline

Offline Python script that builds the static files in `public/data/brain/`.
Nothing here runs in production or on Vercel. The outputs are small and
deterministic, so they are committed.

## Run

```bash
cd pipeline
python3 -m venv .venv
.venv/bin/pip install -r requirements.lock   # exact versions
.venv/bin/python build_brain_data.py --plots
```

Inputs are the files listed in `sources/registry.yml`, nothing else. They are
downloaded to `pipeline/.cache/sources/` (git-ignored), or read from the
installed package for fsaverage5, and each one is checked against
`sources/lock.json`. A file whose sha256 differs is refused and nothing is
built from it. The first time a file is fetched, it is added to the lock.

Every output is recorded in `sources/derived.json`: its sha256, the step that
made it, its inputs, the config files read and the parameters (for an
activity map: the exact query, the model version, the threshold). See
[`sources/README.md`](../sources/README.md) for how to verify all of it.

Running it twice gives byte-identical outputs: no timestamps, locked inputs.
To get a clean record, commit changes to `pipeline/` before the final run:
`derived.json` notes the commit of the pipeline code and whether it had
uncommitted changes. Check plots go to `pipeline/.cache/plots/`.

To upgrade a dependency, edit `requirements.txt`, reinstall, then
`pip freeze > requirements.lock`, rebuild and compare the plots.

## Outputs

All `.bin` files are raw little-endian typed arrays. `manifest.json` lists
every file with its dtype, length and how to decode it.

| File | Content |
|---|---|
| `mesh/faces.u16.bin` | Triangles (3 × uint16 vertex indices), shared by both hemispheres and both surfaces |
| `mesh/{left,right}.{pial,inflated}.u16.bin` | Vertex positions, 3 × uint16. Decode per axis: `min + q * (max - min) / 65535` (mm) |
| `mesh/{left,right}.sulc.u8.bin` | Sulcal depth. Decode: `-limit + q * 2 * limit / 255` (positive = in a sulcus) |
| `atlas/destrieux.{hemi}.u8.bin` | Destrieux label index per vertex |
| `atlas/lobes.{hemi}.u8.bin` | Lobe per vertex (0 = none), from `lobes.yml` |
| `atlas/yeo7.{hemi}.u8.bin` | Yeo 7-network index per vertex (0 = none) |
| `activity/{id}.{hemi}.u8.bin` | Activation per vertex for one activity (see below) |
| `activities.json` | Per activity: exact query, terms NeuroQuery used, top regions, network shares, files; plus the normalisation rule and colour map |

## Activity maps

For each entry in `activities.yml`:

1. The query text goes to the NeuroQuery pre-trained model, which returns a
   z-map (a volume in MNI space).
2. `nilearn.surface.vol_to_surf` samples it on fsaverage5, between the white
   and pial surfaces (depth sampling).
3. Medial-wall vertices (Destrieux "Medial_wall" / "Unknown") are set to 0:
   they are not cortex, and projection there picks up deep, subcortical values.
4. One rule for every map: z below 3.1 is not shown (0); z from 3.1 to 8 maps
   linearly to 1..255; z above 8 is 255. Only positive values are kept.
5. Top regions: each Destrieux region's share of the summed activation over
   both hemispheres (per vertex). Network shares: the same, per Yeo network.
6. Best view: for each camera preset of the site (left, right, top, underside,
   front, back, inside left, inside right), a coarse depth buffer finds which
   vertices of the folded brain the camera can see. The preset that sees the
   most activation is exported as `view`.

Check plots in `.cache/plots/activities/` show NeuroQuery's volume map (glass
brain) next to the surface data the site uses.

## Files

- `build_brain_data.py`: the pipeline.
- `provenance.py`: fetches and checks inputs, records outputs.
- `lobes.yml`: hand-written Destrieux → lobe table (**needs review**).
- `activities.yml`: activity id → NeuroQuery query text (**needs review**).
- `requirements.txt`: direct dependencies. `requirements.lock`: full freeze.
