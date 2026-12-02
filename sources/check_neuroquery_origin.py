"""Compare the NeuroQuery model we use with the one the package downloads.

The pipeline takes neuroquery_model.zip from the authors' GitHub data
repository (see registry.yml). The neuroquery package itself downloads the
model from OSF. This script fetches the OSF copy with the package's own
function and compares every file with the archive locked in lock.json.

    python sources/check_neuroquery_origin.py

Needs the pipeline environment and the pipeline's download cache
(pipeline/.cache/sources/neuroquery-model/neuroquery_model.zip).
"""

from __future__ import annotations

import hashlib
import json
import sys
import tempfile
import zipfile
from pathlib import Path

from neuroquery import fetch_neuroquery_model

HERE = Path(__file__).resolve().parent
ARCHIVE = HERE.parent / "pipeline/.cache/sources/neuroquery-model/neuroquery_model.zip"


def main() -> int:
    locked = next(
        e
        for e in json.loads((HERE / "lock.json").read_text())["files"]
        if e["id"] == "neuroquery-model/neuroquery_model.zip"
    )
    digest = hashlib.sha256(ARCHIVE.read_bytes()).hexdigest()
    if digest != locked["sha256"]:
        print("The cached archive does not match lock.json; run the pipeline first.")
        return 1

    with zipfile.ZipFile(ARCHIVE) as archive:
        ours = {
            name: hashlib.sha256(archive.read(name)).hexdigest()
            for name in archive.namelist()
            if not name.endswith("/")
        }

    with tempfile.TemporaryDirectory() as tmp:
        try:
            model_dir = Path(fetch_neuroquery_model(data_dir=tmp))
        except Exception as error:  # the package raises requests' HTTPError
            print(f"Could not download the OSF copy: {error}")
            return 2
        theirs = {
            f"neuroquery_model/{p.relative_to(model_dir).as_posix()}": hashlib.sha256(
                p.read_bytes()
            ).hexdigest()
            for p in model_dir.rglob("*")
            if p.is_file()
        }

    different = sorted(k for k in ours.keys() & theirs.keys() if ours[k] != theirs[k])
    only_ours = sorted(ours.keys() - theirs.keys())
    only_theirs = sorted(theirs.keys() - ours.keys())
    print(f"{len(ours)} files in the GitHub archive, {len(theirs)} in the OSF copy")
    for label, names in (("different", different), ("only in GitHub archive", only_ours),
                         ("only in OSF copy", only_theirs)):
        if names:
            print(f"  {label}: {names}")
    same = not (different or only_ours or only_theirs)
    print("RESULT:", "identical files" if same else "NOT identical")
    return 0 if same else 1


if __name__ == "__main__":
    sys.exit(main())
