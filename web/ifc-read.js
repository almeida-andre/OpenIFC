// Reads everything that is not geometry straight from the IFC text: elements, storeys, properties, quantities, materials.
// About twenty times faster than asking the geometry library, and one pass gives what the tree, the panel and the colours need.
import { PRODUCTS } from "./ifc-names.js";

export const OF_TYPE = "\0"; // ends the name of a property set that comes from the type, not from the element

const SKIP = new Set(["IFCOPENINGELEMENT", "IFCOPENINGSTANDARDCASE", "IFCVIRTUALELEMENT", "IFCGRID", "IFCANNOTATION", "IFCPORT", "IFCDISTRIBUTIONPORT"]);
const KIND = { IFCLENGTHMEASURE: "len", IFCPOSITIVELENGTHMEASURE: "len", IFCNONNEGATIVELENGTHMEASURE: "len", IFCAREAMEASURE: "m2", IFCVOLUMEMEASURE: "m3", IFCPLANEANGLEMEASURE: "deg", IFCPOSITIVEPLANEANGLEMEASURE: "deg", IFCQUANTITYLENGTH: "len", IFCQUANTITYAREA: "m2", IFCQUANTITYVOLUME: "m3" };
const UNIT = { LENGTHUNIT: "len", AREAUNIT: "m2", VOLUMEUNIT: "m3", PLANEANGLEUNIT: "deg" }, PREFIX = { MILLI: 1e-3, CENTI: 1e-2, DECI: 0.1, KILO: 1e3, MICRO: 1e-6 };

// 'N\X\EDvel' -> Nível
const text = (s) => (s.includes("''") ? s.replaceAll("''", "'") : s).replace(/\\X2\\([0-9A-F]+)\\X0\\|\\X4\\([0-9A-F]+)\\X0\\|\\X\\([0-9A-F]{2})|\\S\\(.)|\\P[A-I]\\/gi, (_, x2, x4, x, c) => x2 ? x2.match(/.{4}/g).map((h) => String.fromCharCode(parseInt(h, 16))).join("") : x4 ? x4.match(/.{8}/g).map((h) => String.fromCodePoint(parseInt(h, 16))).join("") : x ? String.fromCharCode(parseInt(x, 16)) : c ? String.fromCharCode(c.charCodeAt(0) + 128) : "");

// Arguments of one line, from just after its "(". 'text' -> string, #12 -> { ref: 12 }, .ENUM. -> { e: "ENUM" }, IFCREAL(1.) -> { t: "IFCREAL", v: 1 }, $ and * -> null
function args(s, p) {
  const list = () => { const out = []; for (;;) { while (s.charCodeAt(p) <= 32 || s[p] === ",") p++; if (s[p] === ")" || p >= s.length) { p++; return out; } out.push(value()); } };
  const value = () => {
    const c = s[p], from = p;
    if (c === "'") { let q = p + 1; for (;;) { q = s.indexOf("'", q); if (q < 0) { p = s.length; return ""; } if (s[q + 1] !== "'") break; q += 2; } p = q + 1; const raw = s.slice(from + 1, q); return raw.includes("\\") || raw.includes("'") ? text(raw) : raw; }
    if (c === "(") { p++; return list(); } if (c === "$" || c === "*") { p++; return null; }
    if (c === "#") { p++; while (s.charCodeAt(p) >= 48 && s.charCodeAt(p) <= 57) p++; return { ref: +s.slice(from + 1, p) }; }
    if (c === ".") { p = s.indexOf(".", p + 1) + 1; return { e: s.slice(from + 1, p - 1) }; }
    while (p < s.length && !",)( \r\n\t".includes(s[p])) p++; const w = s.slice(from, p); if (s[p] === "(") { p++; const v = list(); return { t: w, v: v[0] }; } const n = +w; return Number.isNaN(n) ? w : n;
  };
  return list();
}

