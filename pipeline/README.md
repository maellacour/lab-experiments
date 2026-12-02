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

Downloads (fsaverage5 via nilearn, Destrieux, Yeo 2011, later the NeuroQuery
model) are cached in `pipeline/.cache/` (git-ignored). Check plots go to
`pipeline/.cache/plots/`.

Running it twice gives byte-identical files: no timestamps, fixed inputs
(Yeo files pinned to a commit and a SHA-256).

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

## Files

- `build_brain_data.py`: the pipeline.
- `lobes.yml`: hand-written Destrieux → lobe table (**needs review**).
- `requirements.txt`: direct dependencies. `requirements.lock`: full freeze.
