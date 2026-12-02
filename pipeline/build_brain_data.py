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


# --------------------------------------------------------------------------
# Small helpers


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def download(url: str, dest: Path, expected_sha256: str | None) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if not dest.exists():
        print(f"  downloading {url}")
        with urllib.request.urlopen(url, timeout=120) as response:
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


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--plots", action="store_true", help="write check plots")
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

    print("Checks")
    check_roundtrip(manifest, mesh_raw)
    size_report()
    if args.plots:
        make_plots(manifest, mesh_raw, atlas_raw)


if __name__ == "__main__":
    main()
