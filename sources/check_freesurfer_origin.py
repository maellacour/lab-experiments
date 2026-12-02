"""Compare the fsaverage5 files we use with FreeSurfer's own fsaverage5.

The surfaces come to us as GIfTI files inside nilearn, and the Destrieux
labels from NITRC. This script checks them against the archive FreeSurfer
itself distributes, to confirm they are the same data.

    python sources/check_freesurfer_origin.py /path/to/fsaverage5.tar.gz

The archive is `distribution/average/fsaverage5.tar.gz` of the FreeSurfer
repository (https://github.com/freesurfer/freesurfer), stored with git-annex.
Its annex key gives the expected size and sha256, which this script checks
first:

    SHA256E-s72198617--d36756e40c53e920749ee19314c35f90b37a32e74e96d1aedb46ed273a7c7020.tar.gz

On 2026-12-02 it was downloaded from FreeSurfer's annex at
https://surfer.nmr.mgh.harvard.edu/pub/dist/freesurfer/repo/annex.git/annex/objects/059/dcd/<key>/<key>
(with <key> the annex key above).

Needs the pipeline environment (nibabel, numpy). Members are read from the
archive in memory; nothing is extracted to disk.
"""

from __future__ import annotations

import hashlib
import io
import json
import sys
import tarfile
import tempfile
from pathlib import Path

import nibabel as nib
import numpy as np

HERE = Path(__file__).resolve().parent
EXPECTED_SHA256 = "d36756e40c53e920749ee19314c35f90b37a32e74e96d1aedb46ed273a7c7020"
EXPECTED_BYTES = 72198617
HEMIS = {"left": "lh", "right": "rh"}


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def member(archive: tarfile.TarFile, name: str) -> bytes:
    return archive.extractfile(archive.getmember(name)).read()


def read_freesurfer(data: bytes, reader):
    # nibabel's FreeSurfer readers want a file path.
    with tempfile.NamedTemporaryFile() as handle:
        handle.write(data)
        handle.flush()
        return reader(handle.name)


def main() -> int:
    path = Path(sys.argv[1])
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        while chunk := handle.read(1 << 20):
            digest.update(chunk)
    ok = digest.hexdigest() == EXPECTED_SHA256 and path.stat().st_size == EXPECTED_BYTES
    print(f"archive sha256 {digest.hexdigest()} ({path.stat().st_size} bytes):",
          "matches the annex key" if ok else "DOES NOT MATCH the annex key")
    if not ok:
        return 1

    lock = {e["id"]: e for e in json.loads((HERE / "lock.json").read_text())["files"]}
    import importlib.util

    nilearn_dir = Path(importlib.util.find_spec("nilearn").submodule_search_locations[0]).parent
    failures = 0
    with tarfile.open(path) as archive:
        for hemi, fs in HEMIS.items():
            # Destrieux labels: byte-for-byte.
            lock_id = f"destrieux-2009/{fs}.aparc.a2009s.annot"
            theirs = sha256(member(archive, f"fsaverage5/label/{fs}.aparc.a2009s.annot"))
            same = theirs == lock[lock_id]["sha256"]
            failures += not same
            print(f"{lock_id}: {'identical bytes' if same else 'DIFFERENT'} (sha256 {theirs[:16]}…)")

            # Surfaces: same triangles, same coordinates.
            for kind, fs_name in (("pial", "pial"), ("infl", "inflated"), ("white", "white")):
                ours = nib.load(nilearn_dir / lock[f"fsaverage5/{kind}_{hemi}.gii.gz"]["member"])
                our_xyz, our_faces = (np.asarray(d.data) for d in ours.darrays[:2])
                xyz, faces = read_freesurfer(
                    member(archive, f"fsaverage5/surf/{fs}.{fs_name}"),
                    nib.freesurfer.read_geometry,
                )
                same_faces = np.array_equal(faces, our_faces)
                diff = float(np.abs(xyz - our_xyz).max())
                failures += (not same_faces) or diff > 1e-3
                print(f"fsaverage5/{kind}_{hemi}: faces {'identical' if same_faces else 'DIFFERENT'}, "
                      f"max coordinate difference {diff:.6f} mm")

            ours = np.asarray(
                nib.load(nilearn_dir / lock[f"fsaverage5/sulc_{hemi}.gii.gz"]["member"]).darrays[0].data
            )
            theirs_sulc = read_freesurfer(
                member(archive, f"fsaverage5/surf/{fs}.sulc"), nib.freesurfer.read_morph_data
            )
            diff = float(np.abs(theirs_sulc - ours).max())
            failures += diff > 1e-4
            print(f"fsaverage5/sulc_{hemi}: max difference {diff:.6f}")
    print("RESULT:", "same data as FreeSurfer's fsaverage5" if failures == 0 else f"{failures} difference(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
