// HUD: everything drawn over the 3D view.
import { createScene, MODEL } from "./scene.js";
import { openIfc } from "./open.js";
import { addFile, removeFile, propsOf, NOWHERE } from "./model.js";
import { OF_TYPE } from "./ifc-read.js";
import { buildIndex, legend } from "./color.js";
import { t, lang, locale, setLang } from "./i18n.js";

const $ = (s) => document.querySelector(s), body = document.body, make = (t, c, h = "") => { const e = document.createElement(t); if (c) e.className = c; e.innerHTML = h; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const I = {
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 21 21", open: "M3 19V5h6l2 2.5h8V10M3 19l3-9h16l-3 9z", chev: "M9 5l7 7-7 7", eye: "M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7s-7-2-10-7M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6", eyeoff: "M4 4l16 16M9 5.600A9 9 0 0 1 12 5c3.5 0 7 2 10 7a18 18 0 0 1-3 3.700M6 7.500A17 17 0 0 0 2 12c3 5 6.5 7 10 7a10 10 0 0 0 5-1.4",
  select: "M5 3l14 8-6 1.800L10 19z", measure: "M3 16 16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2", cut: "M4 8l8-4 8 4v8l-8 4-8-4zM2 12h20", isolate: "M8 8h8v8H8zM3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4", all: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", fit: "M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M12 9v6M9 12h6",
  persp: "M4 7l9-3v16l-9-3zM13 4l7 4v8l-7 4", ortho: "M4 8h11v12H4zM4 8l5-4h11v12l-5 4M15 8l5-4", style: "M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12v9M12 12L4 7.5", left: "M14 6l-6 6 6 6", tree: "M4 5h6M4 12h4M12 12h8M12 19h8M6 5v14h6", plan: "M3 14h18M5 14V6h14v8M7 18h10", flip: "M4 8h14l-4-4M20 16H6l4 4", x: "M6 6l12 12M18 6L6 18", color: "M12 3c4 4.700 6 7.900 6 11a6 6 0 0 1-12 0c0-3.100 2-6.300 6-11M9 14a3 3 0 0 0 3 3", theme: "M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18", keys: "M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M8 14h8", min: "M5 12h14", max: "M6 6h12v12H6z", copy: "M8 8h12v12H8zM4 16V4h12",
};
const icon = (k) => `<svg class="i" viewBox="0 0 24 24"><path d="${I[k]}"/></svg>`;
const btn = (k, tip, fn, cls = "ic") => { const b = make("button", cls, icon(k)); b.dataset.tip = tip; b.setAttribute("aria-label", tip.split("  ")[0]); b.onclick = fn; return b; };

// ---- units: everything is stored in metres
const UNITS = { mm: [1000, 0], cm: [100, 1], m: [1, 2] }; let unit = localStorage.unit in UNITS ? localStorage.unit : "cm";
const num = (v, d) => v.toLocaleString(locale, { minimumFractionDigits: d, maximumFractionDigits: d }), len = (v, u = true) => num(v * UNITS[unit][0], UNITS[unit][1]) + (u ? " " + unit : "");
const show = (v) => v === true ? t("Yes") : v === false ? t("No") : v === NOWHERE ? t(v) : v === "" || v == null ? "—" : v?.u === "len" ? len(v.v) : v?.u === "m3" ? (v.v && Math.abs(v.v) < 0.01 ? num(v.v * 1e6, 0) + " cm³" : num(v.v, 3) + " m³") : v?.u === "m2" ? (v.v && Math.abs(v.v) < 0.1 ? num(v.v * 1e4, 1) + " cm²" : num(v.v, 2) + " m²") : v?.u === "deg" ? num(v.v, 1) + "°" : typeof v === "number" ? v.toLocaleString(locale) : v;

const scene = createScene($("#view"));
const side = (id) => { const r = $(id).getBoundingClientRect(); return r.width ? r.width + 24 : 12; };
scene.insets = () => ({ l: Math.max(side("#tree"), side("#color")), r: side("#props"), t: 60, b: S.cut ? 130 : 74 });
const S = { data: { files: new Map(), storeys: [], elements: [] }, byId: new Map(), ids: [], groups: null, rows: [], box: null, spaces: new Set(), sel: new Set(), hid: new Set(), mode: "storey", open: new Set(), q: "", tool: "select", ortho: false, style: "edges", cut: null, dims: [], from: null, hover: null, index: null, tint: null, last: "@Class", legend: null, picking: false };

// ---- selection and visibility
const apply = () => { S.box = S.sel.size ? scene.boxOf(S.sel) : null; scene.setState({ selected: S.sel, hidden: S.hid, style: S.style }); renderTree(); renderProps(); renderColor(); renderDock(); };
function select(ids, add) { if (!add) S.sel = new Set(ids); else { S.sel = new Set(S.sel); for (const i of ids) S.sel.has(i) && ids.length === 1 ? S.sel.delete(i) : S.sel.add(i); } apply(); }
function setHidden(ids, v) { S.hid = new Set(S.hid); for (const i of ids) v ? S.hid.add(i) : S.hid.delete(i); if (v) S.sel = new Set([...S.sel].filter((i) => !S.hid.has(i))); apply(); }
const hideSel = () => S.sel.size && setHidden(S.sel, true), isolate = () => { if (S.sel.size) { S.hid = new Set(S.ids.filter((i) => !S.sel.has(i))); apply(); scene.fit(S.sel); } }, showAll = () => { S.hid = S.spaces; apply(); }, fit = () => scene.fit(S.sel.size ? S.sel : null);

// one line of the tree or of the colour legend: click selects, double click frames, the eye hides
function rowEl(name, ids, lead, { cls = "", pad = 2, extra, count = true } = {}) {
  const off = ids.every((i) => S.hid.has(i)), r = make("div", `row${cls}${off ? " off" : ""}${ids.every((i) => S.sel.has(i)) ? " sel" : ""}`, `${lead}<span class="n">${esc(name)}</span>`); r.style.paddingLeft = pad + "px"; r.tabIndex = 0;
  if (extra) r.append(extra); r.append(btn(off ? "eyeoff" : "eye", t(off ? "Show" : "Hide"), (ev) => { ev.stopPropagation(); setHidden(ids, !off); }, "act eye")); if (count) r.append(make("span", "c", num(ids.length, 0)));
  r.onclick = (ev) => select(ids, ev.ctrlKey || ev.shiftKey); r.ondblclick = () => scene.fit(new Set(ids));
  r.onkeydown = (ev) => { if (ev.target !== r) return; if (ev.key === "Enter") r.click(); if (ev.key === "ArrowDown") r.nextElementSibling?.focus(); if (ev.key === "ArrowUp") r.previousElementSibling?.focus(); }; return r;
}

// ---- tree: grouped once per mode and search; only the lines on screen exist, so size does not matter
const MODES = { storey: ["Level", (e) => e.storey], cls: ["Class", (e) => e.cls], model: ["Model", (e) => S.data.files.get(e.m).name] };
const reveal = (id) => { const e = S.byId.get(id), a = MODES[S.mode][1](e); S.open.add(a); if (S.mode !== "cls") S.open.add(a + "\0" + e.cls); };
const matches = (e) => !S.q || e.hay.includes(S.q), ROW = 26;
function regroup() {
  S.groups = new Map(); for (const e of S.data.elements) if (matches(e)) { const a = MODES[S.mode][1](e), b = S.mode === "cls" ? "" : e.cls; let g = S.groups.get(a); if (!g) S.groups.set(a, g = new Map()); const l = g.get(b); l ? l.push(e.id) : g.set(b, [e.id]); }
  if (S.mode === "storey") { const at = (n) => n === NOWHERE ? -1 : S.data.storeys.findIndex((s) => s.name === n); S.groups = new Map([...S.groups].sort((x, y) => at(y[0]) - at(x[0]))); } renderTree(); // top storey first, as in the building
}
function renderTree() {
  const rows = [], open = (k) => S.open.has(k) || (S.q && S.groups.size < 40 && !S.open.has("-" + k)); const leaves = (ids, d) => { for (const i of ids) rows.push({ d, ids: [i], leaf: true }); };
  for (const [a, sub] of S.groups) {
    rows.push({ d: 0, key: a, name: a, ids: sub.size === 1 ? [...sub.values()][0] : [...sub.values()].flat(), open: open(a), storey: S.mode === "storey" && S.data.storeys.find((s) => s.name === a) }); if (!open(a)) continue;
    for (const [b, ids] of [...sub].sort((x, y) => x[0].localeCompare(y[0]))) { if (!b) { leaves(ids, 1); continue; } const k = a + "\0" + b; rows.push({ d: 1, key: k, name: b, ids, open: open(k) }); if (open(k)) leaves(ids, 2); }
  }
  S.rows = rows; paintRows(); renderRead();
}
function paintRows() {
  const el = $("#rows"), from = Math.max(0, Math.floor(el.scrollTop / ROW) - 8), part = S.rows.slice(from, from + Math.ceil((el.clientHeight || 600) / ROW) + 16), pad = (n) => { const e = make("div"); e.style.height = n * ROW + "px"; return e; };
  if (!S.rows.length) return el.replaceChildren(make("div", "none", esc(t("Nothing found for “{0}”.", S.q))));
  el.replaceChildren(pad(from), ...part.map((x) => {
    const e = x.leaf && S.byId.get(x.ids[0]), extra = x.storey ? btn("plan", t("Plan cut at 1.20 m"), (ev) => { ev.stopPropagation(); planCut(x.storey); }, "act") : S.mode === "model" && !x.d ? btn("x", t("Close this model"), (ev) => { ev.stopPropagation(); closeModel(S.byId.get(x.ids[0]).m); }, "act") : e?.tag ? make("span", "c", esc(e.tag)) : null;
    const r = rowEl(e ? e.name : show(x.name), x.ids, `<span class="chev">${x.leaf ? "" : icon("chev")}</span>`, { cls: ` g${x.d}${x.leaf ? " leaf" : ""}${x.open ? " open" : ""}`, pad: x.d * 13 + 2, extra, count: !x.leaf }), pickRow = r.onclick;
    const toggle = () => { x.open ? (S.open.delete(x.key), S.open.add("-" + x.key)) : (S.open.add(x.key), S.open.delete("-" + x.key)); renderTree(); };
    r.setAttribute("role", "treeitem"); if (!x.leaf) r.setAttribute("aria-expanded", x.open); r.onclick = (ev) => { if (!x.leaf && ev.target.closest(".chev")) return toggle(); pickRow(ev); };
    r.addEventListener("keydown", (ev) => { if (ev.target === r && !x.leaf && (ev.key === "ArrowRight" && !x.open || ev.key === "ArrowLeft" && x.open)) toggle(); }); return r;
  }), pad(S.rows.length - from - part.length));
}
$("#rows").addEventListener("scroll", () => paintRows());
function scrollToRow(id) { const n = S.rows.findIndex((r) => r.leaf && r.ids[0] === id), el = $("#rows"), y = n * ROW; if (n >= 0 && (y < el.scrollTop || y > el.scrollTop + el.clientHeight - ROW)) { el.scrollTop = y - el.clientHeight / 2; paintRows(); } }

// ---- properties and tag
function renderProps() {
  const p = $("#props"), ids = [...S.sel], one = ids.length === 1 && S.byId.get(ids[0]); body.classList.toggle("has-sel", ids.length > 0); if (!ids.length) return; const open = new Map([...p.querySelectorAll("details")].map((d) => [d.dataset.k, d.open]));
  const by = new Map(); for (const i of ids) { const c = S.byId.get(i).cls; by.set(c, (by.get(c) ?? 0) + 1); } p.replaceChildren();
  const h = make("div", "ph", `<div><h3>${one ? esc(one.name) : t("{0} elements", num(ids.length, 0))}</h3><div class="mono">${esc(by.size > 2 ? t("{0} classes", by.size) : [...by.keys()].join(", "))}</div></div>`); h.append(btn("x", t("Clear selection  Esc"), () => select([]))); p.append(h);
  const b = make("div", "body"), size = S.box?.getSize(S.box.min.clone()), box = size && { "Width X": { v: size.x, u: "len" }, "Width Y": { v: size.z, u: "len" }, "Height": { v: size.y, u: "len" } }; p.append(b);
  const groups = one ? [["IFC", { "GUID": one.guid, "Tag": one.tag, "Type": one.type, "Level": one.storey, "Model": MODES.model[1](one) }, "ifc"], ["Geometry", { "Volume": "…", ...box }, "live"], ...Object.entries(propsOf(S.data, one))] : [["Selection", { "Elements": ids.length, "Volume": "…", ...box }, "live"], ["By class", Object.fromEntries(by), "count"]]; // with a third value: ours, to translate; without: from the file
  for (const [g, kv, own] of groups) { const d = make("details", "", `<summary>${esc(own ? t(g) : g.replace(OF_TYPE, t(" (type)")))}</summary>`), live = own === "live"; d.dataset.k = g; d.open = open.get(g) ?? true; for (const [k, v] of Object.entries(kv)) {
    const r = make("div", "kv"), c = make("button", "cp", `<span>${esc(own ? t(k) : k)}</span><span>${esc(show(v))}</span>`), key = own ? "@" + k : k; r.append(c); c.dataset.tip = t("Copy value"); c.onclick = () => navigator.clipboard?.writeText(c.lastChild.textContent).then(() => tip(c, t("Copied"))).catch(() => {});
    if (live && k === "Volume") { const sel = S.sel; if (ids.length > 3000) r.hidden = true; else scene.volume(sel).then((x) => { if (sel === S.sel) c.lastChild.textContent = show({ v: x, u: "m3" }); }).catch(() => { r.hidden = true; }); }
    if (one && !live && (!own || k in BASE)) { const b = btn("color", t("Color by {0}", own ? t(k) : k), () => colorBy(S.tint === key ? null : key), "act"); b.classList.toggle("on", S.tint === key); r.append(b); } d.append(r);
  } b.append(d); }
}
const tag = $("#tag"), tagName = make("b"), tagVal = make("span", "tv"); 

// ---- colour by class or property
const BASE = { "Class": MODES.cls[1], "Level": MODES.storey[1], "Model": MODES.model[1], "Type": (e) => e.type }, propName = (p) => p.key[0] === "@" ? t(p.name) : p.name;
const swatch = (c) => `<i class="sw${c ? "" : " nil"}" style="--c:${c ?? "transparent"}"></i>`;
const rowText = (r) => { const u = S.index.get(S.tint).unit, f = (v) => show(u ? { v, u } : v); return !r.color ? t("No value") : r.rest > 1 ? t("{0} other values", r.rest) : r.from === r.to ? f(r.from) : `${f(r.from)} – ${f(r.to)}`; };
function colorBy(key) {
  if (key) S.index ??= buildIndex(S.data.files, S.data.elements, BASE); if (key && !S.index.has(key)) key = "@Class"; S.tint = key; S.picking = false; if (key) S.last = key;
  S.legend = key && legend(S.index.get(key), body.dataset.theme, S.ids, key === "@Level" && [NOWHERE, ...S.data.storeys.map((s) => s.name)]);
  scene.setState({ tint: S.legend ?? null }); renderColor(); renderProps(); renderDock(); overlay();
}
const toggleColor = () => colorBy(S.tint ? null : S.last);
function renderColor() {
  const el = $("#color"), p = S.tint && S.index.get(S.tint); body.classList.toggle("tinted", !!p); if (!p) return;
  const head = make("div", "head"), pick = make("button", "pick", `<span class="n"><small>${t("Color by")}</small><b>${esc(propName(p))}</b></span>${icon("chev")}`), list = make("div", "body");
  pick.setAttribute("aria-expanded", S.picking); pick.onclick = () => { S.picking = !S.picking; renderColor(); $("#pq")?.focus(); }; head.append(pick, btn("x", t("Remove the colors  P"), () => colorBy(null))); el.replaceChildren(head, list);
  if (!S.picking) return list.append(...S.legend.rows.map((r) => rowEl(rowText(r), r.ids, swatch(r.color), { cls: " lg", pad: 8 })));
  const q = make("input", "pq"), fill = () => { // the list of properties, in place of the legend
    list.replaceChildren(); for (const k of S.index.values()) if (propName(k).toLowerCase().includes(q.value.trim().toLowerCase())) { const n = k.values.size, r = make("button", "row" + (k.key === S.tint ? " sel" : ""), `<span class="n">${esc(propName(k))}</span><span class="c">${n} ${t(n === 1 ? "value" : "values")}</span>`); r.onclick = () => colorBy(k.key); list.append(r); }
    if (!list.children.length) list.append(make("div", "none", t("No property with that name.")));
  };
  q.id = "pq"; q.type = "search"; q.placeholder = t("Search property"); q.spellcheck = false; q.setAttribute("aria-label", q.placeholder); q.oninput = fill; q.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Escape") pick.click(); if (e.key === "Enter") list.querySelector(".row")?.click(); }; list.before(q); fill();
}

// ---- section
const AXN = { x: "X", y: "Elevation", z: "Y" };
function cut(c) { S.cut = c; const r = scene.setSection(c); if (r) { c.t = (r.pos - r.lo) / (r.hi - r.lo); c.at = c.axis === "y" ? r.pos - S.data.up : c.axis === "x" ? r.pos - r.lo : r.hi - r.pos; } delete c?.pos; body.classList.toggle("cut", !!c); renderCut(); renderDock(); }
const cutAt = (axis) => cut({ axis, t: 0.5, flip: scene.nearIsLow(axis) }), toggleCut = () => S.cut ? cut(null) : cutAt("z"); // always opens the side facing the camera
function planCut(st) { cut({ axis: "y", pos: st.z + 1.2, flip: false }); setOrtho(true); scene.view([0, 1, 0.0001]); }
function renderCut() {
  const el = $("#cutbar"), c = S.cut; if (!c) return; if (!el.children.length) { const seg = make("div", "seg"); for (const a of ["x", "z", "y"]) { const b = make("button", "", t(AXN[a])); b.dataset.a = a; b.onclick = () => cutAt(a); seg.append(b); } const r = make("input"); r.type = "range"; r.min = 0; r.max = 1; r.step = 0.001; r.setAttribute("aria-label", t("Cut position")); r.oninput = () => cut({ ...S.cut, t: +r.value }); el.append(seg, r, make("output"), btn("flip", t("Flip side"), () => cut({ ...S.cut, flip: !S.cut.flip })), btn("x", t("Remove cut  C"), () => cut(null))); }
  for (const b of el.querySelectorAll(".seg button")) b.classList.toggle("on", b.dataset.a === c.axis); const r = el.querySelector("input"); if (document.activeElement !== r) r.value = c.t; el.querySelector("output").textContent = len(c.at); // height: the project's own level; X and Y: from the edge of the model
}

// ---- measuring
function setTool(t) { S.tool = t; S.from = S.hover = null; body.classList.toggle("measuring", t === "measure"); renderDock(); renderRead(); overlay(); }
let aim = null, aiming = false; // the cursor position to look at next; a big model answers slower than the mouse moves
scene.on("hover", async (x, y) => { if (S.tool !== "measure") return; aim = [x, y]; if (aiming) return; aiming = true; while (aim) { const [a, b] = aim; aim = null; const h = await scene.snap(a, b); if (S.tool === "measure") { S.hover = h; overlay(); renderRead(); } } aiming = false; });
scene.on("click", async (x, y, ev) => {
  if (S.tool === "measure") { const h = await scene.snap(x, y); if (!h) return; if (!S.from) S.from = h.point; else { if (S.from.distanceTo(h.point) > 1e-4) S.dims.push([S.from, h.point]); S.from = null; } overlay(); renderRead(); return; }
  const add = ev.ctrlKey || ev.shiftKey, h = await scene.pick(x, y); if (h) reveal(h.id); if (h || !add) select(h ? [h.id] : [], add); if (h) scrollToRow(h.id);
});
scene.on("dbl", async (x, y) => { if (S.tool === "select") { const h = await scene.pick(x, y); if (h) scene.fit(new Set([h.id])); } });
function overlay() {
  let svg = "", html = ""; const P = (p) => scene.toScreen(p), sq = (a) => `<rect x="${a.x - 3}" y="${a.y - 3}" width="6" height="6"/>`;
  const line = (p, q) => { const a = P(p), b = P(q); if (!a.front || !b.front) return; svg += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>` + sq(a) + sq(b); html += `<div class="dim" style="left:${(a.x + b.x) / 2}px;top:${(a.y + b.y) / 2}px">${len(p.distanceTo(q))}</div>`; };
  for (const [p, q] of S.dims) line(p, q);
  if (S.tool === "measure" && S.hover) { if (S.from) line(S.from, S.hover.point); const a = P(S.hover.point); svg += S.hover.kind === "vertex" ? sq(a) : `<circle cx="${a.x}" cy="${a.y}" r="3.5"/>`; html += `<div class="snap" style="left:${a.x}px;top:${a.y}px">${t(S.hover.kind)}</div>`; }
  const b = S.tool === "select" && !S.box?.isEmpty() ? S.box : null;
  if (b) { const c = b.getCenter(b.min.clone()), a = P(c.clone().setY(b.max.y)), m = P(c), W = tag.offsetWidth / 2, x = Math.min(innerWidth - side("#props") - W, Math.max(W + 8, a.x)), y = Math.min(innerHeight - 90, Math.max(108, a.y - 26)); tag.style.display = "flex"; tag.style.left = x + "px"; tag.style.top = y + "px"; tagName.textContent = S.sel.size === 1 ? S.byId.get([...S.sel][0]).name : t("{0} elements", num(S.sel.size, 0)); const tv = S.legend && S.sel.size === 1 ? ((r) => swatch(r.color) + esc(rowText(r)))(S.legend.of.get([...S.sel][0])) : ""; if (tagVal.innerHTML !== tv) tagVal.innerHTML = tv; svg += `<line class="lead" x1="${x}" y1="${y}" x2="${m.x}" y2="${m.y}"/><circle cx="${m.x}" cy="${m.y}" r="2.5"/>`; } else tag.style.display = "none";
  $("#lines").innerHTML = svg; $("#marks").innerHTML = html;
}

// ---- dock, readout, cube, window
const STYLES = { edges: "Shaded with edges", shaded: "Shaded", xray: "X-ray" };
function setOrtho(v) { S.ortho = v; scene.setOrtho(v); renderDock(); }
const nextStyle = () => { const k = Object.keys(STYLES); S.style = k[(k.indexOf(S.style) + 1) % k.length]; apply(); }, theme = () => { localStorage.theme = body.dataset.theme = body.dataset.theme === "dark" ? "light" : "dark"; paint(); };
function paint() { const d = body.dataset.theme === "dark"; host({ theme: body.dataset.theme }); scene.setTheme(d ? { edge: 0x0c0c0e, cap: 0xe4e4e7, accent: 0x6aaef7 } : { edge: 0x3f3f46, cap: 0x27272a, accent: 0x1f6fd0 }); if (S.tint) colorBy(S.tint); }
function renderDock() {
  const d = $("#dock"), foc = document.activeElement?.closest?.("#dock") && document.activeElement.getAttribute("aria-label"), s = !!S.sel.size, sep = () => make("i", "sep"), b = (k, text, f, on, dis) => { const x = btn(k, t(text), f); x.classList.toggle("on", !!on); x.disabled = !!dis; if (on != null) x.setAttribute("aria-pressed", !!on); return x; };
  d.replaceChildren(b("select", "Select  V", () => setTool("select"), S.tool === "select"), b("measure", "Measure  M", () => setTool(S.tool === "measure" ? "select" : "measure"), S.tool === "measure"), b("cut", "Cut  C", toggleCut, !!S.cut), b("color", "Color by class or property  P", toggleColor, !!S.tint), sep(),
    b("isolate", "Isolate selection  I", isolate, null, !s), b("eyeoff", "Hide selection  H", hideSel, null, !s), b("all", "Show all  A", showAll, null, S.hid === S.spaces || !S.hid.size), sep(),
    b("fit", s ? "Zoom to selection  F" : "Zoom to all  F", fit), b(S.ortho ? "ortho" : "persp", S.ortho ? "Orthographic  O" : "Perspective  O", () => setOrtho(!S.ortho)), btn("style", t(STYLES[S.style]) + "  E", nextStyle)); if (foc) d.querySelector(`[aria-label="${foc}"]`)?.focus();
}
function renderRead() {
  const n = S.ids.length, many = (k, text) => a.push(t((k === 1 ? "1 " : "{0} ") + text, num(k, 0))), a = [`<b>${num(n - S.hid.size, 0)}</b> ${t("of {0} elements", num(n, 0))}`]; if (S.hid.size) many(S.hid.size, "hidden"); if (S.sel.size) many(S.sel.size, "selected"); let out = a.join("  ·  ");
  if (S.tool === "measure") { const f = S.from, h = S.hover?.point; out = f && h ? `ΔX <b>${len(Math.abs(h.x - f.x), false)}</b>  ΔY <b>${len(Math.abs(h.z - f.z), false)}</b>  ΔZ <b>${len(Math.abs(h.y - f.y), false)}</b> ${unit}\n${t("Click the second point  ·  Esc cancels")}` : t("Click the first point") + (S.dims.length ? "  ·  " + t("Del removes the last measurement") : ""); } $("#read").innerHTML = out;
}
const FACES = [["TOP", "rotateX(90deg)", [0, 1, 0.0001]], ["BOTTOM", "rotateX(-90deg)", [0, -1, 0.0001]], ["FRONT", "", [0, 0, 1]], ["BACK", "rotateY(180deg)", [0, 0, -1]], ["RIGHT", "rotateY(90deg)", [1, 0, 0]], ["LEFT", "rotateY(-90deg)", [-1, 0, 0]]];
scene.on("frame", () => { const r = scene.rotation; $("#cubeIn").style.transform = `matrix3d(${r[0]},${-r[1]},${r[2]},0,${-r[4]},${r[5]},${-r[6]},0,${r[8]},${-r[9]},${r[10]},0,0,0,0,1)`; overlay(); });
const host = (m) => window.chrome?.webview?.postMessage(m); // the C# window answers these
$("#treeHide").innerHTML = icon("left"); $("#treeShow").innerHTML = icon("tree"); $("[data-icon=search]").innerHTML = icon("search");
$("#treeHide").onclick = () => body.dataset.tree = "off"; $("#treeShow").onclick = () => body.dataset.tree = "on";
const seg = (el, items, get, set) => { el.replaceChildren(); for (const [k, text] of items) { const b = make("button", "", text); b.onclick = () => { set(k); for (const c of el.children) c.classList.toggle("on", c === b); }; b.classList.toggle("on", k === get()); el.append(b); } };
seg($("#units"), Object.keys(UNITS).map((k) => [k, k]), () => unit, (k) => { localStorage.unit = unit = k; renderProps(); renderColor(); renderCut(); renderRead(); overlay(); });

// ---- language: every text that is not drawn again on its own. In index.html, data-t names what to translate: the text or an attribute
const FIXED = [...document.querySelectorAll("[data-t]")].flatMap((e) => e.dataset.t.split(" ").map((a) => [e, a, a === "text" ? e.textContent : e.getAttribute(a)]));
function language(l) {
  setLang(l); document.documentElement.lang = locale; for (const [e, a, text] of FIXED) a === "text" ? e.textContent = t(text) : e.setAttribute(a, t(text));
  const other = make("button", "ic lang", lang.toUpperCase()); other.dataset.tip = t("Switch to Portuguese  L"); other.setAttribute("aria-label", other.dataset.tip.split("  ")[0]); other.onclick = nextLang;
  $("#win").replaceChildren(other, btn("theme", t("Light or dark theme  T"), theme), btn("min", t("Minimize"), () => host("min")), btn("max", t("Maximize"), () => host("max")), btn("x", t("Close"), () => host("close"))); $("#open").innerHTML = icon("open") + t("Open");
  $("#cubeIn").replaceChildren(...FACES.map(([n, turn, d]) => { const b = make("button", "", t(n)); b.style.transform = `${turn} translateZ(25px)`; b.onclick = () => scene.view(d); return b; }));
  tag.replaceChildren(tagName, tagVal, btn("isolate", t("Isolate  I"), isolate), btn("eyeoff", t("Hide  H"), hideSel), btn("fit", t("Zoom to it  F"), fit)); $("#cutbar").replaceChildren();
  seg($("#mode"), Object.entries(MODES).map(([k, v]) => [k, t(v[0])]), () => S.mode, (k) => { S.mode = k; $("#rows").scrollTop = 0; regroup(); });
  renderRecent(); if (S.groups) { chips(); apply(); renderCut(); overlay(); }
}
const nextLang = () => { localStorage.lang = lang === "pt" ? "en" : "pt"; language(localStorage.lang); };

// ---- opening files. In the app the C# window finds them and gives { name, path, size, time, source: address }; in a browser they are File objects
const web = window.chrome?.webview, fromFile = (f) => ({ name: f.name, path: "", size: f.size, time: f.lastModified, source: f }); let next = 0;
const recent = () => JSON.parse(localStorage.recent ?? "[]"), size = (n) => num(n / 1e6, 1) + " MB";
function renderRecent() { const l = recent(); $("#recent").replaceChildren(...l.map((f) => { const b = make("button", "rec", `<span>${esc(f.name)}</span><span class="mono">${size(f.size)}</span><span class="mono">${new Date(f.seen).toLocaleDateString(locale, { day: "2-digit", month: "2-digit" })}</span>`); b.dataset.tip = f.path; b.onclick = () => web.postMessage({ open: [f.path] }); return b; })); $("#recentH").hidden = !l.length; }
function say(text) { const el = $("#toast"); el.textContent = text; el.style.display = "block"; clearTimeout(say.t); say.t = setTimeout(() => { el.style.display = "none"; }, 9000); }
const loading = (name, p, step) => { body.dataset.state = "loading"; $("#ln").textContent = name; $("#lp").textContent = Math.round(p * 100) + "%"; $("#lb").style.width = p * 100 + "%"; $("#ls").textContent = t(step); };
let queue = Promise.resolve(); const openAll = (files) => queue = queue.catch(() => {}).then(async () => {
  const first = !S.data.files.size; let look = first;
  for (const f of files) {
    if (!/\.ifc$/i.test(f.name)) { say(t("{0}: only .ifc files can be opened.", f.name)); continue; } const old = [...S.data.files.values()].find((x) => x.key === (f.path || f.name)); if (old) await closeModel(old.m, true); else look = true; // the same file again is a new export: keep the camera where it is
    try {
      loading(f.name, 0, "Opening"); const got = await openIfc(f, (p, step) => loading(f.name, p, step)); loading(f.name, 0.98, "Building the model");
      const m = next++, { ids, up, far } = await scene.add(m, got.frag, got.data.els.map((e) => e[0])); addFile(S.data, m, f.name, got.data, ids, up, (i) => m * MODEL + i); S.data.files.get(m).key = f.path || f.name; if (!ids.length) say(t("{0} opened, but no element in it has geometry.", f.name)); else if (far) say(t("{0} is kilometers away from the first file (different coordinates). The two were joined at their origins.", f.name));
      if (f.path) localStorage.recent = JSON.stringify([{ name: f.name, path: f.path, size: f.size, seen: Date.now() }, ...recent().filter((r) => r.path !== f.path)].slice(0, 8));
    } catch (e) { console.error(e); say(t("Could not open {0}. {1}", f.name, t(e.message))); }
  }
  changed(first, look);
});
function changed(first, look) { // after opening or closing: everything that depends on the list of elements
  const D = S.data; S.byId = new Map(D.elements.map((e) => [e.id, e])); S.ids = D.elements.map((e) => e.id); const spaces = new Set(D.elements.filter((e) => e.cls === "IfcSpace").map((e) => e.id)), keep = (s) => new Set([...s].filter((i) => S.byId.has(i)));
  S.hid = first || S.hid === S.spaces ? spaces : new Set([...keep(S.hid), ...spaces]); S.spaces = spaces; S.sel = keep(S.sel); if (first) { Object.assign(S, { sel: new Set(), dims: [], from: null, tint: null, legend: null, open: new Set() }); cut(null); scene.setState({ tint: null }); }
  S.index = S.tint ? buildIndex(D.files, D.elements, BASE) : null; body.dataset.state = D.files.size ? "ready" : "empty"; renderRecent(); web?.postMessage({ title: [...D.files.values()].map((f) => f.name).join(", ") });
  chips(); if (!D.files.size) return;
  regroup(); apply(); if (S.tint) colorBy(S.tint); if (look) requestAnimationFrame(() => scene.fit(null, true));
}
function chips() { // the open files, in the title
  const D = S.data; $("#models").replaceChildren(...[...D.files.values()].map((f) => { const c = make("span", "file", `<span>${esc(f.name)}</span>`); c.dataset.tip = `${f.data.schema}  ·  ${f.data.app}`; c.append(btn("x", t("Close this model"), () => closeModel(f.m), "act")); return c; })); if (D.files.size > 2) { const b = make("button", "file", t("{0} models", D.files.size)); b.dataset.tip = t("See and close the models"); b.onclick = () => { body.dataset.tree = "on"; $("#mode").lastChild.click(); }; $("#models").replaceChildren(b); }
}
async function closeModel(m, quiet) { await scene.remove(m); removeFile(S.data, m); if (!quiet) { S.dims = []; changed(!S.data.files.size); } }
const picker = $("#file"), browse = () => web ? web.postMessage("browse") : picker.click(); picker.onchange = () => { openAll([...picker.files].map(fromFile)); picker.value = ""; };
$("#open").onclick = $("#open2").onclick = browse; web?.addEventListener("message", (e) => { if (e.data.open) openAll(e.data.open); if (e.data.missing) say(t("File not found: {0}", e.data.missing)); });
addEventListener("dragover", (e) => { e.preventDefault(); body.classList.add("over"); }); addEventListener("dragleave", () => body.classList.remove("over"));
addEventListener("drop", (e) => { e.preventDefault(); body.classList.remove("over"); const f = [...e.dataTransfer.files]; if (f.length) web ? web.postMessageWithAdditionalObjects("drop", f) : openAll(f.map(fromFile)); });

// ---- search, keys, tooltips
$("#q").oninput = (e) => { S.q = e.target.value.trim().toLowerCase(); $("#rows").scrollTop = 0; regroup(); };
$("#q").onkeydown = (e) => { if (e.key === "Enter" && S.q) { select(S.data.elements.filter(matches).map((x) => x.id)); if (S.sel.size) fit(); } if (e.key === "Escape") { e.target.value = S.q = ""; regroup(); e.target.blur(); } e.stopPropagation(); };
const KEYS = { v: () => setTool("select"), m: () => setTool(S.tool === "measure" ? "select" : "measure"), c: toggleCut, i: isolate, h: hideSel, a: showAll, f: fit, o: () => setOrtho(!S.ortho), e: nextStyle, t: theme, l: nextLang, p: toggleColor, Delete: () => { S.dims.pop(); overlay(); renderRead(); }, Escape: () => { if (S.from) { S.from = null; overlay(); renderRead(); } else if (S.tool !== "select") setTool("select"); else select([]); } };
addEventListener("keydown", (e) => { if (e.ctrlKey && e.key.toLowerCase() === "o") { e.preventDefault(); $("#open").click(); return; } if (body.dataset.state !== "ready") return; if (e.ctrlKey && e.key.toLowerCase() === "f") { e.preventDefault(); $("#q").focus(); $("#q").select(); return; } if (e.ctrlKey || e.altKey || e.target.matches?.("input[type=search]")) return; const f = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (f) { e.preventDefault(); f(); } });
let tipT = 0; function tip(el, text) { const box = $("#tip"), r = el.getBoundingClientRect(); box.textContent = text; box.style.display = "block"; const x = Math.min(innerWidth - box.offsetWidth - 6, Math.max(6, r.left + r.width / 2 - box.offsetWidth / 2)), y = r.top > innerHeight / 2 ? r.top - box.offsetHeight - 7 : r.bottom + 7; box.style.left = x + "px"; box.style.top = y + "px"; }
addEventListener("pointerover", (e) => { clearTimeout(tipT); $("#tip").style.display = "none"; const el = e.target.closest?.("[data-tip]"); if (el) tipT = setTimeout(() => el.isConnected && tip(el, el.dataset.tip), 350); }); addEventListener("pointerdown", () => { clearTimeout(tipT); $("#tip").style.display = "none"; });

body.dataset.theme = localStorage.theme === "dark" ? "dark" : "light"; paint(); language(localStorage.lang ?? navigator.language.slice(0, 2)); // the first time, the language of Windows
 $("#open2").disabled = false;
const test = new URLSearchParams(location.search).get("open"); if (test) openAll(test.split("|").map((source) => ({ name: source.split("/").pop(), path: "", size: 0, time: 0, source: new URL(source, location.href).href }))); // ?open=a.ifc|b.ifc, for tests
window.openifc = { S, scene, select, cut, planCut, setTool, isolate, overlay, colorBy, openAll }; web?.postMessage("ready");