export function readIfc(bytes, onProgress = () => {}) {
  const s = new TextDecoder().decode(bytes), schema = /FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/.exec(s.slice(0, 20000))?.[1] ?? "?", app = args(s, s.indexOf("FILE_NAME") + 10)[5] ?? "";
  let pos = new Uint32Array(1 << 20); // where each #id starts, to read any other line later
  const typeAt = (id) => { const p = pos[id]; if (!p) return ""; const a = s.indexOf("=", p) + 1; return s.slice(a, s.indexOf("(", a)).trim(); }, at = (id) => pos[id] ? args(s, s.indexOf("(", pos[id]) + 1) : [];
  const products = new Map(), props = new Map(), sets = new Map(), units = [], storeyIds = [], rel = { sets: [], type: new Map(), material: new Map(), place: new Map(), parent: new Map() };
  const each = (v, f) => { for (const r of Array.isArray(v) ? v : [v]) if (r?.ref) f(r.ref); };
  const READ = {
    IFCPROPERTYSINGLEVALUE: (id, a) => props.set(id, [a[0], a[2], a[3]]), IFCPROPERTYENUMERATEDVALUE: (id, a) => props.set(id, [a[0], a[2]]), IFCPROPERTYLISTVALUE: (id, a) => props.set(id, [a[0], a[2], a[3]]), IFCPROPERTYBOUNDEDVALUE: (id, a) => props.set(id, [a[0], [a[3], a[2]], a[4]]),
    IFCPROPERTYSET: (id, a) => sets.set(id, [a[2], a[4]]), IFCELEMENTQUANTITY: (id, a) => sets.set(id, [a[2], a[5]]), IFCUNITASSIGNMENT: (id, a) => units.push(...a[0]),
    IFCRELDEFINESBYPROPERTIES: (id, a) => rel.sets.push([a[4], a[5]]), IFCRELDEFINESBYTYPE: (id, a) => each(a[4], (o) => rel.type.set(o, a[5].ref)), IFCRELASSOCIATESMATERIAL: (id, a) => each(a[4], (o) => rel.material.set(o, a[5].ref)),
    IFCRELCONTAINEDINSPATIALSTRUCTURE: (id, a) => each(a[4], (o) => rel.place.set(o, a[5].ref)), IFCRELAGGREGATES: (id, a) => each(a[5], (o) => rel.parent.set(o, a[4].ref)), IFCRELNESTS: (id, a) => each(a[5], (o) => rel.parent.set(o, a[4].ref)),
  };
  for (const q of ["LENGTH", "AREA", "VOLUME", "COUNT", "WEIGHT", "TIME", "NUMBER"]) READ["IFCQUANTITY" + q] = (id, a) => props.set(id, [a[0], { t: "IFCQUANTITY" + q, v: a[3] }, a[2]]);

  let i = s.indexOf("DATA;") + 5, quote = -1, lines = 0;
  for (;;) {
    i = s.indexOf("#", i); if (i < 0) break; const start = i; let id = 0, c; while ((c = s.charCodeAt(++i)) >= 48 && c <= 57) id = id * 10 + c - 48;
    const eq = s.indexOf("=", i), open = s.indexOf("(", eq), type = s.slice(eq + 1, open).trim();
    if (id >= pos.length && id < 2 ** 27) { const big = new Uint32Array(Math.max(id + 1, pos.length * 2)); big.set(pos); pos = big; } pos[id] = start;
    let end = s.indexOf(";", open); for (;;) { if (quote < i) quote = s.indexOf("'", i); if (quote < 0) quote = Infinity; if (quote > end || end < 0) break; i = s.indexOf("'", quote + 1) + 1; if (!i) { i = s.length; break; } if (end < i) end = s.indexOf(";", i); }
    const f = READ[type]; if (f) f(id, args(s, open + 1)); else if (PRODUCTS.has(type)) { if (type === "IFCBUILDINGSTOREY") storeyIds.push(id); else if (!SKIP.has(type)) { const a = args(s, open + 1); if (a[6]) products.set(id, [type, a]); } }
    if (end < 0) break; i = end + 1; if ((++lines & 65535) === 0) onProgress(i / s.length);
  }

  // units: metres, m², m³, degrees
  const scale = { len: 1, m2: 1, m3: 1, deg: 180 / Math.PI };
  const unitOf = (ref) => { const t = typeAt(ref), a = at(ref), k = UNIT[a[1]?.e]; if (!k) return null; if (t === "IFCSIUNIT") { const p = PREFIX[a[2]?.e] ?? 1; return [k, k === "m2" ? p ** 2 : k === "m3" ? p ** 3 : k === "deg" ? 180 / Math.PI : p]; } if (t !== "IFCCONVERSIONBASEDUNIT") return null; const m = at(a[3].ref), base = unitOf(m[1].ref); return base && [k, (m[0]?.v ?? m[0]) * base[1]]; };
  for (const u of units) if (u?.ref) { const r = unitOf(u.ref); if (r) scale[r[0]] = r[1]; }
  const plain = (v, unit) => { // -> string, number, boolean or { v, u }
    if (Array.isArray(v)) { const all = v.filter((x) => x != null).map((x) => plain(x, unit)); return all.length === 1 ? all[0] : all.map((x) => x?.u ? +x.v.toPrecision(6) : x).join(", "); }
    if (v == null) return ""; if (v.e) return v.e === "T" ? true : v.e === "F" ? false : v.e === "U" ? "" : v.e; if (v.t) { const k = KIND[v.t]; if (k && typeof v.v === "number") { const own = unit?.ref && unitOf(unit.ref); return { v: +(v.v * (own ? own[1] : scale[k])).toPrecision(9), u: k }; } return plain(v.v); }
    return typeof v === "number" ? +v.toPrecision(9) : v.ref ? "" : v;
  };

  // equal properties and equal sets are kept once: the same handful repeats over thousands of elements
  const P = [], pSeen = new Map(), pOf = new Map(), Q = [], qSeen = new Map(), qOf = new Map();
  const once = (list, seen, key, make) => { let n = seen.get(key); if (n === undefined) { n = list.push(make()) - 1; seen.set(key, n); } return n; };
  const prop = (name, v) => once(P, pSeen, name + "\0" + (typeof v === "object" ? v.v + v.u : typeof v + v), () => [name, v]);
  const propAt = (id) => { let n = pOf.get(id); if (n === undefined) { const p = props.get(id); n = p ? prop(String(p[0] ?? ""), plain(p[1], p[2])) : -1; pOf.set(id, n); } return n; };
  const set = (name, list) => once(Q, qSeen, name + "\0" + list, () => [name, ...list]);
  const setAt = (id, mark = "") => { let n = qOf.get(id); if (n === undefined) { const q = sets.get(id), list = []; if (q) each(q[1], (r) => { const k = propAt(r); if (k >= 0) list.push(k); }); n = list.length ? set(String(q[0] ?? "") + mark, list) : -1; qOf.set(id, n); } return n; };
  const has = new Map(); for (const [objects, def] of rel.sets) each(def, (d) => { const n = setAt(d); if (n >= 0) each(objects, (o) => { if (products.has(o)) has.get(o)?.push(n) ?? has.set(o, [n]); }); });
  const typeSets = new Map(), setsOfType = (t) => { let l = typeSets.get(t); if (!l) { l = []; each(at(t)[5], (r) => { const n = setAt(r, OF_TYPE); if (n >= 0) l.push(n); }); typeSets.set(t, l); } return l; };
  const mats = new Map(), material = (m) => { let n = mats.get(m); if (n === undefined) { const names = new Set(), walk = (id, d) => { const t = typeAt(id); if (t === "IFCMATERIAL") names.add(at(id)[0]); else if (d < 5 && t.startsWith("IFCMATERIAL")) for (const v of at(id)) each(v, (r) => walk(r, d + 1)); }; walk(m, 0); n = [...names].join(" + "); mats.set(m, n); } return n; };

  // storeys, bottom to top; the height comes from the placement, because Elevation ignores a raised site or building
  const height = (id) => { let z = 0, p = at(id)[5]?.ref; for (let n = 0; p && n < 12; n++) { const [up, axis] = at(p), at3 = axis?.ref && at(at(axis.ref)[0]?.ref); z += at3?.[0]?.[2] ?? 0; p = up?.ref; } return z * scale.len; };
  const storeys = storeyIds.map((id) => { const a = at(id); return { id, name: String(a[2] || a[7] || "#" + id), z: height(id) }; }).sort((a, b) => a.z - b.z), storeyAt = new Map(storeys.map((x, n) => [x.id, n]));
  const storeyOf = (id) => { for (let n = 0; id && n < 20; n++) { const p = rel.place.get(id) ?? rel.parent.get(id); if (storeyAt.has(p)) return storeyAt.get(p); id = p; } return -1; };

  const classes = [], cSeen = new Map(), els = [];
  for (const [id, [type, a]] of products) {
    const t = rel.type.get(id), m = rel.material.get(id) ?? rel.material.get(t), own = has.get(id) ?? []; if (t) own.push(...setsOfType(t)); if (m) { const names = material(m); if (names) own.push(set("Material", [prop("Material", names)])); }
    const space = type === "IFCSPACE"; els.push([id, once(classes, cSeen, type, () => PRODUCTS.get(type)), a[0], [a[2], space && a[7]].filter(Boolean).join(" ") || PRODUCTS.get(type), (t && at(t)[2]) || a[4] || "", (!space && typeof a[7] === "string" && a[7]) || "", storeyOf(id), own]);
  }
  return { v: 1, schema, app: String(app), lines, storeys, classes, props: P, sets: Q, els };
}
