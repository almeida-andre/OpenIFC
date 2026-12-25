// The open files as one building: what the tree, the panel, the search and the colours read. No DOM and no 3D here.
export const NOWHERE = "No level"; // translated where it is shown

// Revit writes "Family:Type:Id"; the id is shown on its own
const tidy = (name, tag) => { if (tag && name.endsWith(":" + tag)) name = name.slice(0, -tag.length - 1); const [a, b, ...rest] = name.split(":"); return b === undefined ? name : a === b && !rest.length ? a : [a, b, ...rest].join(" · "); };

// data: from ifc-read.js; ids: the #ids that have geometry; up: what the 3D view added to the heights
export function addFile(all, m, name, data, ids, up, idOf) {
  all.up ??= up; const shown = new Set(ids), storeys = data.storeys.map((s) => ({ name: s.name, z: s.z + up })); all.files.set(m, { m, name, data });
  for (const [id, c, guid, n, type, tag, storey, sets] of data.els) if (shown.has(id)) { const e = { id: idOf(id), m, cls: data.classes[c], guid, name: tidy(n, tag), type: tidy(type, ""), tag, storey: data.storeys[storey]?.name ?? NOWHERE, sets }; e.hay = `${e.name} ${e.cls} ${guid} ${tag}`.toLowerCase(); all.elements.push(e); }
  for (const s of storeys) if (!all.storeys.some((x) => x.name === s.name)) all.storeys.push(s); all.storeys.sort((a, b) => a.z - b.z);
}
export function removeFile(all, m) { all.files.delete(m); if (!all.files.size) all.up = null; all.elements = all.elements.filter((e) => e.m !== m); const used = new Set(all.elements.map((e) => e.storey)); all.storeys = all.storeys.filter((s) => used.has(s.name)); }

export function propsOf(all, e) { // { set: { name: value } }
  const { props, sets } = all.files.get(e.m).data, out = {}; for (const q of e.sets) { const [name, ...list] = sets[q], g = out[name] ??= {}; for (const p of list) g[props[p][0]] = props[p][1]; } return out;
}
