"""Build the static brain data used by lab.maellacour.com/brain.

Offline only: writes small binary arrays and a manifest to public/data/brain/.
Idempotent: running it twice gives byte-identical outputs (no timestamps).

    python build_brain_data.py          # build everything
    python build_brain_data.py --plots  # also write check plots to .cache/plots

Provenance: every input is listed in sources/registry.yml and checked against
sources/lock.json before use; every output is recorded in sources/derived.json
(see provenance.py). A file that does not match the lock is refused.

File format: every .bin file is a raw little-endian typed array, one value per
vertex (or 3 per vertex / per face). manifest.json gives each file's dtype,
length and, for quantised arrays, how to decode them.
"""

from __future__ import annotations

import argparse
import json
import sys
from importlib.metadata import version
from pathlib import Path

import nibabel as nib
import numpy as np
import yaml
from nilearn import surface

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))  # found even when Python runs isolated (-I)

from provenance import Derived, Sources  # noqa: E402

PIPELINE_VERSION = "2"

# Set in main(): where outputs go, where downloads are cached, and the
# provenance recorders.
OUT_ROOT = ROOT.parent
OUT = OUT_ROOT / "public" / "data" / "brain"
IMAGES = OUT_ROOT / "public" / "images"
CACHE = ROOT / ".cache"
PLOTS = CACHE / "plots"
SOURCES: Sources
DERIVED: Derived

HEMIS = ("left", "right")
FS_HEMI = {"left": "lh", "right": "rh"}

# Yeo 2011 network order, from CBIG's 7NetworksOrderedNames.csv (1 Visual,
# 2 Somatomotor, 3 Dorsal Attention, 4 Salience / Ventral Attention, 5 Limbic,
# 6 Control, 7 Default).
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

# Activity maps: one fixed rule for every map, so maps can be compared.
#   z < Z_MIN          -> 0 (not shown)
#   Z_MIN <= z <= Z_MAX -> 1..255, linear
#   z > Z_MAX          -> 255
# Z_MIN = 3.1: the one-sided tail probability of a standard normal above 3.1
# is 0.00097 (scipy.stats.norm.sf(3.1)), just under 0.001.
Z_MIN = 3.1
Z_MAX = 8.0

# Part of matplotlib's magma used for activation (dark purple -> pale yellow);
# the darkest end is skipped so weak activation still reads on a grey brain.
COLORMAP = ("magma", 0.25, 1.0)

PROJECTION = (
    "nilearn.surface.vol_to_surf, depth sampling between the white and pial "
    "fsaverage5 surfaces"
)
ENCODING_RULE = (
    "0 = z below zMin (not shown); 1..255 = z from zMin to zMax, linear; "
    "z above zMax = 255. Same rule for every map."
)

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


def fsaverage() -> dict[str, str]:
    """Paths of the fsaverage5 files, checked against the lock."""
    return {
        f"{kind}_{hemi}": str(SOURCES.path("fsaverage5", f"{kind}_{hemi}.gii.gz"))
        for kind in ("pial", "infl", "white", "sulc")
        for hemi in HEMIS
    }


def fs_id(kind: str, hemi: str) -> str:
    return f"fsaverage5/{kind}_{hemi}.gii.gz"


def annot_id(source: str, hemi: str) -> str:
    stem = "aparc.a2009s" if source == "destrieux-2009" else "Yeo2011_7Networks_N1000"
    return f"{source}/{FS_HEMI[hemi]}.{stem}.annot"


def write_array(
    rel_path: str,
    array: np.ndarray,
    dtype: str,
    step: str,
    inputs: list[str],
    params: dict | None = None,
    config: list[str] | None = None,
) -> dict:
    """Write a little-endian typed array, record how it was made, and return
    its manifest entry."""
    data = np.ascontiguousarray(array, dtype=np.dtype(dtype).newbyteorder("<"))
    path = OUT / rel_path
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data.tobytes())
    DERIVED.record(path, step, inputs, {"dtype": dtype, **(params or {})}, config)
    return {"file": rel_path, "dtype": dtype, "length": int(data.size)}


