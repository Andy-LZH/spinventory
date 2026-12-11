# SPINventory

*SPINventory: A Dataset for Subpart Instance Segmentation*, by Zhuoheng Li and Danna Gurari (University of Colorado Boulder).

**Paper:** [arXiv:2612.15866](https://arxiv.org/abs/2612.15866)  
**Project page:** https://andy-lzh.github.io/spinventory/

SPINventory is the first dataset with exhaustive subpart instance segmentation annotations for natural images: 111,468 instances across 9,170 images and 171 subpart categories. It refines the semantic masks of SPIN into instance masks, and its paper benchmarks 26 models on subpart instance segmentation.

## Dataset

The annotations and evaluation code will be released in this repository.

## Repository layout

| Path | Content |
|---|---|
| `website/` | The project page, published to GitHub Pages by `.github/workflows/pages.yml` on every push to `main` that changes it |
| `scripts/website/` | Scripts that write the page's demo data and figures |

## Citation

```bibtex
@misc{li2026spinventory,
  title         = {SPINventory: A Dataset for Subpart Instance Segmentation},
  author        = {Zhuoheng Li and Danna Gurari},
  year          = {2026},
  eprint        = {2612.15866},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CV},
  url           = {https://arxiv.org/abs/2612.15866}
}
```

## Project page

The page is static, with no build step and only relative links. To preview it, run `python3 -m http.server -d website` and open http://localhost:8000.

| Path | Content |
|---|---|
| `website/index.html` | All text and tables |
| `website/static/css/index.css`, `website/static/js/index.js` | Style, interactive demo, and annotation examples |
| `website/static/js/data.js`, `website/static/images/demo/` | Masks and images of the demo and examples, written by `scripts/website/build_viewer_data.py` |
| `website/static/images/figures/` | Figures of the paper, written by `scripts/website/render_figures.py` |

To change the demo or example images, edit the image ids `DEMO` and `GRID` in `scripts/website/build_viewer_data.py` and run it again.
