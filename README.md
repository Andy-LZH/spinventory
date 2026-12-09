# SPINventory project page

Project page for *SPINventory: A Dataset for Subpart Instance Segmentation*, published at https://andy-lzh.github.io/spinventory/.

The page is static: no build step and only relative links. GitHub Pages serves the `main` branch, so a push updates the site within a minute or two.

## Preview

Open `index.html` in a browser, or run `python3 -m http.server` in this folder and open http://localhost:8000.

## Files

| Path | Content |
|---|---|
| `index.html` | All text and tables |
| `static/css/index.css`, `static/js/index.js` | Style, interactive demo, and annotation examples |
| `static/js/data.js`, `static/images/demo/` | Masks and images of the demo and examples, written by `tools/build_viewer_data.py` |
| `static/images/figures/` | Figures of the paper, written by `tools/render_figures.py` |

To change the demo or example images, edit the image ids `DEMO` and `GRID` in `tools/build_viewer_data.py` and run it again.
