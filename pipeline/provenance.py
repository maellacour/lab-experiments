"""Provenance for the brain data pipeline.

Sources: every input file comes from an entry of sources/registry.yml. It is
fetched (or located inside an installed package), hashed, and compared with
sources/lock.json. A file whose hash differs from the lock is refused.

Derived: every file the pipeline writes is recorded with its sha256, the step
that made it, its inputs (lock ids), the config files it read and the
parameters used. The record is written to sources/derived.json.

lock.json and derived.json are written by this module only. Do not edit them
by hand.
"""

from __future__ import annotations

import datetime
import hashlib
import importlib.util
import json
import platform
import subprocess
import urllib.request
from importlib.metadata import version
from pathlib import Path

import yaml

REPO = Path(__file__).resolve().parent.parent
SOURCES = REPO / "sources"
USER_AGENT = "lab-pipeline/1.0"

LOCK_COMMENT = (
    "Written by pipeline/provenance.py when the pipeline first obtains a file. "
    "Do not edit by hand."
)
DERIVED_COMMENT = (
    "Written by pipeline/build_brain_data.py on every run. Do not edit by hand."
)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        while chunk := handle.read(1 << 20):
            digest.update(chunk)
    return digest.hexdigest()


class Sources:
    """Inputs: registry.yml says where they are, lock.json what they must be."""

    def __init__(self, cache: Path, frozen: bool = False):
        self.cache = cache / "sources"
        # Frozen: every file must already be in the lock (used by --rebuild).
        self.frozen = frozen
        self.lock_path = SOURCES / "lock.json"
        self.registry = {
            entry["id"]: entry
            for entry in yaml.safe_load((SOURCES / "registry.yml").read_text())
        }
        self.lock = {}
        if self.lock_path.exists():
            self.lock = {
                entry["id"]: entry
                for entry in json.loads(self.lock_path.read_text())["files"]
            }
        self.used: set[str] = set()

    # -- public -----------------------------------------------------------

    def path(self, source_id: str, name: str) -> Path:
        """Local path of one registry file, fetched and checked."""
        source = self.registry[source_id]
        download = source["download"]
        spec = next(f for f in download.get("files", []) if f["name"] == name)
        lock_id = f"{source_id}/{name}"

        if download["type"] == "package":
            path = self._package_file(download, spec)
            origin = {
                "url": f"https://pypi.org/project/{download['package']}/{download['version']}/",
                "member": spec["path"],
                "fetched_by": f"pip ({download['package']} {download['version']})",
            }
        else:
            path = self.cache / source_id / name
            if lock_id not in self.lock and path.exists():
                # No record of when this copy was obtained: fetch it again.
                path.unlink()
            if not path.exists():
                self._download(spec["url"], path)
            origin = {"url": spec["url"], "fetched_by": "pipeline/provenance.py"}

        self._check(lock_id, source_id, name, path, origin)
        self.used.add(lock_id)
        return path

    def package_version(self, source_id: str) -> str:
        """Installed version of a `package` source; must match the registry."""
        download = self.registry[source_id]["download"]
        installed = version(download["package"])
        if installed != download["version"]:
            raise SystemExit(
                f"{source_id}: registry.yml pins {download['package']} "
                f"{download['version']} but {installed} is installed. Install "
                "pipeline/requirements.lock, or update the registry and review "
                "the outputs."
            )
        return installed

    def save(self) -> None:
        if self.frozen:
            return
        files = sorted(self.lock.values(), key=lambda e: e["id"])
        self.lock_path.write_text(
            json.dumps({"_comment": LOCK_COMMENT, "files": files}, indent=2) + "\n"
        )

    # -- internals --------------------------------------------------------

    def _package_file(self, download: dict, spec: dict) -> Path:
        installed = version(download["package"])
        if installed != download["version"]:
            raise SystemExit(
                f"{download['package']} {installed} is installed but "
                f"registry.yml pins {download['version']}."
            )
        package_dir = Path(
            importlib.util.find_spec(download["package"]).submodule_search_locations[0]
        )
        return package_dir.parent / spec["path"]

    def _download(self, url: str, dest: Path) -> None:
        dest.parent.mkdir(parents=True, exist_ok=True)
        print(f"  downloading {url}")
        request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        partial = dest.with_suffix(dest.suffix + ".part")
        with urllib.request.urlopen(request, timeout=900) as response:
            with open(partial, "wb") as handle:
                while chunk := response.read(1 << 20):
                    handle.write(chunk)
        partial.rename(dest)

    def _check(self, lock_id, source_id, name, path: Path, origin: dict) -> None:
        digest = sha256_file(path)
        size = path.stat().st_size
        locked = self.lock.get(lock_id)
        if locked is None:
            if self.frozen:
                raise SystemExit(
                    f"{lock_id} is not in sources/lock.json and this run is "
                    "frozen. Run the pipeline normally first to lock it."
                )
            self.lock[lock_id] = {
                "id": lock_id,
                "source_id": source_id,
                "name": name,
                **origin,
                "sha256": digest,
                "bytes": size,
                "retrieved_at": datetime.date.today().isoformat(),
            }
            print(f"  locked {lock_id} sha256 {digest[:16]}…")
        elif locked["sha256"] != digest or locked["bytes"] != size:
            raise SystemExit(
                f"REFUSED: {lock_id} does not match sources/lock.json.\n"
                f"  file:     {path}\n"
                f"  expected: sha256 {locked['sha256']} ({locked['bytes']} bytes), "
                f"retrieved {locked['retrieved_at']}\n"
                f"  found:    sha256 {digest} ({size} bytes)\n"
                "The source changed, the download is corrupt, or a different "
                "package version is installed. Nothing was built from it. If "
                "the change is intended, review it, remove this entry from "
                "lock.json and rerun."
            )