def write_json(rel_path: str, document: dict, step: str, inputs, config=None) -> None:
    path = OUT / rel_path
    path.write_text(json.dumps(document, indent=2) + "\n")
    DERIVED.record(path, step, inputs, {}, config)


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
    fs = fsaverage()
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
        entry = write_array(
            "mesh/faces.u16.bin",
            raw["faces"]["left"],
            "uint16",
            "mesh-faces",
            [fs_id(k, h) for k in ("pial", "infl") for h in HEMIS],
            {"note": "triangles, identical for both hemispheres and surfaces"},
        )
        mesh["faces"] = {"left": entry, "right": entry}
    else:
        for hemi in HEMIS:
            mesh["faces"][hemi] = write_array(
                f"mesh/{hemi}.faces.u16.bin",
                raw["faces"][hemi],
                "uint16",
                "mesh-faces",
                [fs_id("pial", hemi), fs_id("infl", hemi)],
            )

    for surf in ("pial", "inflated"):
        mesh["surfaces"][surf] = {}
        for hemi in HEMIS:
            q, decode = quantise_positions(raw[surf][hemi])
            entry = write_array(
                f"mesh/{hemi}.{surf}.u16.bin",
                q,
                "uint16",
                "mesh-positions",
                [fs_id("infl" if surf == "inflated" else "pial", hemi)],
                {"quantisation": "per axis, min + q * (max - min) / 65535", **decode},
            )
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
        mesh["sulc"][hemi] = write_array(
            f"mesh/{hemi}.sulc.u8.bin",
            q,
            "uint8",
            "mesh-sulcal-depth",
            # The clipping limit is computed over both hemispheres.
            [fs_id("sulc", h) for h in HEMIS],
            {
                "quantisation": "-limit + q * 2 * limit / 255",
                "limit": round(limit, 6),
                "limit_rule": "99th percentile of |sulc| over both hemispheres",
            },
        )

    manifest["mesh"] = mesh
    return raw


# --------------------------------------------------------------------------
# Atlases


