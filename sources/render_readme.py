"""Write the generated sections of sources/README.md from the data files.

    python sources/render_readme.py          # rewrite the sections
    python sources/render_readme.py --check  # exit 1 if they are out of date

Sections sit between `<!-- BEGIN GENERATED name -->` and
`<!-- END GENERATED name -->` markers. Text outside the markers is written by
hand.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import yaml

HERE = Path(__file__).resolve().parent
README = HERE / "README.md"


def cite(ref: dict) -> str:
    names = [a["family"] for a in ref["authors"]]
    authors = names[0] + (" et al." if len(names) > 2 else "".join(f" and {n}" for n in names[1:]))
    journal = f" *{ref['container']}*" if ref["container"] else ""
    return f"{authors} ({ref['year']}). {ref['title']}.{journal} [doi:{ref['doi']}]({ref['url']})"


def sources_section(registry: list, references: dict) -> str:
    lines = []
    for s in registry:
        licence = s["licence"]
        lines += [
            f"### {s['name']}",
            "",
            f"- **Id:** `{s['id']}` ({s['kind']})",
            f"- **Used for:** {s['used_for']}",
            f"- **From:** {s['publisher']}. <{s['homepage']}>",
            f"- **Version:** {s['version']}",
            f"- **Licence:** `{licence['spdx']}`, text in [{licence['text_file']}]({licence['text_file']}). "
            f"As stated by the source: “{licence['as_stated']}”",
            f"- **Shipped on the site (as derived files):** {'yes' if s['redistributed'] else 'no'}",
        ]
        for key in s["citation_keys"]:
            lines.append(f"- **Cite:** {cite(references[key])}")
        lines += [
            f"- **Checked:** {s['verified']['date']} ({s['verified']['method']}). {s['verified']['evidence']}",
        ]
        if s["notes"]:
            lines.append(f"- **Notes:** {s['notes']}")
        lines.append("")
    return "\n".join(lines).rstrip()


def outputs_section(derived: dict, lock: dict) -> str:
    built = derived["built_from"]
    env = derived["environment"]
    steps: dict[str, int] = {}
    for entry in derived["files"]:
        steps[entry["step"]] = steps.get(entry["step"], 0) + 1
    lines = [
        f"- **Pipeline code:** commit `{built['commit']}`"
        + (" **with uncommitted changes**" if built["dirty"] else ""),
        f"- **Environment:** Python {env['python']}, "
        + ", ".join(f"{k} {v}" for k, v in env["packages"].items()),
        f"- **Input files locked:** {len(lock['files'])} (see `lock.json`)",
        f"- **Output files:** {len(derived['files'])} (see `derived.json`): "
        + ", ".join(f"{n} × {step}" for step, n in sorted(steps.items())),
    ]
    return "\n".join(lines)


def render(text: str) -> str:
    registry = yaml.safe_load((HERE / "registry.yml").read_text())
    references = {
        r["key"]: r for r in json.loads((HERE / "references.json").read_text())["references"]
    }
    sections = {
        "sources": sources_section(registry, references),
        "outputs": outputs_section(
            json.loads((HERE / "derived.json").read_text()),
            json.loads((HERE / "lock.json").read_text()),
        ),
    }
    for name, body in sections.items():
        pattern = re.compile(
            rf"(<!-- BEGIN GENERATED {name} -->\n).*?(<!-- END GENERATED {name} -->)", re.S
        )
        if not pattern.search(text):
            raise SystemExit(f"README.md has no generated section named {name}")
        text = pattern.sub(lambda m: m.group(1) + body + "\n" + m.group(2), text)
    return text


def main() -> int:
    current = README.read_text()
    wanted = render(current)
    if "--check" in sys.argv:
        if current != wanted:
            print("sources/README.md is out of date: run python sources/render_readme.py")
            return 1
        return 0
    README.write_text(wanted)
    print("sources/README.md written")
    return 0


if __name__ == "__main__":
    sys.exit(main())
