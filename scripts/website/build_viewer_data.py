"""Build website/static/js/data.js and website/static/images/demo/*.webp for the interactive demo and the gallery.

Masks are traced from the COCO RLEs into SVG paths, so the page needs no server and no mask decoder.

  python scripts/website/build_viewer_data.py --gt <test annotations, COCO json> --images <test image folder> \
      --sam3 <S.results.json.gz> --astra <S.results.json.gz> --sam3ft <S.results.json.gz>

Each prediction is stored as [path, index of the instance it matches or -1, IoU]. A match is one-to-one with IoU of at
least 0.5, as for F1 in the paper; for a mask without a match, the IoU is its highest IoU with any instance.

Needs: numpy, opencv-python-headless, pillow, pycocotools.
"""
import argparse, collections, gzip, json, pathlib
import cv2
from PIL import Image
from pycocotools import mask as M

# Demo images (test image ids): each shows at least half of its object category's subpart categories, and for most of
# its subparts the three models' mean IoU (iou_union of the image-subpart pair) is at or above that subpart category's
# median over the test split. Among those, images with faces, watermarks, or visible annotation slips were skipped.
DEMO = [626, 612, 648, 783, 440, 177, 366, 26]
GRID = [766, 721, 796, 876, 445, 409, 29, 94, 315, 726, 574, 216]
UP = 4                                                              # trace at 4x for smooth outlines

ap = argparse.ArgumentParser()
MODELS = ("sam3", "astra", "sam3ft")
for a in ("gt", "images", *MODELS):
    ap.add_argument("--" + a, required=True)
args = ap.parse_args()
site = pathlib.Path(__file__).resolve().parents[2] / "website"
out = site / "static/images/demo"
for f in out.glob("*.webp"):
    f.unlink()


def path(rle):
    m = M.decode(rle)
    big = cv2.resize(m * 255, None, fx=UP, fy=UP, interpolation=cv2.INTER_LINEAR)
    big = cv2.GaussianBlur(big, (5, 5), 0)
    cs, _ = cv2.findContours((big > 127).astype("uint8"), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    d = ""
    for c in cs:
        c = cv2.approxPolyDP(c, 1.1, True)[:, 0]
        if len(c) >= 3:
            d += "M" + "L".join(f"{x / UP:.1f} {y / UP:.1f}".replace(".0", "") for x, y in c) + "Z"
    if not d:                                                       # a mask of a few pixels: draw its box
        x, y, w, h = (int(v) for v in M.toBbox(rle))
        d = f"M{x} {y}L{x + w} {y}L{x + w} {y + h}L{x} {y + h}Z"
    return d


def predictions(f):
    """{image id: {category id: query}}, with the evaluation's matching records."""
    r = json.load(gzip.open(f))
    assert r["match_iou"] == 0.5
    return {im["image_id"]: {q["category_id"]: q for q in im["queries"]} for im in r["images"] if im["image_id"] in DEMO}


def masks(q, an, im):
    ids = [a["id"] for a in an]
    assert q["error"] is None and sorted(g["ann_id"] for g in q["gt"]) == sorted(ids)
    keep = [p for p in q["predictions"] if p["kept"]]
    assert len(keep) == q["n_kept"] and all(p["rle"]["size"] == [im["height"], im["width"]] for p in keep)
    res = []
    for p in keep:
        hit = p["matched_gt"] is not None and p["matched_iou"] >= 0.5
        res.append([path(p["rle"]), ids.index(p["matched_gt"]) if hit else -1, round(p["matched_iou"] if hit else p["best_iou"], 2)])
    assert len({m[1] for m in res if m[1] >= 0}) == sum(m[1] >= 0 for m in res)
    return res


gt = json.load(open(args.gt))
names = {c["id"]: c["name"] for c in gt["categories"]}
images = {i["id"]: i for i in gt["images"]}
anns = collections.defaultdict(lambda: collections.defaultdict(list))
for a in gt["annotations"]:
    anns[a["image_id"]][a["category_id"]].append(a)
pred = {m: predictions(getattr(args, m)) for m in MODELS}


def record(i, with_pred):
    im = images[i]
    stem = pathlib.Path(im["file_name"]).stem
    Image.open(pathlib.Path(args.images) / (stem + ".JPEG")).convert("RGB").save(out / f"{stem}.webp", quality=86, method=6)
    cats = []
    for c, an in sorted(anns[i].items(), key=lambda kv: (-len(kv[1]), names[kv[0]])):
        e = {"name": names[c], "gt": [path(a["segmentation"]) for a in an]}
        if with_pred:
            for k in pred:
                e[k] = masks(pred[k][i][c], an, im)
        cats.append(e)
    return {"file": stem + ".webp", "w": im["width"], "h": im["height"], "object": cats[0]["name"].split("-")[0], "cats": cats}


data = {"demo": [record(i, True) for i in DEMO], "grid": [record(i, False) for i in GRID]}
(site / "static/js/data.js").write_text("window.SPINVENTORY = " + json.dumps(data, separators=(",", ":")) + ";\n")
for d in data["demo"]:
    n = sum(len(c["gt"]) for c in d["cats"])
    print(d["file"], d["object"], n, {m: (sum(p[1] >= 0 for c in d["cats"] for p in c[m]), sum(len(c[m]) for c in d["cats"])) for m in MODELS})
