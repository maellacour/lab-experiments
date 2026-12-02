# Where the brain data comes from

This folder is the single place to check the data behind
[lab.maellacour.com/brain](https://lab.maellacour.com/brain): a 3D brain
showing the lobes, seven functional networks, and where published brain imaging
studies report activity for everyday activities.

You should not have to trust the author. Everything here is meant to be
checked: where each source comes from, that the files used are exactly those
files, how each file on the site was produced, and which publication backs
each sentence.

## What is in this folder

| File | What it is | Written by |
|---|---|---|
| `registry.yml` | One entry per external source: URL, version, licence, citation, and how each value was checked | hand, validated by a schema |
| `lock.json` | Every input file the pipeline used: where it came from, its sha256, when it was retrieved | the pipeline |
| `derived.json` | Every file shipped in `public/data/brain` and `public/images`: sha256, the step that made it, its inputs, parameters | the pipeline |
| `reference_keys.yml` | Citation key → DOI, the only hand-typed part of the bibliography | hand |
| `references.bib`, `references.json` | The bibliography, fetched from Crossref by DOI | `fetch_references.py` |
| `LICENSES/` | Full licence text of each source | copied from the sources |
| `REVIEW.md` | What a human has checked, and when | hand |
| `schema/` | JSON Schemas for the files above and for the site's texts | hand |
| `verify.py` | Runs every check below | hand |
| `atlas_facts.py` | Prints the atlas overlap numbers that some texts quote | hand |
| `check_freesurfer_origin.py` | Compares the surfaces and Destrieux labels we use with FreeSurfer's own fsaverage5 archive | hand |
| `check_neuroquery_origin.py` | Compares the model archive we use with the copy the neuroquery package downloads from OSF | hand |
| `fetch_references.py`, `render_readme.py` | Build the bibliography and the generated parts of this README | hand |

The site's texts live in `src/content/brain/*.json`. Each factual text there
has an `id`, a list of `refs` (keys of `references.bib`) and a review
`status`.

## Verify

```bash
python3 -m venv .venv && .venv/bin/pip install -r sources/requirements.txt
.venv/bin/python sources/verify.py            # all checks
.venv/bin/python sources/verify.py --strict   # as for a production release
.venv/bin/python sources/verify.py --offline  # without the network
```

It checks that the files are valid, that every shipped file matches
`derived.json`, that every input traces back to `lock.json` and
`registry.yml`, that every DOI resolves and its Crossref title matches, that
the source URLs respond, that every redistributed source allows it, and the
review status of every text. The same command runs on GitHub for every push
and pull request (`.github/workflows/verify-sources.yml`).

## Rebuild the data

```bash
cd pipeline
python3 -m venv .venv
.venv/bin/pip install -r requirements.lock
.venv/bin/python build_brain_data.py
```

The pipeline downloads only what `registry.yml` lists and refuses any file
whose sha256 differs from `lock.json`. To prove the shipped files can be
reproduced from scratch (fresh environment, fresh downloads, byte-for-byte
comparison):

```bash
.venv/bin/python sources/verify.py --rebuild
```

## Sources

<!-- BEGIN GENERATED sources -->
### NeuroQuery pre-trained model

- **Id:** `neuroquery-model` (model)
- **Used for:** Predicts, for each activity's query text, the brain map shown on the site.
- **From:** neuroquery (GitHub organisation); licence copyright holder: jeromedockes. <https://github.com/neuroquery/neuroquery_data>
- **Version:** neuroquery_data commit 4580f86267fb7c14ac1f601e298cbed898d79f2d (committed 2021-09-24)
- **Licence:** `BSD-3-Clause`, text in [LICENSES/BSD-3-Clause-neuroquery-data.txt](LICENSES/BSD-3-Clause-neuroquery-data.txt). As stated by the source: “BSD 3-Clause License. Copyright (c) 2019, jeromedockes”
- **Shipped on the site (as derived files):** yes
- **Cite:** Dockès et al. (2020). NeuroQuery, comprehensive meta-analysis of human brain mapping. *eLife* [doi:10.7554/elife.53385](https://doi.org/10.7554/elife.53385)
- **Checked:** 2026-12-02 (fetched). LICENSE at the pinned commit read through the GitHub API (first line 'BSD 3-Clause License'; the API reports spdx_id BSD-3-Clause). neuroquery_model/README.md at the same commit gives the training corpus size: 'n : number of studies in the training corpus = 13459'. The archive's sha256 is in lock.json.
- **Notes:** The neuroquery package's own downloader points to https://osf.io/598tj/download, which returned HTTP 500 earlier on 2026-12-02, so the pipeline takes neuroquery_model.zip from the authors' GitHub data repository instead. Later the same day OSF answered again and sources/check_neuroquery_origin.py compared the two: 14 files in each, all with identical sha256. The licence covers the model files; the maps we ship are outputs computed from them, and no separate statement about outputs was found.

### neuroquery (Python package)

- **Id:** `neuroquery` (software)
- **Used for:** Loads the model and turns a query text into a brain map (a z-score volume).
- **From:** Jérôme Dockès (copyright holder in the package's LICENSE). <https://github.com/neuroquery/neuroquery>
- **Version:** 1.1.0
- **Licence:** `BSD-3-Clause`, text in [LICENSES/BSD-3-Clause-neuroquery.txt](LICENSES/BSD-3-Clause-neuroquery.txt). As stated by the source: “BSD 3-Clause License. Copyright (c) 2019, Jérôme Dockès”
- **Shipped on the site (as derived files):** no
- **Cite:** Dockès et al. (2020). NeuroQuery, comprehensive meta-analysis of human brain mapping. *eLife* [doi:10.7554/elife.53385](https://doi.org/10.7554/elife.53385)
- **Checked:** 2026-12-02 (package-metadata). Installed distribution neuroquery 1.1.0: METADATA has 'Classifier: License :: OSI Approved :: BSD License' and 'Project-URL: Source code, https://github.com/neuroquery/neuroquery'; the bundled licenses/LICENSE starts 'BSD 3-Clause License'.
- **Notes:** Not redistributed: only used to run the offline pipeline.

### nilearn (Python package)

- **Id:** `nilearn` (software)
- **Used for:** Samples each brain volume on the cortical surface (vol_to_surf) and reads surface files.
- **From:** The nilearn developers (copyright holder in the package's LICENSE). <https://github.com/nilearn/nilearn>
- **Version:** 0.14.1
- **Licence:** `BSD-3-Clause`, text in [LICENSES/BSD-3-Clause-nilearn.txt](LICENSES/BSD-3-Clause-nilearn.txt). As stated by the source: “License-Expression: BSD-3-Clause”
- **Shipped on the site (as derived files):** no
- **Checked:** 2026-12-02 (package-metadata). Installed distribution nilearn 0.14.1: METADATA 'License-Expression: BSD-3-Clause' and 'Project-URL: Development, https://github.com/nilearn/nilearn'; bundled licenses/LICENSE starts 'Copyright (c) The nilearn developers.'
- **Notes:** Not redistributed. It also ships the fsaverage5 files (see the fsaverage5 entry). No publication is cited for it: none was looked up.

### fsaverage5 cortical surfaces (FreeSurfer average subject)

- **Id:** `fsaverage5` (mesh)
- **Used for:** The 3D brain: folded (pial) and inflated surfaces, the sulcal depth shading, and the white surface used when sampling volumes.
- **From:** FreeSurfer, Laboratory for Computational Neuroimaging, Martinos Center for Biomedical Imaging; licensor: The General Hospital Corporation (MGH). <https://github.com/freesurfer/freesurfer>
- **Version:** as shipped in nilearn 0.14.1 (GIfTI conversions); same geometry as FreeSurfer's fsaverage5.tar.gz (repository commit 574afc7b1903b1908ef5bacb62e8fbafc91a2261, distribution/average/fsaverage5.tar.gz, git-annex key SHA256E-s72198617--d36756e40c53e920749ee19314c35f90b37a32e74e96d1aedb46ed273a7c7020.tar.gz)
- **Licence:** `LicenseRef-FreeSurfer-1.0`, text in [LICENSES/FreeSurfer-1.0.txt](LICENSES/FreeSurfer-1.0.txt). As stated by the source: “FreeSurfer Software License Agreement ("Agreement") Version 1.0 (February 2011)”
- **Shipped on the site (as derived files):** yes
- **Cite:** Fischl et al. (1999). High-resolution intersubject averaging and a coordinate system for the cortical surface. *Human Brain Mapping* [doi:10.1002/(sici)1097-0193(1999)8:4<272::aid-hbm10>3.0.co;2-4](https://doi.org/10.1002/(sici)1097-0193(1999)8:4<272::aid-hbm10>3.0.co;2-4)
- **Cite:** Fischl et al. (1999). Cortical Surface-Based Analysis. *NeuroImage* [doi:10.1006/nimg.1998.0396](https://doi.org/10.1006/nimg.1998.0396)
- **Checked:** 2026-12-02 (fetched). nilearn 0.14.1's bundled description (datasets/description/fsaverage5.rst) says: 'Fsaverage5 standard surface as distributed with Freesurfer'. The FreeSurfer repository at commit 574afc7b1903b1908ef5bacb62e8fbafc91a2261 lists distribution/average/fsaverage5.tar.gz, and its LICENSE.txt Part B grants, for 'the software, and data, if any', 'a royalty-free, non-exclusive license to use, reproduce, make derivative works of, display and distribute the Software' with conditions (b) to (d). File hashes are in lock.json. Comparison run on 2026-12-02 with sources/check_freesurfer_origin.py against the archive downloaded from FreeSurfer's annex (72198617 bytes, sha256 matching the annex key): for pial, inflated and white surfaces of both hemispheres, faces identical and maximum coordinate difference 0.000000 mm; sulcal depth maximum difference 0.000000.
- **Notes:** Two things a reviewer should know. (1) nilearn's own description file states 'License: unknown' for fsaverage5; the FreeSurfer licence is applied here because FreeSurfer distributes fsaverage5 under it. (2) The SPDX licence list (data release dated 2026-11-25) has no entry for the FreeSurfer licence, hence the LicenseRef id. Conditions followed: the licence text is shipped with the required MGH notice in front, modified files are marked as modified, and the site says the data is not for clinical use (licence section 4). Which numbered FreeSurfer release nilearn's developers converted the files from was not looked up; the comparison above ties them to the archive in FreeSurfer's repository at the stated commit.

### Destrieux atlas (aparc.a2009s) on fsaverage5

- **Id:** `destrieux-2009` (atlas)
- **Used for:** Fine anatomical labels: region names on hover, the 'where the map falls' lists, the lobes layer (grouped with pipeline/lobes.yml) and the medial-wall mask.
- **From:** FreeSurfer (files hosted on NITRC; URLs taken from nilearn 0.14.1's fetch_atlas_surf_destrieux). <https://github.com/freesurfer/freesurfer>
- **Version:** NITRC file ids 9343 (lh) and 9342 (rh); byte-identical to label/?h.aparc.a2009s.annot in FreeSurfer's fsaverage5.tar.gz (repository commit 574afc7b1903b1908ef5bacb62e8fbafc91a2261, distribution/average/fsaverage5.tar.gz, git-annex key SHA256E-s72198617--d36756e40c53e920749ee19314c35f90b37a32e74e96d1aedb46ed273a7c7020.tar.gz)
- **Licence:** `LicenseRef-FreeSurfer-1.0`, text in [LICENSES/FreeSurfer-1.0.txt](LICENSES/FreeSurfer-1.0.txt). As stated by the source: “FreeSurfer Software License Agreement ("Agreement") Version 1.0 (February 2011)”
- **Shipped on the site (as derived files):** yes
- **Cite:** Destrieux et al. (2010). Automatic parcellation of human cortical gyri and sulci using standard anatomical nomenclature. *NeuroImage* [doi:10.1016/j.neuroimage.2010.06.010](https://doi.org/10.1016/j.neuroimage.2010.06.010)
- **Checked:** 2026-12-02 (fetched). nilearn 0.14.1 source (datasets/atlas.py) builds the URLs from 'https://www.nitrc.org/frs/download.php/' and ids {'lh annot': 9343, 'rh annot': 9342}; its bundled description says the parcellation is 'distributed with Freesurfer ... in fsaverage5 standard surface space'. The Crossref abstract of Destrieux et al. 2010 says 'This parcellation is available in the FreeSurfer package.' Licence grant: see the fsaverage5 entry. File hashes are in lock.json. Comparison run on 2026-12-02 with sources/check_freesurfer_origin.py: both annotation files have the same sha256 as fsaverage5/label/lh.aparc.a2009s.annot and rh.aparc.a2009s.annot inside FreeSurfer's fsaverage5.tar.gz.
- **Notes:** nilearn's description file states 'License: unknown' for this atlas; the FreeSurfer licence is applied because the atlas is distributed with FreeSurfer, in the same archive as the surfaces.

### Yeo 2011 7-network parcellation (1000 subjects) on fsaverage5

- **Id:** `yeo2011-7networks` (atlas)
- **Used for:** The Networks layer and the per-activity network shares.
- **From:** Computational Brain Imaging Group (CBIG). <https://github.com/ThomasYeoLab/CBIG>
- **Version:** CBIG commit 634f676630929a71297852d01dd92a287103e861 (committed 2026-10-01)
- **Licence:** `MIT`, text in [LICENSES/MIT-CBIG.txt](LICENSES/MIT-CBIG.txt). As stated by the source: “Copyright (c) 2016 Computational Brain Imaging Group (CBIG). Permission is hereby granted, free of charge, ...”
- **Shipped on the site (as derived files):** yes
- **Cite:** Thomas Yeo et al. (2011). The organization of the human cerebral cortex estimated by intrinsic functional connectivity. *Journal of Neurophysiology* [doi:10.1152/jn.00338.2011](https://doi.org/10.1152/jn.00338.2011)
- **Checked:** 2026-12-02 (fetched). LICENSE.md at the pinned commit read through the GitHub API (MIT wording, 'Copyright (c) 2016 Computational Brain Imaging Group (CBIG)'). The folder's README names the reference (Yeo et al., J Neurophysiol 2011) and describes fsaverage5/label/?h.Yeo2011_7Networks_N1000.annot as 'the 7-network parcellation for 1000 subjects'. Network names come from 1000subjects_reference/7NetworksOrderedNames.csv at the same commit: 1 Visual, 2 Somatomotor, 3 Dorsal Attention, 4 Salience / Ventral Attention, 5 Limbic, 6 Control, 7 Default.
- **Notes:** The licence file is the repository's; the parcellation folder itself has no separate licence statement.

### magma colour map

- **Id:** `magma-colormap` (software)
- **Used for:** Colours of the activity maps: 32 stops sampled from part of magma are written to activities.json.
- **From:** Nathaniel J. Smith and Stefan van der Walt (as stated in the source file header). <https://github.com/BIDS/colormap>
- **Version:** matplotlib 3.11.2 ('magma'); values identical to BIDS/colormap colormaps.py at commit bc549477db0c12b54a5928087552ad2cf274980f
- **Licence:** `CC0-1.0`, text in [LICENSES/CC0-1.0.txt](LICENSES/CC0-1.0.txt). As stated by the source: “This file and the colormaps in it are released under the CC0 license / public domain dedication. We would appreciate credit if you use or redistribute these colormaps, but do not impose any legal restrictions.”
- **Shipped on the site (as derived files):** yes
- **Checked:** 2026-12-02 (fetched). Header of colormaps.py in BIDS/colormap at commit bc549477db0c12b54a5928087552ad2cf274980f read through the GitHub API. Its 256 magma values were compared with matplotlib 3.11.2's matplotlib.colormaps['magma'].colors: maximum absolute difference 0.0.
- **Notes:** The pipeline takes the values from matplotlib, whose own licence file (in the wheel) does not mention these colour maps; the CC0 statement is the original authors'. The authors ask for credit without requiring it; they are credited in sources/README.md.
<!-- END GENERATED sources -->

## Current build

<!-- BEGIN GENERATED outputs -->
- **Pipeline code:** commit `b53331dc05ec2741a9af99b0f723dc547710b816`
- **Environment:** Python 3.14.7, nilearn 0.14.1, neuroquery 1.1.0, nibabel 5.5.0, numpy 2.5.5, scipy 1.18.1, scikit-learn 1.9.1, pandas 3.1.2, matplotlib 3.11.2, pillow 13.0.0, PyYAML 6.0.4
- **Input files locked:** 13 (see `lock.json`)
- **Output files:** 44 (see `derived.json`): 28 × activity-map, 1 × activity-summary, 2 × atlas-destrieux, 2 × atlas-lobes, 2 × atlas-yeo7, 1 × manifest, 1 × mesh-faces, 4 × mesh-positions, 2 × mesh-sulcal-depth, 1 × static-image
<!-- END GENERATED outputs -->

## Report an error

If a source, a licence, a citation or a sentence on the site looks wrong,
please open an issue:
<https://github.com/maellacour/lab-experiments/issues>.
