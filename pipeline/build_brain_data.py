"""Build the static brain data used by lab.maellacour.com/brain.

Offline only: writes small binary arrays and a manifest to public/data/brain/.
Idempotent: running it twice gives byte-identical outputs (no timestamps).

    python build_brain_data.py          # build everything
    python build_brain_data.py --plots  # also write check plots to .cache/plots

File format: every .bin file is a raw little-endian typed array, one value per
vertex (or 3 per vertex / per face). manifest.json gives each file's dtype,
length and, for quantised arrays, how to decode them.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import urllib.request
from importlib.metadata import version
from pathlib import Path

import nibabel as nib
import numpy as np
import yaml
from nilearn import datasets, surface

PIPELINE_VERSION = "1"

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / "public" / "data" / "brain"
CACHE = ROOT / ".cache"
PLOTS = CACHE / "plots"

HEMIS = ("left", "right")
FS_HEMI = {"left": "lh", "right": "rh"}

# Yeo 2011 7-network parcellation on fsaverage5, from the CBIG repository
# (MIT). Pinned to a commit and checked by hash.
YEO_COMMIT = "634f676630929a71297852d01dd92a287103e861"
YEO_URL = (
    "https://raw.githubusercontent.com/ThomasYeoLab/CBIG/{commit}/"
    "stable_projects/brain_parcellation/Yeo2011_fcMRI_clustering/"
    "1000subjects_reference/Yeo_JNeurophysiol11_SplitLabels/fsaverage5/label/"
    "{hemi}.Yeo2011_7Networks_N1000.annot"
)
YEO_SHA256 = {
    "lh": "4d2ea20fa33afa722d35884d27b3577486d8d7e15520d7d23efdd84956139190",
    "rh": "53fa768b6c33a3bc8fb5b147d18049684514fcd07e2cbacceeca17cfc21d9e9b",
}
YEO_NETWORKS = [
    # Index in the .annot -> stable id used by the site.
    (1, "visual"),
    (2, "somatomotor"),
    (3, "dorsal-attention"),
    (4, "ventral-attention"),
    (5, "limbic"),
    (6, "frontoparietal"),
    (7, "default"),
]

# NeuroQuery pre-trained model (BSD-3-Clause), from the authors' data
# repository on GitHub (the OSF copy used by `fetch_neuroquery_model` was
# returning HTTP 500). Same model, pinned to a commit and checked by hash.
NEUROQUERY_COMMIT = "4580f86267fb7c14ac1f601e298cbed898d79f2d"
NEUROQUERY_URL = (
    "https://raw.githubusercontent.com/neuroquery/neuroquery_data/"
    "{commit}/neuroquery_model.zip"
)
NEUROQUERY_SHA256 = "74c9963496ce56302e7385f4573df3ead6a5721dd3043888e0532639738b3f6f"

# Activity maps: one fixed rule for every map, so maps can be compared.
#   z < Z_MIN          -> 0 (not shown)
#   Z_MIN <= z <= Z_MAX -> 1..255, linear
#   z > Z_MAX          -> 255
# Z_MIN = 3.1 is a common threshold for z-maps (p < 0.001, one-sided).
Z_MIN = 3.1
Z_MAX = 8.0

# Part of matplotlib's magma used for activation (dark purple -> pale yellow);
# the darkest end is skipped so weak activation still reads on a grey brain.
COLORMAP = ("magma", 0.25, 1.0)

# Camera presets the site can turn to (ids match src/lib/brain/views.ts):
# direction from the brain to the camera (RAS), and the hemispheres shown.
# The "medial" views hide the other hemisphere to look at the inner side.
CAMERA_VIEWS = {
    "left": ((-1, 0, 0), HEMIS),
    "right": ((1, 0, 0), HEMIS),
    "top": ((0, 0, 1), HEMIS),
    "bottom": ((0, 0, -1), HEMIS),
    "front": ((0, 1, 0), HEMIS),
    "back": ((0, -1, 0), HEMIS),
    "medial-left": ((1, 0, 0), ("left",)),
    "medial-right": ((-1, 0, 0), ("right",)),
}


# --------------------------------------------------------------------------
# Small helpers


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def download(url: str, dest: Path, expected_sha256: str | None) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if not dest.exists():
        print(f"  downloading {url}")
        with urllib.request.urlopen(url, timeout=900) as response:
            dest.write_bytes(response.read())
    digest = sha256(dest)
    if expected_sha256 is None:
        print(f"  sha256 {dest.name} = {digest} (not pinned yet)")
    elif digest != expected_sha256:
        raise SystemExit(f"Checksum mismatch for {dest}: {digest}")
    return dest


def write_array(rel_path: str, array: np.ndarray, dtype: str) -> dict:
    """Write a little-endian typed array and return its manifest entry."""
    data = np.ascontiguousarray(array, dtype=np.dtype(dtype).newbyteorder("<"))
    path = OUT / rel_path
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data.tobytes())
    return {"file": rel_path, "dtype": dtype, "length": int(data.size)}


def quantise_positions(coords: np.ndarray) -> tuple[np.ndarray, dict]:
    """Map xyz (mm) to uint16 per axis. Decode: min + q * (max - min) / 65535."""
    lo = coords.min(axis=0)
    hi = coords.max(axis=0)
    q = np.round((coords - lo) / (hi - lo) * 65535).astype(np.uint16)
    decoded = lo + q.astype(np.float64) * (hi - lo) / 65535
    err = float(np.abs(decoded - coords).max())
    return q.ravel(), {
        "min": [round(float(v), 6) for v in lo],
        "max": [round(float(v), 6) for v in hi],
        "maxErrorMm": round(err, 6),
    }


# --------------------------------------------------------------------------
# Mesh


def build_mesh(manifest: dict) -> dict:
    """Pial + inflated surfaces, shared faces, sulcal depth. Returns raw data."""
    fs = datasets.fetch_surf_fsaverage("fsaverage5", data_dir=str(CACHE))
    raw: dict = {"faces": {}, "pial": {}, "inflated": {}, "sulc": {}}

    for hemi in HEMIS:
        pial = surface.load_surf_mesh(fs[f"pial_{hemi}"])
        infl = surface.load_surf_mesh(fs[f"infl_{hemi}"])
        if not np.array_equal(pial.faces, infl.faces):
            raise SystemExit(f"{hemi}: pial and inflated faces differ")
        raw["faces"][hemi] = np.asarray(pial.faces)
        raw["pial"][hemi] = np.asarray(pial.coordinates, dtype=np.float64)
        raw["inflated"][hemi] = np.asarray(infl.coordinates, dtype=np.float64)
        raw["sulc"][hemi] = np.asarray(
            surface.load_surf_data(fs[f"sulc_{hemi}"]), dtype=np.float64
        )

    n_vertices = len(raw["pial"]["left"])
    if len(raw["pial"]["right"]) != n_vertices:
        raise SystemExit("Hemispheres have different vertex counts")
    if n_vertices > 65535:
        raise SystemExit("Too many vertices for uint16 face indices")

    mesh: dict = {"verticesPerHemi": n_vertices, "faces": {}, "surfaces": {}}

    # fsaverage hemispheres share the icosahedral topology; store faces once
    # when they match.
    if np.array_equal(raw["faces"]["left"], raw["faces"]["right"]):
        entry = write_array("mesh/faces.u16.bin", raw["faces"]["left"], "uint16")
        mesh["faces"] = {"left": entry, "right": entry}
    else:
        for hemi in HEMIS:
            mesh["faces"][hemi] = write_array(
                f"mesh/{hemi}.faces.u16.bin", raw["faces"][hemi], "uint16"
            )

    for surf in ("pial", "inflated"):
        mesh["surfaces"][surf] = {}
        for hemi in HEMIS:
            q, decode = quantise_positions(raw[surf][hemi])
            entry = write_array(f"mesh/{hemi}.{surf}.u16.bin", q, "uint16")
            mesh["surfaces"][surf][hemi] = {**entry, "components": 3, **decode}

    # Sulcal depth for the grey shading. Symmetric range shared by both hemis,
    # clipped at the 99th percentile of |sulc| so a few extremes don't flatten
    # the rest. Decode: -limit + q * 2 * limit / 255 (positive = sulcus).
    both = np.concatenate([raw["sulc"][h] for h in HEMIS])
    limit = float(np.percentile(np.abs(both), 99))
    mesh["sulc"] = {"limit": round(limit, 6)}
    for hemi in HEMIS:
        clipped = np.clip(raw["sulc"][hemi], -limit, limit)
        q = np.round((clipped + limit) / (2 * limit) * 255).astype(np.uint8)
        mesh["sulc"][hemi] = write_array(f"mesh/{hemi}.sulc.u8.bin", q, "uint8")

    manifest["mesh"] = mesh
    return raw


# --------------------------------------------------------------------------
# Atlases


def build_atlases(manifest: dict) -> dict:
    """Destrieux (fine anatomy), lobes (derived from Destrieux), Yeo 7."""
    atlases: dict = {}
    raw: dict = {}

    # Destrieux 2009, as distributed with FreeSurfer's fsaverage5.
    destrieux = datasets.fetch_atlas_surf_destrieux(data_dir=str(CACHE))
    keys = [
        label.decode() if isinstance(label, bytes) else str(label)
        for label in destrieux["labels"]
    ]
    destrieux_maps = {
        "left": np.asarray(destrieux["map_left"]),
        "right": np.asarray(destrieux["map_right"]),
    }
    if len(keys) > 255:
        raise SystemExit("Too many Destrieux labels for uint8")
    atlases["destrieux"] = {
        "labels": [{"index": i, "key": key} for i, key in enumerate(keys)],
        **{
            hemi: write_array(
                f"atlas/destrieux.{hemi}.u8.bin", destrieux_maps[hemi], "uint8"
            )
            for hemi in HEMIS
        },
    }
    raw["destrieux"] = (keys, destrieux_maps)

    # Lobes: a hand-written Destrieux label -> lobe table (lobes.yml).
    lobes_cfg = yaml.safe_load((ROOT / "lobes.yml").read_text())
    lobe_ids = [lobe["id"] for lobe in lobes_cfg["lobes"]]
    mapping: dict = lobes_cfg["destrieux"]
    missing = sorted(set(keys) - set(mapping))
    unknown = sorted(set(mapping) - set(keys))
    if missing or unknown:
        raise SystemExit(f"lobes.yml mismatch: missing={missing} unknown={unknown}")
    # 0 = no lobe (medial wall / unknown); lobes are 1-based.
    lut = np.array(
        [0 if mapping[k] is None else lobe_ids.index(mapping[k]) + 1 for k in keys],
        dtype=np.uint8,
    )
    atlases["lobes"] = {
        "labels": [{"index": 0, "key": None}]
        + [{"index": i + 1, "key": lid} for i, lid in enumerate(lobe_ids)],
        **{
            hemi: write_array(
                f"atlas/lobes.{hemi}.u8.bin", lut[destrieux_maps[hemi]], "uint8"
            )
            for hemi in HEMIS
        },
    }

    # Yeo 2011, 7 networks (1000-subject reference), CBIG surface labels.
    atlases["yeo7"] = {
        "labels": [{"index": 0, "key": None}]
        + [{"index": i, "key": key} for i, key in YEO_NETWORKS],
    }
    raw["yeo7"] = {}
    for hemi in HEMIS:
        fs_hemi = FS_HEMI[hemi]
        path = download(
            YEO_URL.format(commit=YEO_COMMIT, hemi=fs_hemi),
            CACHE / "yeo2011" / f"{fs_hemi}.Yeo2011_7Networks_N1000.annot",
            YEO_SHA256[fs_hemi],
        )
        labels, _ctab, _names = nib.freesurfer.read_annot(str(path))
        labels = np.where(labels < 0, 0, labels)
        if labels.max() > 7:
            raise SystemExit(f"Unexpected Yeo label {labels.max()}")
        raw["yeo7"][hemi] = labels
        atlases["yeo7"][hemi] = write_array(
            f"atlas/yeo7.{hemi}.u8.bin", labels, "uint8"
        )

    manifest["atlases"] = atlases
    raw["lobes"] = {h: lut[destrieux_maps[h]] for h in HEMIS}
    return raw


# --------------------------------------------------------------------------
# Activities (NeuroQuery)


def load_neuroquery():
    import zipfile

    from neuroquery import NeuroQueryModel

    archive = download(
        NEUROQUERY_URL.format(commit=NEUROQUERY_COMMIT),
        CACHE / "neuroquery" / "neuroquery_model.zip",
        NEUROQUERY_SHA256,
    )
    model_dir = CACHE / "neuroquery" / "neuroquery_model"
    if not model_dir.exists():
        with zipfile.ZipFile(archive) as z:
            for name in z.namelist():
                if name.startswith("/") or ".." in Path(name).parts:
                    raise SystemExit(f"Unsafe path in archive: {name}")
            z.extractall(model_dir.parent)
    return NeuroQueryModel.from_data_dir(str(model_dir))


def vertex_normals(mesh) -> np.ndarray:
    """Unit outward normal per vertex (area-weighted face normals)."""
    coords = np.asarray(mesh.coordinates, dtype=np.float64)
    faces = np.asarray(mesh.faces)
    a, b, c = (coords[faces[:, i]] for i in range(3))
    face_normals = np.cross(b - a, c - a)
    normals = np.zeros_like(coords)
    for i in range(3):
        np.add.at(normals, faces[:, i], face_normals)
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    # FreeSurfer faces wind so normals point out of the brain; fail loudly
    # if that ever changes, since view scoring depends on it.
    if np.mean(np.einsum("ij,ij->i", normals, coords - coords.mean(axis=0)) > 0) < 0.6:
        raise SystemExit("Vertex normals do not point outward")
    return normals


def view_visibility(meshes: dict, direction, hemis) -> dict:
    """How well a far-away camera sees each vertex, per shown hemisphere.

    A coarse depth buffer: surface points (vertices, edge midpoints, face
    centres) are dropped on a 2.5 mm grid facing the camera, keeping the
    nearest depth per cell. A vertex is seen if it is within 2.5 mm of that
    depth; it then counts by how directly its surface faces the camera.
    """
    cell = tolerance = 2.5
    d = np.asarray(direction, dtype=np.float64)
    d /= np.linalg.norm(d)
    helper = np.array([0.0, 0.0, 1.0]) if abs(d[2]) < 0.9 else np.array([0.0, 1.0, 0.0])
    u = np.cross(helper, d)
    u /= np.linalg.norm(u)
    v = np.cross(d, u)

    samples = []
    for hemi in hemis:
        coords = np.asarray(meshes[hemi].coordinates, dtype=np.float64)
        faces = np.asarray(meshes[hemi].faces)
        a, b, c = (coords[faces[:, i]] for i in range(3))
        samples += [coords, (a + b) / 2, (b + c) / 2, (c + a) / 2, (a + b + c) / 3]
    points = np.concatenate(samples)
    origin = np.array([(points @ u).min(), (points @ v).min()])

    def cells(xyz):
        ij = np.floor((np.stack([xyz @ u, xyz @ v], axis=1) - origin) / cell)
        return ij.astype(np.int64)

    ij = cells(points)
    shape = ij.max(axis=0) + 1
    nearest = np.full(shape, -np.inf)
    np.maximum.at(nearest, (ij[:, 0], ij[:, 1]), points @ d)

    out = {}
    for hemi in hemis:
        coords = np.asarray(meshes[hemi].coordinates, dtype=np.float64)
        ij = cells(coords)
        visible = coords @ d >= nearest[ij[:, 0], ij[:, 1]] - tolerance
        facing = np.clip(vertex_normals(meshes[hemi]) @ d, 0.0, None)
        out[hemi] = visible * facing
    return out


def encode_activation(z: np.ndarray) -> np.ndarray:
    z = np.nan_to_num(z, nan=0.0)
    t = np.clip((z - Z_MIN) / (Z_MAX - Z_MIN), 0.0, 1.0)
    return np.where(z >= Z_MIN, 1 + np.round(t * 254), 0).astype(np.uint8)


def colormap_stops(n: int = 32) -> list[str]:
    import matplotlib

    name, lo, hi = COLORMAP
    cmap = matplotlib.colormaps[name]
    return [
        matplotlib.colors.to_hex(cmap(lo + (hi - lo) * i / (n - 1)))
        for i in range(n)
    ]


def build_activities(manifest: dict, atlas_raw: dict) -> dict:
    """Project NeuroQuery maps of everyday activities onto fsaverage5."""
    cfg = yaml.safe_load((ROOT / "activities.yml").read_text())["activities"]
    fs = datasets.fetch_surf_fsaverage("fsaverage5", data_dir=str(CACHE))
    model = load_neuroquery()

    # Start from an empty folder so removed activities leave no stale files.
    for stale in (OUT / "activity").glob("*.bin"):
        stale.unlink()

    destrieux_keys, destrieux_maps = atlas_raw["destrieux"]
    not_cortex = {"Unknown", "Medial_wall"}
    non_cortex_ids = [destrieux_keys.index(k) for k in not_cortex]
    # The medial wall is the cut through the middle of the brain, not cortex.
    # Projection there picks up deep (subcortical) values, so it is masked.
    cortex = {h: ~np.isin(destrieux_maps[h], non_cortex_ids) for h in HEMIS}
    n_cortex = sum(int(cortex[h].sum()) for h in HEMIS)
    pial = {h: surface.load_surf_mesh(fs[f"pial_{h}"]) for h in HEMIS}
    # Per camera preset and hemisphere: how well the camera sees each vertex
    # of the folded brain (0 = hidden or facing away, 1 = facing the camera).
    seen = {view: view_visibility(pial, *spec) for view, spec in CAMERA_VIEWS.items()}
    lobe_of = yaml.safe_load((ROOT / "lobes.yml").read_text())["destrieux"]

    activities = []
    raw = {}
    for item in cfg:
        result = model(item["query"])
        img = result["brain_map"]

        # Sample the volume between the white and pial surfaces (nilearn's
        # depth sampling), one value per fsaverage5 vertex.
        z = {
            hemi: np.asarray(
                surface.vol_to_surf(
                    img, fs[f"pial_{hemi}"], inner_mesh=fs[f"white_{hemi}"]
                ),
                dtype=np.float64,
            )
            for hemi in HEMIS
        }
        for hemi in HEMIS:
            z[hemi][~cortex[hemi]] = 0.0
        q = {hemi: encode_activation(z[hemi]) for hemi in HEMIS}
        raw[item["id"]] = {"z": z, "q": q, "img": img}

        # Where the highlighted area falls: each region's share of the summed
        # activation (per vertex) across both hemispheres.
        weights = {h: q[h].astype(np.float64) / 255 for h in HEMIS}
        total = max(sum(w.sum() for w in weights.values()), 1e-9)
        regions = []
        for hemi in HEMIS:
            for index, key in enumerate(destrieux_keys):
                if key in not_cortex:
                    continue
                share = weights[hemi][destrieux_maps[hemi] == index].sum() / total
                regions.append({"hemi": hemi, "key": key, "share": share})
        regions.sort(key=lambda r: -r["share"])
        top = [
            {**r, "share": round(r["share"], 3)}
            for r in regions[:6]
            if r["share"] >= 0.03
        ]
        networks = []
        for index, key in YEO_NETWORKS:
            share = sum(
                weights[h][atlas_raw["yeo7"][h] == index].sum() for h in HEMIS
            ) / total
            networks.append({"key": key, "share": round(float(share), 3)})
        networks.sort(key=lambda n: -n["share"])

        # Best camera preset: the one that sees the most activation.
        view_scores = {
            view: sum(float((weights[h] * vis[h]).sum()) for h in vis)
            for view, vis in seen.items()
        }
        best_view = max(view_scores, key=view_scores.get)

        words = result["similar_words"]
        terms = [
            str(t) for t in words.index[words["weight_in_brain_map"] > 0][:8]
        ]
        recognised = [
            str(t) for t in words.index[words["weight_in_query"] > 0]
        ]

        shown = sum(int((q[h] > 0).sum()) for h in HEMIS)

        activities.append(
            {
                "id": item["id"],
                "query": item["query"],
                "recognisedTerms": recognised,
                "relatedTerms": terms,
                # Highest z on the cortex surface, and the share of cortex
                # vertices shown (z >= zMin).
                "peakZ": round(float(max(np.nanmax(z[h]) for h in HEMIS)), 2),
                "coverage": round(shown / n_cortex, 3),
                "topRegions": [
                    {
                        "hemi": r["hemi"],
                        "key": r["key"],
                        "lobe": lobe_of[r["key"]],
                        "share": float(r["share"]),
                    }
                    for r in top
                ],
                "networks": networks,
                "view": best_view,
                **{
                    hemi: write_array(
                        f"activity/{item['id']}.{hemi}.u8.bin", q[hemi], "uint8"
                    )
                    for hemi in HEMIS
                },
            }
        )
        print(
            f"  {item['id']:22s} peak z {activities[-1]['peakZ']:5.2f}"
            f"  coverage {activities[-1]['coverage']:.3f}"
            f"  view {best_view:12s}"
            f"  terms {', '.join(terms[:4])}"
        )

    doc = {
        "pipelineVersion": PIPELINE_VERSION,
        "space": "fsaverage5",
        "model": {
            "name": "NeuroQuery",
            "version": version("neuroquery"),
            "data": f"neuroquery/neuroquery_data@{NEUROQUERY_COMMIT}",
            "paper": "https://doi.org/10.7554/eLife.53385",
        },
        "projection": (
            "nilearn.surface.vol_to_surf, depth sampling between the white "
            "and pial fsaverage5 surfaces"
        ),
        "normalisation": {
            "zMin": Z_MIN,
            "zMax": Z_MAX,
            "rule": (
                "0 = z below zMin (not shown); 1..255 = z from zMin to zMax, "
                "linear; z above zMax = 255. Same rule for every map."
            ),
        },
        "colormap": {
            "name": COLORMAP[0],
            "range": [COLORMAP[1], COLORMAP[2]],
            "stops": colormap_stops(),
        },
        "activities": activities,
    }
    (OUT / "activities.json").write_text(json.dumps(doc, indent=2) + "\n")
    return raw


def plot_activities(manifest: dict, raw: dict) -> None:
    """Volume map (as NeuroQuery shows it) next to our surface version."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from nilearn import plotting

    out = PLOTS / "activities"
    out.mkdir(parents=True, exist_ok=True)
    fs = datasets.fetch_surf_fsaverage("fsaverage5", data_dir=str(CACHE))
    sulc = {
        h: np.fromfile(OUT / manifest["mesh"]["sulc"][h]["file"], dtype=np.uint8)
        .astype(float)
        for h in HEMIS
    }
    cmap = matplotlib.colors.ListedColormap(colormap_stops(256))
    for activity_id, data in raw.items():
        fig = plt.figure(figsize=(18, 4.2))
        ax = fig.add_axes((0.0, 0.0, 0.34, 1.0))
        plotting.plot_glass_brain(
            data["img"],
            threshold=Z_MIN,
            vmax=Z_MAX,
            display_mode="lzr",
            plot_abs=False,
            colorbar=True,
            axes=ax,
            figure=fig,
            title=f"{activity_id}: volume z-map, z >= {Z_MIN}",
        )
        i = 0
        for hemi in HEMIS:
            for view in ("lateral", "medial"):
                ax3d = fig.add_axes((0.36 + i * 0.16, 0.0, 0.16, 1.0), projection="3d")
                values = data["q"][hemi].astype(float)
                plotting.plot_surf_stat_map(
                    fs[f"infl_{hemi}"],
                    np.where(values > 0, values, np.nan),
                    hemi=hemi,
                    view=view,
                    bg_map=sulc[hemi],
                    cmap=cmap,
                    vmin=1,
                    vmax=255,
                    colorbar=False,
                    axes=ax3d,
                    figure=fig,
                )
                ax3d.set_title(f"{hemi} {view} (site data)")
                i += 1
        fig.savefig(out / f"{activity_id}.png", dpi=70)
        plt.close(fig)
    print(f"  activity plots written to {out}")


