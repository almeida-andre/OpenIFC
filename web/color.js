// Colour by class or property: groups the elements by value and gives each group a colour. No DOM and no 3D here.
// Palettes checked for colour blindness and contrast on both backgrounds. Blue is left out: it means "selected".
const PAL = {
  light: { cat: ["#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"], seq: ["#e8894f", "#cd6a30", "#aa4e1b", "#853a10", "#5e2707"], other: "#b4b4bb" },
  dark: { cat: ["#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"], seq: ["#b95c2b", "#d27440", "#e88f5c", "#f5ae87", "#fbd3bc"], other: "#8a8a94" },
};

// Built the first time colours are used: key -> { key, name, unit, values: value -> ids }. A property is joined by name across property
// sets, so FireRating is one entry for walls, doors and slabs. `base` holds what is not a property: { Class: (e) => ... }, stored as "@Class".
export function buildIndex(files, elements, base) {
  const index = new Map(), EMPTY = {};
  const slot = (key, name, raw) => { // where the ids of one value go
    let p = index.get(key), unit = null; if (!p) index.set(key, p = { key, name, unit: null, values: new Map(), last: null }); if (raw?.u) { unit = raw.u; raw = raw.v; } if (raw == null || raw === "") return EMPTY;
    if (unit) p.unit = unit; if (typeof raw === "number") raw = Math.round(raw * 1e4) / 1e4; let ids = p.values.get(raw); if (!ids) p.values.set(raw, ids = []); return { p, ids };
  };
  const slots = new Map(); for (const [m, f] of files) slots.set(m, f.data.props.map(([name, v]) => slot(name, name, v)));
  const put = ({ p, ids }, id) => { if (p && p.last !== id) { p.last = id; ids.push(id); } }; // the first filled value of the element counts
  for (const e of elements) { for (const k in base) put(slot("@" + k, k, base[k](e)), e.id); const { sets } = files.get(e.m).data, at = slots.get(e.m); for (const q of e.sets) for (let i = 1; i < sets[q].length; i++) put(at[sets[q][i]], e.id); }
  for (const p of index.values()) for (const [v, ids] of p.values) if (!ids.length) p.values.delete(v);
  return new Map([...index].sort(([a, x], [b, y]) => (b[0] === "@") - (a[0] === "@") || (a[0] === "@" ? 0 : x.name.localeCompare(y.name))));
}

// Rows of the legend: { from, to, ids, color }, at most nine (storeys excepted). `rest` = how many values were joined in grey; no colour = no value, see-through.
export function legend(p, theme, all, order) {
  const pal = PAL[theme], vals = [...p.values], rows = [], add = (part, color, more) => part.length && rows.push({ from: part[0][0], to: part.at(-1)[0], ids: part.flatMap((v) => v[1]), color, ...more });
  if (vals.length && vals.every(([v]) => typeof v === "number")) { // one hue, low to high: up to five steps, each with the same number of different values
    vals.sort((a, b) => a[0] - b[0]); const n = Math.min(5, vals.length); for (let i = 0; i < n; i++) add(vals.slice(Math.round(i * vals.length / n), Math.round((i + 1) * vals.length / n)), pal.seq[n === 1 ? 2 : Math.round(i * 4 / (n - 1))]);
  } else if (order) { vals.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).forEach((v, i) => add([v], pal.cat[i % 6])); // storeys, bottom to top: colours repeat, but neighbours always differ
  } else { vals.sort((a, b) => b[1].length - a[1].length || String(a[0]).localeCompare(String(b[0]), undefined, { numeric: true })); vals.slice(0, 7).forEach((v, i) => add([v], pal.cat[i])); add(vals.slice(7), pal.other, { rest: vals.length - 7 }); }
  const of = new Map(); for (const r of rows) for (const i of r.ids) of.set(i, r);
  const none = all.filter((i) => !of.has(i)); if (none.length) { rows.push({ ids: none, color: null }); for (const i of none) of.set(i, rows.at(-1)); }
  return { rows, of };
}