class Derived:
    """Outputs: what was written, from what, and how."""

    def __init__(self, out_root: Path):
        # Paths are recorded relative to the folder that holds `public/`.
        self.out_root = out_root
        self.files: dict[str, dict] = {}

    def record(
        self,
        path: Path,
        step: str,
        inputs: list[str],
        params: dict | None = None,
        config: list[str] | None = None,
    ) -> None:
        rel = path.relative_to(self.out_root).as_posix()
        self.files[rel] = {
            "path": rel,
            "sha256": sha256_file(path),
            "bytes": path.stat().st_size,
            "step": step,
            "inputs": sorted(inputs),
            "config": [
                {"path": c, "sha256": sha256_file(REPO / c)} for c in config or []
            ],
            "params": params or {},
        }

    def save(self, dest: Path, extra: dict) -> None:
        document = {
            "_comment": DERIVED_COMMENT,
            "script": "pipeline/build_brain_data.py",
            **extra,
            "environment": environment(),
            "built_from": code_version(),
            "files": [self.files[k] for k in sorted(self.files)],
        }
        dest.write_text(json.dumps(document, indent=2) + "\n")


PACKAGES = (
    "nilearn",
    "neuroquery",
    "nibabel",
    "numpy",
    "scipy",
    "scikit-learn",
    "pandas",
    "matplotlib",
    "pillow",
    "PyYAML",
)


def environment() -> dict:
    return {
        "python": platform.python_version(),
        "packages": {name: version(name) for name in PACKAGES},
        "requirements": {
            "path": "pipeline/requirements.lock",
            "sha256": sha256_file(REPO / "pipeline" / "requirements.lock"),
        },
    }


CODE_PATHS = ("pipeline", "sources/registry.yml")


def code_version() -> dict:
    """Last commit that touched the pipeline code or the registry.

    `dirty` is true when those paths have uncommitted changes, in which case
    the commit does not fully describe the code that ran.
    """

    def git(*args: str) -> str:
        return subprocess.run(
            ["git", *args], cwd=REPO, capture_output=True, text=True, check=True
        ).stdout.strip()

    try:
        return {
            "commit": git("log", "-1", "--format=%H", "--", *CODE_PATHS),
            "dirty": bool(git("status", "--porcelain", "--", *CODE_PATHS)),
            "paths": list(CODE_PATHS),
        }
    except (subprocess.CalledProcessError, FileNotFoundError):
        return {"commit": None, "dirty": True, "paths": list(CODE_PATHS)}
