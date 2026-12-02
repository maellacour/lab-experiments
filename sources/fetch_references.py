"""Build references.bib and references.json from Crossref, by DOI.

The only hand-maintained input is reference_keys.yml (citation key -> DOI).
Every other value (authors, title, year, journal, pages) is taken from the
Crossref record fetched for that DOI. Nothing is typed by hand.

    python sources/fetch_references.py                 # fetch missing entries
    python sources/fetch_references.py --refresh       # refetch everything
    python sources/fetch_references.py search "words from a title"
    python sources/fetch_references.py abstract 10.xxxx/yyyy

`search` and `abstract` are helpers for finding a DOI and reading what a paper
says before citing it. They print what Crossref / Europe PMC return and change
no file.
"""

from __future__ import annotations

import argparse
import datetime
import html
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import yaml

HERE = Path(__file__).resolve().parent
KEYS = HERE / "reference_keys.yml"
BIB = HERE / "references.bib"
JSON = HERE / "references.json"

CROSSREF = "https://api.crossref.org/works/"
EUROPE_PMC = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
USER_AGENT = "lab-sources/1.0 (references fetcher)"

BIB_TYPES = {
    "journal-article": "article",
    "book-chapter": "incollection",
    "book": "book",
    "monograph": "book",
    "proceedings-article": "inproceedings",
}


def get_json(url: str) -> dict:
    request = urllib.request.Request(
        url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"}
    )
    # Crossref asks clients to slow down with 429; wait and try again.
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 4:
                raise
            time.sleep(5 * (attempt + 1))
    raise RuntimeError("unreachable")


def clean(text: str) -> str:
    """Crossref titles can carry markup (<i>, <sub>) and entities."""
    text = re.sub(r"<[^>]+>", "", text)
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def crossref_record(doi: str) -> dict:
    return get_json(CROSSREF + urllib.parse.quote(doi))["message"]


def to_entry(key: str, doi: str, message: dict, today: str) -> dict:
    """The fields we keep from a Crossref record."""
    issued = message.get("issued", {}).get("date-parts", [[None]])[0]
    authors = [
        {"family": a.get("family") or a.get("name", ""), "given": a.get("given", "")}
        for a in message.get("author", [])
    ]
    return {
        "key": key,
        "type": message.get("type", ""),
        "title": clean((message.get("title") or [""])[0]),
        "authors": authors,
        "year": issued[0],
        "container": clean((message.get("container-title") or [""])[0]),
        "volume": message.get("volume", ""),
        "issue": message.get("issue", ""),
        "pages": message.get("page", ""),
        "publisher": message.get("publisher", ""),
        # The DOI as Crossref spells it; the resolver is case-insensitive.
        "doi": message.get("DOI", doi),
        "url": f"https://doi.org/{message.get('DOI', doi)}",
        "source": CROSSREF + doi,
        "fetched_on": today,
    }


def bib_escape(value: str) -> str:
    return value.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}")


def to_bibtex(entry: dict) -> str:
    fields = {
        "author": " and ".join(
            f"{a['family']}, {a['given']}" if a["given"] else a["family"]
            for a in entry["authors"]
        ),
        "title": entry["title"],
        "year": str(entry["year"] or ""),
        "volume": entry["volume"],
        "number": entry["issue"],
        "pages": entry["pages"],
        "publisher": entry["publisher"],
        "doi": entry["doi"],
        "url": entry["url"],
    }
    bib_type = BIB_TYPES.get(entry["type"], "misc")
    container_field = "journal" if bib_type == "article" else "booktitle"
    if entry["container"]:
        fields[container_field] = entry["container"]
    lines = [f"@{bib_type}{{{entry['key']},"]
    for name in ("author", "title", container_field, "year", "volume", "number",
                 "pages", "publisher", "doi", "url"):
        if fields.get(name):
            lines.append(f"  {name} = {{{bib_escape(fields[name])}}},")
    lines.append("}")
    return "\n".join(lines)


def build(refresh: bool) -> int:
    wanted = yaml.safe_load(KEYS.read_text()) or []
    existing = {}
    if JSON.exists() and not refresh:
        existing = {e["key"]: e for e in json.loads(JSON.read_text())["references"]}
    today = datetime.date.today().isoformat()

    entries, failures = [], []
    for item in wanted:
        key, doi = item["key"], item["doi"]
        kept = existing.get(key)
        if kept and kept["doi"].lower() == doi.lower():
            entries.append(kept)
            continue
        try:
            entries.append(to_entry(key, doi, crossref_record(doi), today))
            print(f"  fetched {key}: {entries[-1]['title'][:70]}")
        except (urllib.error.URLError, KeyError, ValueError) as error:
            failures.append(f"{key} ({doi}): {error}")

    entries.sort(key=lambda e: e["key"])
    JSON.write_text(
        json.dumps(
            {
                "_comment": "Written by sources/fetch_references.py from Crossref. Do not edit by hand.",
                "references": entries,
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n"
    )
    BIB.write_text(
        "% Written by sources/fetch_references.py from Crossref records.\n"
        "% Do not edit by hand: edit reference_keys.yml and rerun the script.\n\n"
        + "\n\n".join(to_bibtex(e) for e in entries)
        + "\n"
    )
    print(f"{len(entries)} references written, {len(failures)} failed")
    for failure in failures:
        print(f"  FAILED {failure}")
    return 1 if failures else 0


def search(words: str, rows: int) -> int:
    query = urllib.parse.urlencode(
        {
            "query.bibliographic": words,
            "rows": rows,
            "select": "DOI,title,author,issued,container-title,type",
        }
    )
    for item in get_json(f"https://api.crossref.org/works?{query}")["message"]["items"]:
        authors = ", ".join(a.get("family", a.get("name", "?")) for a in item.get("author", [])[:4])
        year = item.get("issued", {}).get("date-parts", [[None]])[0][0]
        title = clean((item.get("title") or ["?"])[0])
        journal = clean((item.get("container-title") or [""])[0])
        print(f"{item['DOI']}\n    {authors} ({year}). {title}. {journal} [{item.get('type')}]")
    return 0


def abstract(doi: str) -> int:
    message = crossref_record(doi)
    print("TITLE  ", clean((message.get("title") or [""])[0]))
    print("JOURNAL", clean((message.get("container-title") or [""])[0]),
          message.get("issued", {}).get("date-parts"))
    if message.get("abstract"):
        print("ABSTRACT (Crossref):", clean(message["abstract"]))
        return 0
    query = urllib.parse.urlencode(
        {"query": f'DOI:"{doi}"', "resultType": "core", "format": "json"}
    )
    results = get_json(f"{EUROPE_PMC}?{query}")["resultList"]["result"]
    text = results[0].get("abstractText") if results else None
    print("ABSTRACT (Europe PMC):", clean(text) if text else "none available")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--refresh", action="store_true", help="refetch every entry")
    sub = parser.add_subparsers(dest="command")
    s = sub.add_parser("search", help="look for a DOI on Crossref")
    s.add_argument("words")
    s.add_argument("--rows", type=int, default=5)
    a = sub.add_parser("abstract", help="print a paper's abstract")
    a.add_argument("doi")
    args = parser.parse_args()
    if args.command == "search":
        return search(args.words, args.rows)
    if args.command == "abstract":
        return abstract(args.doi)
    return build(args.refresh)


if __name__ == "__main__":
    sys.exit(main())
