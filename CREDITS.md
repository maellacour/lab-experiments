# Credits and licences

Everything this site redistributes or builds on, with its licence. Full licence
texts that must travel with the data are in [`licenses/`](licenses/).

The brain data in `public/data/brain/` is **derived** from the sources below:
converted to raw arrays and quantised (positions to 16 bits, sulcal depth and
activation values to 8 bits). It is for education only and **not for clinical
use**.

## Brain data

| What | Used for | Source | Licence |
|---|---|---|---|
| fsaverage5 cortical surfaces (pial, inflated, sulcal depth) | The 3D brain | FreeSurfer, as shipped in [nilearn](https://nilearn.github.io) | [FreeSurfer Software License v1.0](licenses/FreeSurfer-LICENSE.txt) (modified, see notice at the top of that file) |
| Destrieux 2009 atlas (`aparc.a2009s`) on fsaverage5 | Anatomical labels; the lobes layer is derived from it | FreeSurfer, fetched by nilearn (`fetch_atlas_surf_destrieux`) | [FreeSurfer Software License v1.0](licenses/FreeSurfer-LICENSE.txt) |
| Lobes layer | Coarse anatomy | Derived here from Destrieux with a hand-written table (`pipeline/lobes.yml`) | Same as Destrieux |
| Yeo 2011, 7 networks (1000 subjects), fsaverage5 labels | Functional networks layer | [ThomasYeoLab/CBIG](https://github.com/ThomasYeoLab/CBIG) at commit `634f676` | [MIT](licenses/CBIG-LICENSE.md), © 2016 Computational Brain Imaging Group |
| NeuroQuery pre-trained model | Activity maps | [neuroquery](https://github.com/neuroquery/neuroquery) package; model from [neuroquery/neuroquery_data](https://github.com/neuroquery/neuroquery_data) at commit `4580f86` (same model as the OSF copy) | BSD-3-Clause, © 2019 Jérôme Dockès |
| Matplotlib "magma" colour map | Activation colours (stops exported to `activities.json`) | [Matplotlib](https://matplotlib.org) (colour map by Nathaniel Smith and Stéfan van der Walt) | CC0 |

## Citations

- Dockès J, Poldrack RA, Primet R, Gözükan H, Yarkoni T, Suchanek F, Thirion B,
  Varoquaux G (2020). NeuroQuery, comprehensive meta-analysis of human brain
  mapping. *eLife* 9:e53385. https://doi.org/10.7554/eLife.53385
- Fischl B, Sereno MI, Tootell RBH, Dale AM (1999). High-resolution
  intersubject averaging and a coordinate system for the cortical surface.
  *Human Brain Mapping* 8(4):272–284.
- Destrieux C, Fischl B, Dale A, Halgren E (2010). Automatic parcellation of
  human cortical gyri and sulci using standard anatomical nomenclature.
  *NeuroImage* 53(1):1–15. https://doi.org/10.1016/j.neuroimage.2010.06.010
- Yeo BTT, Krienen FM, Sepulcre J, et al. (2011). The organization of the
  human cerebral cortex estimated by intrinsic functional connectivity.
  *Journal of Neurophysiology* 106(3):1125–1165.
  https://doi.org/10.1152/jn.00338.2011

## Pipeline tools (not redistributed)

nilearn (BSD-3-Clause), nibabel (MIT), NumPy (BSD-3-Clause), Matplotlib
(Matplotlib licence, BSD-style), PyYAML (MIT). Exact versions are in
`pipeline/requirements.lock`.

## Web stack

Next.js (MIT), React (MIT), Tailwind CSS (MIT), next-themes (MIT),
lucide-react (ISC), Vercel Analytics (MPL-2.0). Fonts: Bricolage Grotesque,
Space Grotesk and Space Mono (SIL Open Font License 1.1), served by
`next/font`.