# --------------------------------------------------------------------------
# Checks


def size_report() -> None:
    files = sorted(p for p in OUT.rglob("*") if p.is_file())
    total = 0
    for path in files:
        size = path.stat().st_size
        total += size
        print(f"  {size / 1024:8.1f} KB  {path.relative_to(OUT)}")
    print(f"  {total / 1024:8.1f} KB  total")


def check_roundtrip(manifest: dict, mesh_raw: dict) -> None:
    """Read the written files back and compare with the source data."""
    mesh = manifest["mesh"]
    for surf in ("pial", "inflated"):
        for hemi in HEMIS:
            entry = mesh["surfaces"][surf][hemi]
            q = np.fromfile(OUT / entry["file"], dtype="<u2").reshape(-1, 3)
            lo, hi = np.array(entry["min"]), np.array(entry["max"])
            decoded = lo + q * (hi - lo) / 65535
            err = np.abs(decoded - mesh_raw[surf][hemi]).max()
            assert err < 0.01, f"{surf}/{hemi} decode error {err} mm"
    print("  positions decode within 0.01 mm")


def make_plots(manifest: dict, mesh_raw: dict, atlas_raw: dict) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from nilearn import plotting

    PLOTS.mkdir(parents=True, exist_ok=True)

    def decoded_mesh(surf: str, hemi: str):
        entry = manifest["mesh"]["surfaces"][surf][hemi]
        q = np.fromfile(OUT / entry["file"], dtype="<u2").reshape(-1, 3)
        lo, hi = np.array(entry["min"]), np.array(entry["max"])
        faces = np.fromfile(
            OUT / manifest["mesh"]["faces"][hemi]["file"], dtype="<u2"
        ).reshape(-1, 3)
        return (lo + q * (hi - lo) / 65535, faces.astype(np.int64))

    def read_u8(entry: dict) -> np.ndarray:
        return np.fromfile(OUT / entry["file"], dtype=np.uint8)

    sulc = {h: read_u8(manifest["mesh"]["sulc"][h]).astype(float) for h in HEMIS}
    layers = {
        "sulc": None,
        "lobes": {h: read_u8(manifest["atlases"]["lobes"][h]) for h in HEMIS},
        "yeo7": {h: read_u8(manifest["atlases"]["yeo7"][h]) for h in HEMIS},
        "destrieux": {
            h: read_u8(manifest["atlases"]["destrieux"][h]) for h in HEMIS
        },
    }

    for surf in ("pial", "inflated"):
        for name, data in layers.items():
            fig, axes = plt.subplots(
                1, 4, figsize=(16, 4), subplot_kw={"projection": "3d"}
            )
            i = 0
            for hemi in HEMIS:
                for view in ("lateral", "medial"):
                    kwargs = dict(
                        surf_mesh=decoded_mesh(surf, hemi),
                        hemi=hemi,
                        view=view,
                        bg_map=sulc[hemi],
                        axes=axes[i],
                        figure=fig,
                    )
                    if data is None:
                        # Show the sulcal depth itself (bg_map alone is mostly
                        # washed out by nilearn's lighting).
                        plotting.plot_surf(surf_map=sulc[hemi], cmap="Greys", **kwargs)
                    else:
                        plotting.plot_surf_roi(
                            roi_map=data[hemi].astype(int),
                            cmap="tab20" if name == "destrieux" else "tab10",
                            **kwargs,
                        )
                    axes[i].set_title(f"{hemi} {view}")
                    i += 1
            fig.suptitle(f"{name} on {surf}")
            fig.savefig(PLOTS / f"{surf}-{name}.png", dpi=80)
            plt.close(fig)
    print(f"  plots written to {PLOTS}")


