"""Check the provenance of the brain data, mechanically.

    python sources/verify.py             # all checks
    python sources/verify.py --strict    # production: unsourced content fails
    python sources/verify.py --offline   # skip the checks that need the network
    python sources/verify.py --rebuild   # also rerun the pipeline from scratch

Checks (each prints OK, WARN or FAIL; the exit code is 1 if any check fails):

 1. schemas      registry.yml, lock.json, derived.json, references.json and
                 every claim in src/content/brain/*.json are valid
 2. integrity    every file in public/data/brain (and the static image) is in
                 derived.json with the same sha256, and nothing is missing
 3. lineage      derived.json inputs -> lock.json -> registry.yml, no orphans
 4. references   every cited key exists; every DOI resolves and its Crossref
                 title matches ours (network)
 5. links        registry URLs respond (network; temporary errors only warn)
 6. licences     every redistributed source may be redistributed and ships
                 its licence text; UNVERIFIED on a redistributed source fails
 7. content      needs-source fails with --strict; needs-review is listed
 8. readme       the generated part of sources/README.md is up to date
 9. rebuild      (--rebuild) a fresh environment and fresh downloads give
                 byte-identical outputs

Needs PyYAML and jsonschema (sources/requirements.txt). --rebuild also needs
the network and installs pipeline/requirements.lock in a temporary folder.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import jsonschema
import yaml

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
CONTENT = REPO / "src" / "content" / "brain"
USER_AGENT = "lab-sources/1.0 (verify)"
TEMPORARY = {408, 425, 429, 500, 502, 503, 504}

# Files a method claim may point to must exist; outputs must be under these.
OUTPUT_DIRS = ("public/data/brain", "public/images")


# --------------------------------------------------------------------------
# Small helpers


class Report:
    def __init__(self) -> None:
        self.rows: list[tuple[str, str, str]] = []

    def add(self, check: str, problems: list[str], warnings: list[str], ok: str) -> None:
        if problems:
            self.rows.append((check, "FAIL", f"{len(problems)} problem(s)"))
        elif warnings:
            self.rows.append((check, "WARN", f"{ok}; {len(warnings)} warning(s)"))
        else:
            self.rows.append((check, "OK", ok))
        for line in problems:
            print(f"  FAIL [{check}] {line}")
        for line in warnings:
            print(f"  WARN [{check}] {line}")

    def skip(self, check: str, why: str) -> None:
        self.rows.append((check, "SKIP", why))

    def print_summary(self) -> bool:
        width = max(len(r[0]) for r in self.rows)
        print("\n" + "check".ljust(width) + "  result  detail")
        print("-" * (width + 40))
        for check, result, detail in self.rows:
            print(f"{check.ljust(width)}  {result:<6}  {detail}")
        failed = any(r[1] == "FAIL" for r in self.rows)
        print("\nRESULT:", "FAIL" if failed else "PASS")
        return not failed


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        while chunk := handle.read(1 << 20):
            digest.update(chunk)
    return digest.hexdigest()


def load_json(path: Path):
    return json.loads(path.read_text())


def collect_claims(value, found: list[dict]) -> None:
    """Any object with id, text and status is a claim, at any depth."""
    if isinstance(value, list):
        for item in value:
            collect_claims(item, found)
    elif isinstance(value, dict):
        if {"id", "text", "status"} <= value.keys():
            found.append(value)
        for item in value.values():
            collect_claims(item, found)


def all_claims() -> list[tuple[str, dict]]:
    claims = []
    for path in sorted(CONTENT.glob("*.json")):
        found: list[dict] = []
        collect_claims(load_json(path), found)
        claims += [(path.name, claim) for claim in found]
    return claims


def http(url: str, method: str = "GET", accept: str | None = None, follow: bool = True):
    """Return (status, body). Never raises for HTTP errors."""
    headers = {"User-Agent": USER_AGENT}
    if accept:
        headers["Accept"] = accept
    request = urllib.request.Request(url, headers=headers, method=method)
    opener = urllib.request.build_opener() if follow else urllib.request.build_opener(_NoRedirect)
    try:
        with opener.open(request, timeout=30) as response:
            return response.status, response.read() if method == "GET" else b""
    except urllib.error.HTTPError as error:
        return error.code, b""
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        return None, str(error).encode()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def normalise_title(title: str) -> str:
    title = re.sub(r"<[^>]+>", "", title)
    return re.sub(r"[^a-z0-9]+", "", title.lower())


def parse_bib(text: str) -> dict[str, dict]:
    """Entries of the .bib written by fetch_references.py (one field a line)."""
    entries: dict[str, dict] = {}
    current = None
    for line in text.splitlines():
        start = re.match(r"@(\w+)\{([^,]+),", line)
        field = re.match(r"\s+(\w+) = \{(.*)\},$", line)
        if start:
            current = entries.setdefault(start.group(2), {"type": start.group(1)})
        elif field and current is not None:
            current[field.group(1)] = (
                field.group(2).replace("\\{", "{").replace("\\}", "}").replace("\\\\", "\\")
            )
    return entries


# --------------------------------------------------------------------------
# Checks


def check_schemas(report: Report, registry, lock, derived, references) -> None:
    problems = []

    def validate(name: str, instance, schema_file: str) -> None:
        schema = load_json(HERE / "schema" / schema_file)
        for error in jsonschema.Draft202012Validator(schema).iter_errors(instance):
            where = "/".join(str(p) for p in error.absolute_path)
            problems.append(f"{name}: {where}: {error.message[:160]}")

    validate("registry.yml", registry, "registry.schema.json")
    validate("lock.json", lock, "lock.schema.json")
    validate("derived.json", derived, "derived.schema.json")
    validate("references.json", references, "references.schema.json")

    claims = all_claims()
    seen: dict[str, str] = {}
    for file, claim in claims:
        validate(f"{file}#{claim.get('id')}", claim, "claim.schema.json")
        if claim["id"] in seen:
            problems.append(f"claim id {claim['id']} is used in {seen[claim['id']]} and {file}")
        seen[claim["id"]] = file
        for path in claim.get("evidence", []):
            if not (REPO / path).exists():
                problems.append(f"{file}#{claim['id']}: evidence file {path} does not exist")
    ids = [entry["id"] for entry in registry]
    if len(ids) != len(set(ids)):
        problems.append("registry.yml: duplicate ids")
    report.add("1 schemas", problems, [], f"4 files and {len(claims)} claims valid")


def check_integrity(report: Report, derived, strict: bool) -> None:
    problems = []
    recorded = {entry["path"]: entry for entry in derived["files"]}
    on_disk = set()
    for folder in OUTPUT_DIRS:
        on_disk |= {
            p.relative_to(REPO).as_posix()
            for p in (REPO / folder).rglob("*")
            if p.is_file()
        }
    for path in sorted(on_disk - recorded.keys()):
        problems.append(f"{path} is on disk but not in derived.json")
    for path, entry in sorted(recorded.items()):
        file = REPO / path
        if not file.exists():
            problems.append(f"{path} is in derived.json but missing on disk")
        elif sha256_file(file) != entry["sha256"]:
            problems.append(f"{path}: sha256 differs from derived.json")
    for entry in derived["files"]:
        for config in entry["config"]:
            file = REPO / config["path"]
            if not file.exists() or sha256_file(file) != config["sha256"]:
                problems.append(
                    f"{entry['path']}: config {config['path']} changed since the data was built"
                )
    requirements = derived["environment"]["requirements"]
    if sha256_file(REPO / requirements["path"]) != requirements["sha256"]:
        problems.append(f"{requirements['path']} changed since the data was built")
    warnings = []
    if derived["built_from"]["dirty"] or not derived["built_from"]["commit"]:
        line = (
            "derived.json was built from uncommitted pipeline code (built_from.dirty); "
            "commit the pipeline, then rebuild"
        )
        (problems if strict else warnings).append(line)
    report.add("2 integrity", problems, warnings, f"{len(recorded)} output files match derived.json")


def check_lineage(report: Report, registry, lock, derived) -> None:
    problems = []
    sources = {entry["id"]: entry for entry in registry}
    locked = {entry["id"]: entry for entry in lock["files"]}
    used = set()
    for entry in derived["files"]:
        for input_id in entry["inputs"]:
            used.add(input_id)
            if input_id not in locked:
                problems.append(f"{entry['path']}: input {input_id} is not in lock.json")
    for lock_id, entry in locked.items():
        source = sources.get(entry["source_id"])
        if source is None:
            problems.append(f"lock.json: {lock_id} points to unknown source {entry['source_id']}")
            continue
        if lock_id not in used:
            problems.append(f"lock.json: {lock_id} is not used by any output")
        files = {f["name"]: f for f in source["download"].get("files", [])}
        spec = files.get(entry["name"])
        if spec is None:
            problems.append(f"lock.json: {lock_id} is not listed in registry.yml")
        elif "url" in spec and spec["url"] != entry["url"]:
            problems.append(f"lock.json: {lock_id} was fetched from a URL that is no longer in registry.yml")
        elif "path" in spec and spec["path"] != entry.get("member"):
            problems.append(f"lock.json: {lock_id} package path differs from registry.yml")
    for source in registry:
        for spec in source["download"].get("files", []):
            if f"{source['id']}/{spec['name']}" not in locked:
                problems.append(f"registry.yml: {source['id']}/{spec['name']} has no lock.json entry")
    model = derived["model"]["source_id"]
    if model not in sources:
        problems.append(f"derived.json: model source {model} is not in registry.yml")
    report.add("3 lineage", problems, [], f"{len(used)} inputs traced to {len(sources)} registry sources")


def check_references(report: Report, registry, references, offline: bool) -> None:
    problems, warnings = [], []
    entries = {entry["key"]: entry for entry in references["references"]}
    bib = parse_bib((HERE / "references.bib").read_text())
    wanted = {item["key"]: item["doi"] for item in yaml.safe_load((HERE / "reference_keys.yml").read_text())}

    if set(bib) != set(entries):
        problems.append(f"references.bib and references.json differ: {sorted(set(bib) ^ set(entries))}")
    if set(wanted) != set(entries):
        problems.append(f"reference_keys.yml and references.json differ: {sorted(set(wanted) ^ set(entries))}")
    for key, entry in entries.items():
        if key in bib and normalise_title(bib[key].get("title", "")) != normalise_title(entry["title"]):
            problems.append(f"{key}: title differs between references.bib and references.json")
        if key in bib and bib[key].get("doi", "").lower() != entry["doi"].lower():
            problems.append(f"{key}: DOI differs between references.bib and references.json")
        if key in wanted and wanted[key].lower() != entry["doi"].lower():
            problems.append(f"{key}: DOI differs between reference_keys.yml and references.json")

    cited: dict[str, list[str]] = {}
    for file, claim in all_claims():
        for key in claim["refs"]:
            cited.setdefault(key, []).append(f"{file}#{claim['id']}")
    for source in registry:
        for key in source["citation_keys"]:
            cited.setdefault(key, []).append(f"registry.yml#{source['id']}")
    for key, places in sorted(cited.items()):
        if key not in entries:
            problems.append(f"{key} is cited by {', '.join(places)} but is not in references.bib")
    for key in sorted(set(entries) - set(cited)):
        warnings.append(f"{key} is in references.bib but cited nowhere")

    if offline:
        report.add("4 references", problems, warnings, f"{len(cited)} cited keys exist (DOIs not checked: --offline)")
        return

    for key, entry in sorted(entries.items()):
        doi = entry["doi"]
        status, _ = http("https://doi.org/" + urllib.parse.quote(doi), method="HEAD", follow=False)
        if status in TEMPORARY or status is None:
            warnings.append(f"{key}: doi.org answered {status} (temporary?), not checked")
        elif status not in (200, 301, 302, 303, 307, 308):
            problems.append(f"{key}: https://doi.org/{doi} does not resolve (HTTP {status})")
        for attempt in range(4):
            status, body = http("https://api.crossref.org/works/" + urllib.parse.quote(doi), accept="application/json")
            if status not in TEMPORARY and status is not None:
                break
            time.sleep(4 * (attempt + 1))
        if status != 200:
            (warnings if status in TEMPORARY or status is None else problems).append(
                f"{key}: Crossref answered {status} for {doi}"
            )
            continue
        title = (json.loads(body)["message"].get("title") or [""])[0]
        if normalise_title(title) != normalise_title(entry["title"]):
            problems.append(f"{key}: Crossref title is {title!r}, ours is {entry['title']!r}")
        time.sleep(0.3)
    report.add("4 references", problems, warnings, f"{len(entries)} DOIs resolve and titles match Crossref")


def check_links(report: Report, registry, offline: bool) -> None:
    if offline:
        report.skip("5 links", "--offline")
        return
    problems, warnings = [], []
    urls: dict[str, str] = {}
    for source in registry:
        urls[source["homepage"]] = f"{source['id']} homepage"
        for spec in source["download"].get("files", []):
            if "url" in spec:
                urls[spec["url"]] = f"{source['id']} download {spec['name']}"
        if source["download"]["type"] == "package":
            download = source["download"]
            urls[f"https://pypi.org/project/{download['package']}/{download['version']}/"] = (
                f"{source['id']} package"
            )
    for url, label in urls.items():
        status, _ = http(url, method="HEAD")
        if status in (403, 405):  # some hosts refuse HEAD
            status, _ = http(url, method="GET")
        if status == 200:
            continue
        line = f"{label}: {url} answered {status}"
        (warnings if status in TEMPORARY or status is None else problems).append(line)
    report.add("5 links", problems, warnings, f"{len(urls)} URLs respond")


def check_licences(report: Report, registry, strict: bool) -> None:
    problems, warnings = [], []
    for source in registry:
        licence = source["licence"]
        if not (HERE / licence["text_file"]).is_file():
            (problems if source["redistributed"] else warnings).append(
                f"{source['id']}: licence text {licence['text_file']} is missing"
            )
        if not source["redistributed"]:
            continue
        if licence["redistribution_allowed"] is not True:
            problems.append(
                f"{source['id']}: redistributed, but redistribution_allowed is {licence['redistribution_allowed']!r}"
            )
        for field in ("spdx", "attribution_required"):
            if licence[field] == "UNVERIFIED":
                problems.append(f"{source['id']}: licence.{field} is UNVERIFIED on a redistributed source")
        elsewhere = [
            field for field in ("version", "notes", "publisher")
            if "UNVERIFIED" in str(source[field])
        ]
        if elsewhere:
            line = f"{source['id']}: UNVERIFIED in {', '.join(elsewhere)} (redistributed source)"
            (problems if strict else warnings).append(line)
    report.add("6 licences", problems, warnings, "redistributed sources allow it and ship their licence text")


def check_content(report: Report, strict: bool) -> None:
    problems, warnings = [], []
    by_status: dict[str, list[str]] = {}
    for _file, claim in all_claims():
        by_status.setdefault(claim["status"], []).append(claim["id"])
    unsourced = by_status.get("needs-source", [])
    if unsourced:
        line = f"{len(unsourced)} needs-source: {', '.join(unsourced)}"
        (problems if strict else warnings).append(line)
    pending = by_status.get("needs-review", [])
    if pending:
        warnings.append(f"{len(pending)} needs-review: {', '.join(pending)}")
    counts = ", ".join(f"{len(v)} {k}" for k, v in sorted(by_status.items()))
    report.add("7 content", problems, warnings, counts)


def check_readme(report: Report) -> None:
    result = subprocess.run(
        [sys.executable, str(HERE / "render_readme.py"), "--check"],
        capture_output=True,
        text=True,
    )
    problems = [] if result.returncode == 0 else [result.stdout.strip() or result.stderr.strip()]
    report.add("8 readme", problems, [], "generated sections of sources/README.md are current")


def check_rebuild(report: Report, derived) -> None:
    """Fresh virtual environment, fresh downloads, compare every output."""
    problems = []
    with tempfile.TemporaryDirectory(prefix="lab-rebuild-") as tmp:
        root = Path(tmp)
        steps = [
            [sys.executable, "-m", "venv", str(root / "venv")],
            [str(root / "venv/bin/pip"), "install", "--quiet", "--timeout", "30", "--retries", "5",
             "-r", str(REPO / "pipeline/requirements.lock")],
            [str(root / "venv/bin/python"), "-I", str(REPO / "pipeline/build_brain_data.py"),
             "--out-root", str(root / "out"), "--cache", str(root / "cache"),
             "--derived", str(root / "derived.json"), "--frozen"],
        ]
        for command in steps:
            print("  $", " ".join(command[:6]), "...")
            result = subprocess.run(command, capture_output=True, text=True)
            if result.returncode != 0:
                problems.append(f"{command[0]} failed: {(result.stderr or result.stdout).strip()[-600:]}")
                break
        else:
            rebuilt = {e["path"]: e for e in load_json(root / "derived.json")["files"]}
            for entry in derived["files"]:
                other = rebuilt.get(entry["path"])
                if other is None:
                    problems.append(f"{entry['path']} was not produced by the rebuild")
                elif other["sha256"] != entry["sha256"]:
                    problems.append(f"{entry['path']}: rebuilt sha256 differs")
            for path in sorted(set(rebuilt) - {e["path"] for e in derived["files"]}):
                problems.append(f"{path} was produced by the rebuild but is not in derived.json")
    report.add("9 rebuild", problems, [], f"{len(derived['files'])} outputs rebuilt byte-identical")


# --------------------------------------------------------------------------


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--strict", action="store_true", help="production mode")
    parser.add_argument("--offline", action="store_true", help="skip network checks")
    parser.add_argument("--rebuild", action="store_true", help="rerun the pipeline from scratch")
    args = parser.parse_args()

    registry = yaml.safe_load((HERE / "registry.yml").read_text())
    lock = load_json(HERE / "lock.json")
    derived = load_json(HERE / "derived.json")
    references = load_json(HERE / "references.json")

    report = Report()
    steps = [
        ("schemas", lambda: check_schemas(report, registry, lock, derived, references)),
        ("integrity", lambda: check_integrity(report, derived, args.strict)),
        ("lineage", lambda: check_lineage(report, registry, lock, derived)),
        ("references", lambda: check_references(report, registry, references, args.offline)),
        ("links", lambda: check_links(report, registry, args.offline)),
        ("licences", lambda: check_licences(report, registry, args.strict)),
        ("content", lambda: check_content(report, args.strict)),
        ("readme", lambda: check_readme(report)),
    ]
    if args.rebuild:
        steps.append(("rebuild", lambda: check_rebuild(report, derived)))
    for name, run in steps:
        print(f"checking {name} ...", flush=True)
        run()
    return 0 if report.print_summary() else 1


if __name__ == "__main__":
    sys.exit(main())
