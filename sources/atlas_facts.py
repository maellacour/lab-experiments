"""Facts about the site's own atlas files that some texts rely on.

A few sentences on the site describe how the layers overlap (for example
"this network also covers the hearing areas"). They are checked against the
files in public/data/brain, not against a publication. Run:

    python sources/atlas_facts.py

It prints the numbers quoted in the `note` fields of src/content/brain/*.json.
Standard library only.
"""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "public" / "data" / "brain"
HEMIS = ("left", "right")


def load(manifest: dict, atlas: str) -> tuple[list, list[int]]:
    """Label keys and the per-vertex labels of both hemispheres, concatenated."""
    entry = manifest["atlases"][atlas]
    keys = [label["key"] for label in entry["labels"]]
    values: list[int] = []
    for hemi in HEMIS:
        values += list((DATA / entry[hemi]["file"]).read_bytes())
    return keys, values


def share(part: list[bool], whole: list[bool]) -> float:
    inside = sum(1 for p, w in zip(part, whole) if p and w)
    return inside / max(sum(whole), 1)


def main() -> None:
    manifest = json.loads((DATA / "manifest.json").read_text())
    d_keys, destrieux = load(manifest, "destrieux")
    l_keys, lobes = load(manifest, "lobes")
    y_keys, yeo = load(manifest, "yeo7")

    def in_lobe(name):
        return [v == l_keys.index(name) for v in lobes]

    def in_network(name):
        return [v == y_keys.index(name) for v in yeo]

    def in_region(*names):
        wanted = {d_keys.index(n) for n in names}
        return [v in wanted for v in destrieux]

    print(f"Occipital lobe vertices in the visual network: "
          f"{share(in_network('visual'), in_lobe('occipital')):.0%}")
    print(f"Visual network vertices in the occipital lobe: "
          f"{share(in_lobe('occipital'), in_network('visual')):.0%}")
    heschl = in_region("G_temp_sup-G_T_transv")
    print(f"Transverse temporal (Heschl's) gyrus vertices in the somatomotor "
          f"network: {share(in_network('somatomotor'), heschl):.0%}")
    central = in_region("G_precentral", "G_postcentral", "S_central")
    print(f"Precentral gyrus, central sulcus and postcentral gyrus vertices in "
          f"the somatomotor network: {share(in_network('somatomotor'), central):.0%}")

    for network in ("limbic", "somatomotor"):
        members = in_network(network)
        by_lobe = Counter(l_keys[lobe] for lobe, m in zip(lobes, members) if m)
        by_region = Counter(d_keys[r] for r, m in zip(destrieux, members) if m)
        total = sum(members)
        print(f"{network} network, by lobe: "
              + ", ".join(f"{k} {n / total:.0%}" for k, n in by_lobe.most_common(4)))
        print(f"{network} network, largest regions: "
              + ", ".join(f"{k} {n / total:.0%}" for k, n in by_region.most_common(5)))

    insula = in_lobe("insula")
    by_net = Counter(y_keys[n] for n, m in zip(yeo, insula) if m)
    print("Insula vertices by network: "
          + ", ".join(f"{k} {n / sum(insula):.0%}" for k, n in by_net.most_common(3)))


if __name__ == "__main__":
    main()