# --------------------------------------------------------------------------


def make_images(manifest: dict, activity_raw: dict) -> None:
    """Static brain picture for the site: no-WebGL fallback, share images and
    the Lab index card. Left hemisphere, folded, with the music map."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from nilearn import plotting

    images = ROOT.parent / "public" / "images"
    images.mkdir(parents=True, exist_ok=True)
    fs = datasets.fetch_surf_fsaverage("fsaverage5", data_dir=str(CACHE))
    sulc = np.fromfile(
        OUT / manifest["mesh"]["sulc"]["left"]["file"], dtype=np.uint8
    ).astype(float)
    values = activity_raw["music"]["q"]["left"].astype(float)
    cmap = matplotlib.colors.ListedColormap(colormap_stops(256))

    fig = plt.figure(figsize=(8, 5.6))
    ax = fig.add_axes((0, 0, 1, 1), projection="3d")
    plotting.plot_surf_stat_map(
        fs["pial_left"],
        np.where(values > 0, values, np.nan),
        hemi="left",
        view="lateral",
        bg_map=sulc,
        cmap=cmap,
        vmin=1,
        vmax=255,
        colorbar=False,
        axes=ax,
        figure=fig,
    )
    ax.set_axis_off()
    # No version string in the PNG metadata, so the file is reproducible.
    fig.savefig(
        images / "brain-music.png",
        dpi=150,
        transparent=True,
        bbox_inches="tight",
        pad_inches=0,
        metadata={"Software": None},
    )
    plt.close(fig)

    # Crop the empty margin matplotlib leaves around 3D axes.
    from PIL import Image

    path = images / "brain-music.png"
    with Image.open(path) as im:
        left, top, right, bottom = im.getchannel("A").getbbox()
        pad = 12
        im.crop(
            (max(left - pad, 0), max(top - pad, 0), right + pad, bottom + pad)
        ).save(path, optimize=True)
    print(f"  image written to {path}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--plots", action="store_true", help="write check plots")
    parser.add_argument(
        "--skip-activities", action="store_true", help="mesh and atlases only"
    )
    args = parser.parse_args()

    OUT.mkdir(parents=True, exist_ok=True)
    manifest: dict = {
        "pipelineVersion": PIPELINE_VERSION,
        "space": "fsaverage5",
        "sources": {
            "nilearn": version("nilearn"),
            "nibabel": version("nibabel"),
            "neuroquery": version("neuroquery"),
            "yeo2011": f"ThomasYeoLab/CBIG@{YEO_COMMIT}",
        },
    }

    print("Mesh")
    mesh_raw = build_mesh(manifest)
    print("Atlases")
    atlas_raw = build_atlases(manifest)

    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")

    activity_raw = None
    if not args.skip_activities:
        print("Activities")
        activity_raw = build_activities(manifest, atlas_raw)
        print("Images")
        make_images(manifest, activity_raw)

    print("Checks")
    check_roundtrip(manifest, mesh_raw)
    size_report()
    if args.plots:
        make_plots(manifest, mesh_raw, atlas_raw)
        if activity_raw:
            plot_activities(manifest, activity_raw)


if __name__ == "__main__":
    main()