def build_atlases(manifest: dict) -> dict:
    """Destrieux (fine anatomy), lobes (derived from Destrieux), Yeo 7."""
    atlases: dict = {}
    raw: dict = {}

    # Destrieux 2009, as distributed with FreeSurfer's fsaverage5.
    annots = {
        hemi: nib.freesurfer.read_annot(
            str(SOURCES.path("destrieux-2009", f"{FS_HEMI[hemi]}.aparc.a2009s.annot"))
        )
        for hemi in HEMIS
    }
    keys = [name.decode("utf-8") for name in annots["left"][2]]
    if [name.decode("utf-8") for name in annots["right"][2]] != keys:
        raise SystemExit("Destrieux label names differ between hemispheres")
    destrieux_maps = {hemi: np.asarray(annots[hemi][0]) for hemi in HEMIS}
    if len(keys) > 255:
        raise SystemExit("Too many Destrieux labels for uint8")
    atlases["destrieux"] = {
        "labels": [{"index": i, "key": key} for i, key in enumerate(keys)],
        **{
            hemi: write_array(
                f"atlas/destrieux.{hemi}.u8.bin",
                destrieux_maps[hemi],
                "uint8",
                "atlas-destrieux",
                [annot_id("destrieux-2009", hemi)],
                {"values": "label index, as stored in the annotation file"},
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
                f"atlas/lobes.{hemi}.u8.bin",
                lut[destrieux_maps[hemi]],
                "uint8",
                "atlas-lobes",
                [annot_id("destrieux-2009", hemi)],
                {"values": "0 = none, then 1-based index into lobes.yml `lobes`"},
                ["pipeline/lobes.yml"],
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
        path = SOURCES.path(
            "yeo2011-7networks", f"{fs_hemi}.Yeo2011_7Networks_N1000.annot"
        )
        labels, _ctab, _names = nib.freesurfer.read_annot(str(path))
        labels = np.where(labels < 0, 0, labels)
        if labels.max() > 7:
            raise SystemExit(f"Unexpected Yeo label {labels.max()}")
        raw["yeo7"][hemi] = labels
        atlases["yeo7"][hemi] = write_array(
            f"atlas/yeo7.{hemi}.u8.bin",
            labels,
            "uint8",
            "atlas-yeo7",
            [annot_id("yeo2011-7networks", hemi)],
            {"values": "0 = none, 1..7 = network order of the annotation file"},
        )

    manifest["atlases"] = atlases
    raw["lobes"] = {h: lut[destrieux_maps[h]] for h in HEMIS}
    return raw


# --------------------------------------------------------------------------
# Activities (NeuroQuery)


MODEL_ID = "neuroquery-model/neuroquery_model.zip"


def load_neuroquery():
    """The pre-trained model and the number of studies it was trained on."""
    import zipfile

    from neuroquery import NeuroQueryModel

    SOURCES.package_version("neuroquery")
    archive = SOURCES.path("neuroquery-model", "neuroquery_model.zip")
    model_dir = archive.parent / "neuroquery_model"
    if not model_dir.exists():
        with zipfile.ZipFile(archive) as z:
            for name in z.namelist():
                if name.startswith("/") or ".." in Path(name).parts:
                    raise SystemExit(f"Unsafe path in archive: {name}")
            z.extractall(model_dir.parent)
    # One line per study of the training corpus, plus a header.
    with open(model_dir / "corpus_metadata.csv", newline="") as handle:
        import csv

        n_studies = sum(1 for _ in csv.reader(handle)) - 1
    return NeuroQueryModel.from_data_dir(str(model_dir)), n_studies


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
    fs = fsaverage()
    model, n_studies = load_neuroquery()
    SOURCES.package_version("nilearn")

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
                        f"activity/{item['id']}.{hemi}.u8.bin",
                        q[hemi],
                        "uint8",
                        "activity-map",
                        [
                            MODEL_ID,
                            fs_id("pial", hemi),
                            fs_id("white", hemi),
                            annot_id("destrieux-2009", hemi),
                        ],
                        {
                            "activity": item["id"],
                            "query": item["query"],
                            "model": f"neuroquery {version('neuroquery')}",
                            "projection": PROJECTION,
                            "mask": "Destrieux Unknown and Medial_wall set to 0",
                            "z_min": Z_MIN,
                            "z_max": Z_MAX,
                            "encoding": ENCODING_RULE,
                        },
                        ["pipeline/activities.yml"],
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
            "data": SOURCES.registry["neuroquery-model"]["version"],
            # Counted from corpus_metadata.csv inside the model archive.
            "corpusStudies": n_studies,
        },
        "projection": PROJECTION,
        "normalisation": {"zMin": Z_MIN, "zMax": Z_MAX, "rule": ENCODING_RULE},
        "colormap": {
            "name": COLORMAP[0],
            "range": [COLORMAP[1], COLORMAP[2]],
            "stops": colormap_stops(),
        },
        "activities": activities,
    }
    write_json(
        "activities.json",
        doc,
        "activity-summary",
        [MODEL_ID]
        + [fs_id(k, h) for k in ("pial", "white") for h in HEMIS]
        + [annot_id(a, h) for a in ("destrieux-2009", "yeo2011-7networks") for h in HEMIS],
        ["pipeline/activities.yml", "pipeline/lobes.yml"],
    )
    return raw


def plot_activities(manifest: dict, raw: dict) -> None:
    """Volume map (as NeuroQuery shows it) next to our surface version."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from nilearn import plotting

    out = PLOTS / "activities"
    out.mkdir(parents=True, exist_ok=True)
    fs = fsaverage()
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

    images = IMAGES
    images.mkdir(parents=True, exist_ok=True)
    fs = fsaverage()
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
    DERIVED.record(
        path,
        "static-image",
        [
            MODEL_ID,
            fs_id("pial", "left"),
            fs_id("white", "left"),
            fs_id("sulc", "left"),
            fs_id("sulc", "right"),
            annot_id("destrieux-2009", "left"),
        ],
        {
            "activity": "music",
            "view": "left hemisphere, lateral, folded surface",
            "renderer": f"nilearn plot_surf_stat_map, matplotlib {version('matplotlib')}",
        },
        ["pipeline/activities.yml"],
    )
    print(f"  image written to {path}")


def main() -> None:
    global OUT_ROOT, OUT, IMAGES, CACHE, PLOTS, SOURCES, DERIVED

    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--plots", action="store_true", help="write check plots")
    parser.add_argument(
        "--out-root",
        type=Path,
        default=OUT_ROOT,
        help="folder that receives public/ (default: the repository)",
    )
    parser.add_argument(
        "--cache", type=Path, default=CACHE, help="download cache folder"
    )
    parser.add_argument(
        "--derived",
        type=Path,
        default=ROOT.parent / "sources" / "derived.json",
        help="where to write the record of outputs",
    )
    parser.add_argument(
        "--frozen",
        action="store_true",
        help="refuse any input that is not already in sources/lock.json",
    )
    args = parser.parse_args()

    OUT_ROOT = args.out_root.resolve()
    OUT = OUT_ROOT / "public" / "data" / "brain"
    IMAGES = OUT_ROOT / "public" / "images"
    CACHE = args.cache.resolve()
    PLOTS = CACHE / "plots"
    SOURCES = Sources(CACHE, frozen=args.frozen)
    DERIVED = Derived(OUT_ROOT)

    OUT.mkdir(parents=True, exist_ok=True)
    manifest: dict = {
        "pipelineVersion": PIPELINE_VERSION,
        "space": "fsaverage5",
        "sources": {
            "nilearn": SOURCES.package_version("nilearn"),
            "nibabel": version("nibabel"),
            "neuroquery": SOURCES.package_version("neuroquery"),
            "yeo2011": SOURCES.registry["yeo2011-7networks"]["version"],
        },
    }

    print("Mesh")
    mesh_raw = build_mesh(manifest)
    print("Atlases")
    atlas_raw = build_atlases(manifest)

    write_json(
        "manifest.json",
        manifest,
        "manifest",
        [fs_id(k, h) for k in ("pial", "infl", "sulc") for h in HEMIS]
        + [annot_id(a, h) for a in ("destrieux-2009", "yeo2011-7networks") for h in HEMIS],
        ["pipeline/lobes.yml"],
    )

    print("Activities")
    activity_raw = build_activities(manifest, atlas_raw)
    print("Images")
    make_images(manifest, activity_raw)

    SOURCES.save()
    DERIVED.save(
        args.derived,
        {
            "pipeline_version": PIPELINE_VERSION,
            "space": "fsaverage5",
            "model": {
                "source_id": "neuroquery-model",
                "package": f"neuroquery {version('neuroquery')}",
            },
        },
    )

    print("Checks")
    check_roundtrip(manifest, mesh_raw)
    size_report()
    if args.plots:
        make_plots(manifest, mesh_raw, atlas_raw)
        plot_activities(manifest, activity_raw)


if __name__ == "__main__":
    main()
