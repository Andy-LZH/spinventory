"""Export the paper's figures for the web: plots as SVG, photo figures as WebP.

  python scripts/website/render_figures.py <manuscript repo>

Needs: pymupdf, pillow.
"""
import io, pathlib, sys
import pymupdf
from PIL import Image

src = pathlib.Path(sys.argv[1]) / "main/figures"
out = pathlib.Path(__file__).resolve().parents[2] / "website/static/images/figures"


def raster(name, width):
    p = pymupdf.open(src / f"{name}.pdf")[0]
    s = width / p.rect.width
    return Image.open(io.BytesIO(p.get_pixmap(matrix=pymupdf.Matrix(s, s)).tobytes("png"))).convert("RGB")


# Figure 1: four panels, cropped so that the captions can be HTML (fractions of the figure's width and height)
im = raster("intro_exemplars", 2400)
W, H = im.size
for n, (x0, y0) in {"boat": (0, 0), "biped": (817, 0), "bicycle": (0, 703), "reptile": (817, 703)}.items():
    k = W / 1600
    im.crop((round((x0 + 1) * k), round((y0 + 1) * k), round((x0 + 782) * k), round((y0 + 521) * k))).save(out / f"teaser_{n}.webp", quality=88, method=6)

for n in ("instance_count_histogram", "subpart_count_boxplots"):
    (out / f"{n}.svg").write_text(pymupdf.open(src / f"{n}.pdf")[0].get_svg_image(text_as_path=True))
