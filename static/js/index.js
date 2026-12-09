(() => {
  const DATA = window.SPINVENTORY;
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const SRC = "static/images/demo/";
  const MODELS = { sam3: "SAM3", astra: "GPT-6 Astra", sam3ft: "SAM3-FT" };
  // No reds: red hatching is reserved for predictions that match no instance
  const COLORS = ["#2f7fe6", "#ffc61a", "#35b34a", "#a24bd6", "#22c3d6", "#ff8a1f", "#f25fd0", "#9acd32", "#0f9d84", "#b9a1ff",
    "#b0723a", "#5ad1a0", "#4b5bd1", "#ffb27a", "#8a8f1e", "#7fd0ff"];

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const a in attrs) e.setAttribute(a, attrs[a]); return e; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
  const total = (img) => sum(img.cats, (c) => c.gt.length);
  const area = (d) => {                         // of the bounding box, to draw small masks on top of large ones
    const n = d.match(/[\d.]+/g).map(Number), x = n.filter((_, i) => i % 2 === 0), y = n.filter((_, i) => i % 2);
    return (Math.max(...x) - Math.min(...x)) * (Math.max(...y) - Math.min(...y));
  };
  // Instances of one image, with stable colors
  const instances = (img) => {
    const list = [];
    img.cats.forEach((c, ci) => c.gt.forEach((d, i) => list.push({ d, ci, i, key: `${ci}.${i}`, color: COLORS[list.length % COLORS.length], area: area(d) })));
    return list;
  };
  const bySize = (a, b) => b.area - a.area;
  const photo = (img, alt) => { const i = el("img"); i.src = SRC + img.file; i.alt = alt; i.width = img.w; i.height = img.h; i.draggable = false; return i; };
  const canvas = (img) => svgEl("svg", { viewBox: `0 0 ${img.w} ${img.h}`, "aria-hidden": "true" });
  const mask = (m, cls) => {
    const p = svgEl("path", { d: m.d, class: "mask " + (cls || ""), fill: m.color, stroke: m.color });
    p.dataset.k = m.key;
    return p;
  };
  const add = (svg, m, cls) => {
    const p = mask(m, cls);
    if (m.area < 900) { const h = svgEl("path", { d: m.d, class: "near" }); h.dataset.k = m.key; svg.append(h); }   // wider area to point at
    svg.append(p);
    return p;
  };

  /* ---------- Interactive demo ---------- */
  const HINT = $("hint").textContent;
  let current, patterns = 0;

  function truth(img) {
    const svg = canvas(img);
    instances(img).sort(bySize).forEach((m) => add(svg, m));
    return svg;
  }
  // Predictions of one model over the ground truth
  function predicted(img, model) {
    const svg = canvas(img), gt = instances(img), found = new Set(), id = `hatch${patterns++}`, s = img.w / 500, items = [];
    const defs = svgEl("defs", {}), pat = svgEl("pattern", { id, width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: `rotate(45) scale(${s})` });
    pat.append(svgEl("rect", { width: 7, height: 7, fill: "#ff2d2d", "fill-opacity": .28 }), svgEl("rect", { width: 2.6, height: 7, fill: "#ff2d2d" }));
    defs.append(pat); svg.append(defs);
    img.cats.forEach((c, ci) => {
      c[model].forEach(([d, g, iou], i) => {
        const hit = gt.find((m) => m.ci === ci && m.i === g);
        if (hit) { found.add(hit.key); items.push({ d, key: hit.key, color: hit.color, area: area(d) }); }
        else items.push({ d, key: `${model}.${ci}.${i}`, area: area(d), extra: true });
      });
    });
    gt.filter((m) => !found.has(m.key)).sort(bySize).forEach((m) => add(svg, m, "ghost"));   // invisible, so that a missed instance can be pointed at
    items.sort(bySize).forEach((m) => {
      const p = add(svg, m, m.extra ? "extra" : "");
      if (m.extra) { p.setAttribute("fill", `url(#${id})`); p.setAttribute("stroke", "#ff2d2d"); }
    });
    gt.forEach((m) => {
      for (const cls of ["halo", "line"]) { const p = svgEl("path", { d: m.d, class: `gt-${cls}${found.has(m.key) ? "" : " missed"}` }); p.dataset.k = m.key; svg.append(p); }
    });
    svg.dataset.summary = items.length ? `${found.size} of ${plural(gt.length, "instance")} matched` + (items.length > found.size ? `, ${plural(items.length - found.size, "extra mask")}` : "") : "No mask returned";
    return svg;
  }
  function describe(key) {
    const img = current, k = key.split(".");
    if (MODELS[k[0]]) {
      const c = img.cats[k[1]];
      return `${c.name}: this ${MODELS[k[0]]} mask matches no instance (highest IoU ${c[k[0]][k[2]][2].toFixed(2)}).`;
    }
    const c = img.cats[k[0]], i = Number(k[1]);
    const iou = Object.keys(MODELS).map((m) => { const p = c[m].find((q) => q[1] === i); return `${MODELS[m]} ${p ? p[2].toFixed(2) : "missed"}`; });
    return `${c.name}, instance ${i + 1} of ${c.gt.length}. IoU: ${iou.join(", ")}.`;
  }
  function light(key) {
    $("viewer").querySelectorAll("svg").forEach((s) => {
      const on = key ? [...s.querySelectorAll(`[data-k="${key}"]`)] : [];
      s.querySelectorAll(".lit").forEach((p) => p.classList.remove("lit"));
      on.forEach((p) => p.classList.add("lit"));
      s.classList.toggle("hl", on.length > 0);
    });
    $("hint").textContent = key ? describe(key) : HINT;
  }

  function panel(img, title, svg, summary) {
    const f = el("figure"), box = el("div", "shot"), cap = el("figcaption");
    box.style.aspectRatio = `${img.w} / ${img.h}`;
    box.append(photo(img, `${title}: ${summary}`), svg);
    cap.append(el("b", "", title), " " + summary);
    f.append(box, cap);
    return f;
  }
  function select(i) {
    const img = DATA.demo[i], quad = el("div", "quad");
    current = img;
    [...$("thumbs").children].forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    quad.append(panel(img, "Ground truth", truth(img), plural(total(img), "instance")));
    for (const m in MODELS) { const s = predicted(img, m); quad.append(panel(img, MODELS[m], s, s.dataset.summary)); }
    $("viewer").replaceChildren(quad);
    light("");
  }
  DATA.demo.forEach((img, i) => {
    const b = el("button"), t = photo(img, "");
    b.type = "button"; b.append(t, img.object);
    b.addEventListener("click", () => select(i));
    $("thumbs").append(b);
  });
  $("outline").addEventListener("change", (e) => $("viewer").classList.toggle("no-outline", !e.target.checked));
  const keyAt = (e) => (e.target.dataset && e.target.dataset.k) || "";
  $("viewer").addEventListener("pointerover", (e) => light(keyAt(e)));
  $("viewer").addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") light(""); });
  select(0);

  /* ---------- Annotation examples: point at a subpart to bring it out ---------- */
  class Spotlight {
    constructor(host, img, crop, onChange) {
      this.img = img; this.onChange = onChange; this.list = instances(img);
      this.box = el("div", "shot spot"); this.svg = canvas(img); this.tip = el("span", "tip");
      this.shade = svgEl("path", { class: "shade", "fill-rule": "evenodd" });
      if (crop) this.svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
      else this.box.style.aspectRatio = `${img.w} / ${img.h}`;
      this.svg.append(this.shade);
      this.paths = new Map([...this.list].sort(bySize).map((m) => [m.key, add(this.svg, m)]));
      this.box.append(photo(img, `${img.object} with ${plural(total(img), "subpart instance")}`), this.svg, this.tip);
      host.append(this.box);
      this.box.addEventListener("pointerover", (e) => this.show(keyAt(e)));
      this.box.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") this.show(""); });
    }
    // key: "category.instance", "category" for all of its instances, or "" for none
    show(key) {
      if (key === this.key) return;
      this.key = key;
      const [ci, i] = key.split("."), on = this.list.filter((m) => key && m.ci === Number(ci) && (i === undefined || m.i === Number(i)));
      this.svg.classList.toggle("hl", on.length > 0);
      this.paths.forEach((p, k) => { p.classList.toggle("lit", on.some((m) => m.key === k)); p.classList.toggle("kin", on.length > 0 && k.split(".")[0] === ci); });
      this.shade.setAttribute("d", on.length ? `M0 0H${this.img.w}V${this.img.h}H0Z` + on.map((m) => m.d).join("") : "");
      this.tip.hidden = !on.length;
      if (on.length) {
        const c = this.img.cats[ci], r = this.box.getBoundingClientRect(), p = this.paths.get(on[0].key).getBoundingClientRect();
        this.tip.textContent = c.name + (i === undefined ? `, ${plural(c.gt.length, "instance")}` : c.gt.length > 1 ? `, instance ${Number(i) + 1} of ${c.gt.length}` : "");
        const w = this.tip.offsetWidth, h = this.tip.offsetHeight, x = p.left - r.left + p.width / 2 - w / 2;
        const above = p.top - r.top - h - 8, below = p.bottom - r.top + 8;
        this.tip.style.left = Math.max(6, Math.min(r.width - w - 6, x)) + "px";
        this.tip.style.top = (above >= 6 ? above : below + h < r.height - 6 ? below : 6) + "px";
      }
      if (this.onChange) this.onChange(key);
    }
  }

  const modal = $("modal");
  let shown = 0;
  const info = (img) => `${plural(total(img), "instance")}, ${img.cats.length} categories`;
  function open(n) {
    shown = (n + DATA.grid.length) % DATA.grid.length;
    const img = DATA.grid[shown], rows = [];
    $("modal-title").replaceChildren(el("b", "", img.object), " " + info(img));
    $("modal-image").replaceChildren();
    $("modal-image").style.setProperty("--ratio", img.w / img.h);
    if (!modal.open) modal.showModal();
    const spot = new Spotlight($("modal-image"), img, false, (key) => {
      rows.forEach((r, ci) => r.classList.toggle("on", key !== "" && key.split(".")[0] === String(ci)));
      const r = key.includes(".") && rows[key.split(".")[0]], list = $("cats");
      if (r && (r.offsetTop < list.scrollTop || r.offsetTop + r.offsetHeight > list.scrollTop + list.clientHeight)) list.scrollTop = r.offsetTop - list.clientHeight / 2;
    });
    img.cats.forEach((c, ci) => {
      const r = el("button"), dots = el("span", "dots");
      r.type = "button";
      spot.list.filter((m) => m.ci === ci).forEach((m) => { const d = el("i"); d.style.background = m.color; dots.append(d); });
      r.append(el("span", "", c.name), dots);
      r.setAttribute("aria-label", `${c.name}, ${plural(c.gt.length, "instance")}`);
      for (const t of ["pointerenter", "focus", "click"]) r.addEventListener(t, () => spot.show(String(ci)));
      rows.push(r);
    });
    $("cats").replaceChildren(...rows);
    $("cats").onpointerleave = (e) => { if (e.pointerType === "mouse") spot.show(""); };
    $("cats").scrollTop = 0;
  }
  DATA.grid.forEach((img, n) => {
    const card = el("div", "card"), foot = el("div", "foot"), text = el("p"), b = el("button", "btn", "Open");
    let touch = false;
    const spot = new Spotlight(card, img, true);
    spot.box.addEventListener("pointerdown", (e) => { touch = e.pointerType !== "mouse"; });
    spot.box.addEventListener("click", () => { if (!touch) open(n); });
    b.type = "button"; b.setAttribute("aria-label", `Open the ${img.object} image, ${info(img)}`);
    b.addEventListener("click", () => open(n));
    text.append(el("b", "", img.object), info(img));
    foot.append(text, b); card.append(foot);
    $("grid").append(card);
  });
  $("prev").addEventListener("click", () => open(shown - 1));
  $("next").addEventListener("click", () => open(shown + 1));
  $("modal-close").addEventListener("click", () => modal.close());
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.close(); });
  modal.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") open(shown - 1); if (e.key === "ArrowRight") open(shown + 1); });

  $("copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("bib").textContent); $("copy").textContent = "Copied"; }
    catch { getSelection().selectAllChildren($("bib")); $("copy").textContent = "Press Ctrl/Cmd+C"; }
    setTimeout(() => { $("copy").textContent = "Copy"; }, 2000);
  });
})();
