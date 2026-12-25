// Writes samples/small-house.ifc (IFC4, metres): a made-up house to try the viewer and to take its pictures.  node tools/sample.mjs
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const lines = []; let guids = 0;
const add = (s) => lines.push(`#${lines.length + 1}=${s};`) && `#${lines.length}`, list = (a) => `(${a.join(",")})`, n = (v) => { const s = String(+v.toFixed(4)); return s.includes(".") ? s : s + "."; };
const B64 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$", guid = () => { let x = ++guids * 7919, s = ""; for (let i = 0; i < 21; i++) { s = B64[(x + i * 11) % 64] + s; x = Math.floor(x / 3) + i * guids; } return `'1${s}'`; };
const point = (...p) => add(`IFCCARTESIANPOINT(${list(p.map(n))})`), up = add("IFCDIRECTION((0.,0.,1.))"), axes = (x, y, z) => add(`IFCAXIS2PLACEMENT3D(${point(x, y, z)},$,$)`), place = (on, x, y, z) => add(`IFCLOCALPLACEMENT(${on},${axes(x, y, z)})`);
const units = add(`IFCUNITASSIGNMENT(${list([add("IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)"), add("IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)"), add("IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)"), add("IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)")])})`);
const context = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${axes(0, 0, 0)},$)`), project = add(`IFCPROJECT(${guid()},$,'Small house',$,$,$,$,(${context}),${units})`);
const site = place("$", 0, 0, 0), siteId = add(`IFCSITE(${guid()},$,'Site',$,$,${site},$,$,.ELEMENT.,$,$,$,$,$)`), building = add(`IFCBUILDING(${guid()},$,'Small house',$,$,${site},$,$,.ELEMENT.,$,$,$)`);
const storeys = Object.fromEntries([["Ground Floor", 0], ["First Floor", 3.3], ["Roof", 6.3]].map(([name, z]) => { const at = place(site, 0, 0, z); return [name, { at, z, items: [], id: add(`IFCBUILDINGSTOREY(${guid()},$,'${name}',$,$,${at},$,$,.ELEMENT.,${n(z)})`) }]; }));

const styles = {}, style = (name, r, g, b, clear = 0) => styles[name] ??= add(`IFCSURFACESTYLE('${name}',.BOTH.,(${add(`IFCSURFACESTYLERENDERING(${add(`IFCCOLOURRGB($,${n(r)},${n(g)},${n(b)})`)},${n(clear)},$,$,$,$,$,$,.NOTDEFINED.)`)}))`);
const LOOK = { Concrete: [0.74, 0.74, 0.73], Brick: [0.72, 0.42, 0.32], Gypsum: [0.93, 0.92, 0.9], Glass: [0.62, 0.8, 0.88, 0.62], Timber: [0.74, 0.55, 0.36], Aluminium: [0.33, 0.34, 0.36], Membrane: [0.56, 0.57, 0.58] }, made = Object.fromEntries(Object.keys(LOOK).map((k) => [k, []]));
const solid = ([x, y, z, dx, dy, dz], material) => { const s = add(`IFCEXTRUDEDAREASOLID(${add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${add(`IFCAXIS2PLACEMENT2D(${point(x + dx / 2, y + dy / 2)},$)`)},${n(dx)},${n(dy)})`)},${axes(0, 0, z)},${up},${n(dz)})`); if (material) add(`IFCSTYLEDITEM(${s},(${style(material, ...LOOK[material])}),$)`); return s; };
const shape = (boxes, material) => add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${add(`IFCSHAPEREPRESENTATION(${context},'Body','SweptSolid',${list(boxes.map((b) => solid(b, material)))})`)}))`);
const value = (v) => typeof v === "boolean" ? `IFCBOOLEAN(.${v ? "T" : "F"}.)` : typeof v === "number" ? `IFCREAL(${n(v)})` : `IFCLABEL('${v}')`;
const about = (id, name, props) => add(`IFCRELDEFINESBYPROPERTIES(${guid()},$,$,$,(${id}),${add(`IFCPROPERTYSET(${guid()},$,'${name}',$,${list(Object.entries(props).map(([k, v]) => add(`IFCPROPERTYSINGLEVALUE('${k}',$,${value(v)},$)`)))})`)})`);
let tag = 1000; // one element: boxes are x, y, z, width, depth, height in metres, from its storey
function put(cls, name, storey, material, boxes, props, { end = "$", holes = [], fill } = {}) {
  const S = storeys[storey], at = place(S.at, 0, 0, 0), id = add(`IFC${cls.toUpperCase()}(${guid()},$,'${name}',$,$,${at},${shape(boxes, material)},'${++tag}'${end ? "," + end : ""})`); S.items.push(id); made[material].push(id);
  if (props) about(id, `Pset_${cls}Common`, props); const volume = boxes.reduce((a, b) => a + b[3] * b[4] * b[5], 0) - holes.reduce((a, h) => a + [0, 1, 2].reduce((v, i) => v * Math.max(0, Math.min(h[i] + h[i + 3], boxes[0][i] + boxes[0][i + 3]) - Math.max(h[i], boxes[0][i])), 1), 0); // an opening goes past both faces of the wall
  add(`IFCRELDEFINESBYPROPERTIES(${guid()},$,$,$,(${id}),${add(`IFCELEMENTQUANTITY(${guid()},$,'BaseQuantities',$,$,(${add(`IFCQUANTITYVOLUME('NetVolume',$,$,${n(volume)},$)`)}))`)})`);
  const open = holes.map((h) => { const o = add(`IFCOPENINGELEMENT(${guid()},$,'Opening',$,$,${place(S.at, 0, 0, 0)},${shape([h])},$,.OPENING.)`); add(`IFCRELVOIDSELEMENT(${guid()},$,$,$,${id},${o})`); return o; }); if (fill) add(`IFCRELFILLSELEMENT(${guid()},$,$,$,${fill},${id})`); return open;
}
const range = (k) => [...Array(k).keys()], G = "Ground Floor", F = "First Floor", R = "Roof";

put("Slab", "Ground slab 30 cm", G, "Concrete", [[-1.5, -2.5, -0.3, 19, 12, 0.3]], { IsExternal: true, LoadBearing: true, FireRating: "REI 120" }, { end: ".BASESLAB." });
for (const i of range(5)) for (const y of [0.2, 7.5]) put("Column", "Column 30x30", G, "Concrete", [[0.2 + i * 3.825, y, 0, 0.3, 0.3, 3]], { IsExternal: false, LoadBearing: true, FireRating: "REI 120" }, { end: ".COLUMN." });
const [back] = put("Wall", "Concrete wall 20 cm", G, "Concrete", [[4.2, 7.55, 0, 11.6, 0.2, 3]], { IsExternal: true, LoadBearing: true, FireRating: "REI 120", ThermalTransmittance: 0.35 }, { end: ".SOLIDWALL.", holes: [[6, 7.45, 0, 1, 0.4, 2.1]] });
put("Door", "Door 100x210", G, "Timber", [[6, 7.6, 0, 1, 0.06, 2.1]], { IsExternal: true, FireRating: "EI 30" }, { end: "2.1,1.,.DOOR.,.SINGLE_SWING_LEFT.,$", fill: back });
put("Wall", "Brick wall 20 cm", G, "Brick", [[15.6, 0.9, 0, 0.2, 6.65, 3]], { IsExternal: true, LoadBearing: false, FireRating: "REI 60", ThermalTransmittance: 0.28 }, { end: ".SOLIDWALL." });
put("Wall", "Brick wall 20 cm", G, "Brick", [[4.2, 0.9, 0, 0.2, 6.65, 3]], { IsExternal: true, LoadBearing: false, FireRating: "REI 60", ThermalTransmittance: 0.28 }, { end: ".SOLIDWALL." });
for (const i of range(7)) { const x = 4.4 + i * 1.6; put("Plate", "Glass panel 160x300", G, "Glass", [[x + 0.03, 1.02, 0.06, 1.54, 0.03, 2.88]], { IsExternal: true, FireRating: "E 30", ThermalTransmittance: 1.1 }, { end: ".CURTAIN_PANEL." }); if (i) put("Member", "Mullion 6x12", G, "Aluminium", [[x - 0.03, 0.96, 0, 0.06, 0.12, 3]], { IsExternal: true }, { end: ".MULLION." }); }
put("Stair", "Stair 120 cm", G, "Timber", range(18).map((i) => [10.2 + i * 0.27, 5.9, (i + 1) * 0.1833 - 0.06, 0.3, 1.2, 0.06]), { NumberOfRiser: 18, RiserHeight: 0.183, TreadLength: 0.27 }, { end: ".STRAIGHT_RUN_STAIR." });
put("Furniture", "Table 220x90", G, "Timber", [[6.4, 3.4, 0.72, 2.2, 0.9, 0.04], [6.5, 3.5, 0, 0.06, 0.06, 0.72], [8.44, 3.5, 0, 0.06, 0.06, 0.72], [6.5, 4.14, 0, 0.06, 0.06, 0.72], [8.44, 4.14, 0, 0.06, 0.06, 0.72]], null, { end: ".TABLE." });

put("Slab", "Floor slab 30 cm", F, "Concrete", [[-0.6, -0.8, -0.3, 17.2, 9.4, 0.3]], { IsExternal: false, LoadBearing: true, FireRating: "REI 60" }, { end: ".FLOOR.", holes: [[10.4, 5.8, -0.4, 4.7, 1.4, 0.5]] });
const wall = (box, windows, name = "Brick wall 20 cm", material = "Brick") => { const along = box[3] > box[4], holes = windows.map(([a, w, sill, h]) => along ? [a, box[1] - 0.1, sill, w, 0.4, h] : [box[0] - 0.1, a, sill, 0.4, w, h]); put("Wall", name, F, material, [box], { IsExternal: material === "Brick", LoadBearing: false, FireRating: material === "Brick" ? "REI 60" : "EI 30", ...(material === "Brick" && { ThermalTransmittance: 0.28 }) }, { end: ".SOLIDWALL.", holes }).forEach((o, i) => {
  const [a, w, sill, h] = windows[i], b = (from, to, z, dz, t, d) => along ? [from, box[1] + d, z, to - from, t, dz] : [box[0] + d, from, z, t, to - from, dz]; put("Window", `Window ${w * 100}x${h * 100}`, F, "Glass", [b(a + 0.02, a + w - 0.02, sill + 0.02, h - 0.04, 0.03, 0.085)], { IsExternal: true, FireRating: "E 30", ThermalTransmittance: 1.3 }, { end: `${n(h)},${n(w)},.WINDOW.,.SINGLE_PANEL.,$`, fill: o }); }); };
wall([-0.4, -0.6, 0, 16.8, 0.2, 2.7], range(5).map((i) => [0.4 + i * 3.2, 2.4, 0.4, 2])); wall([-0.4, 8.2, 0, 16.8, 0.2, 2.7], range(4).map((i) => [1 + i * 4, 1.6, 0.9, 1.4])); wall([-0.4, -0.4, 0, 0.2, 8.6, 2.7], [[2.6, 2.8, 0.4, 2]]); wall([16.2, -0.4, 0, 0.2, 8.6, 2.7], [[2.6, 2.8, 0.4, 2]]);
for (const x of [5.2, 9.9]) wall([x, -0.4, 0, 0.12, 5, 2.7], [], "Gypsum partition 12 cm", "Gypsum"); wall([-0.2, 4.6, 0, 16.4, 0.12, 2.7], [], "Gypsum partition 12 cm", "Gypsum");
for (const i of range(43)) put("Member", "Fin 4x30", F, "Timber", [[-0.4 + i * 0.399, -1.1, -0.3, 0.04, 0.3, 3.3]], { IsExternal: true, Reference: i % 2 ? "Fin B" : "Fin A" }, { end: ".MEMBER." });
put("Slab", "Roof slab 25 cm", R, "Concrete", [[-0.6, -0.8, -0.3, 17.2, 9.4, 0.25]], { IsExternal: true, LoadBearing: true, FireRating: "REI 60", ThermalTransmittance: 0.2 }, { end: ".ROOF." }); put("Covering", "Roof membrane", R, "Membrane", [[-0.4, -0.6, -0.05, 16.8, 9, 0.05]], { IsExternal: true, FireRating: "B roof" }, { end: ".ROOFING." });
for (const b of [[-0.6, -0.8, -0.05, 17.2, 0.2, 0.55], [-0.6, 8.4, -0.05, 17.2, 0.2, 0.55], [-0.6, -0.6, -0.05, 0.2, 9, 0.55], [16.4, -0.6, -0.05, 0.2, 9, 0.55]]) put("Wall", "Parapet 20 cm", R, "Concrete", [b], { IsExternal: true, LoadBearing: false }, { end: ".PARAPET." });

for (const [k, ids] of Object.entries(made)) if (ids.length) add(`IFCRELASSOCIATESMATERIAL(${guid()},$,$,$,${list(ids)},${add(`IFCMATERIAL('${k}',$,$)`)})`);
for (const s of Object.values(storeys)) add(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${guid()},$,$,$,${list(s.items)},${s.id})`);
for (const [whole, parts] of [[project, [siteId]], [siteId, [building]], [building, Object.values(storeys).map((s) => s.id)]]) add(`IFCRELAGGREGATES(${guid()},$,$,$,${whole},${list(parts)})`);
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "samples", "small-house.ifc");
fs.writeFileSync(out, `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');\nFILE_NAME('small-house.ifc','2026-12-25T00:00:00',(''),(''),'','OpenIFC sample','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${lines.join("\n")}\nENDSEC;\nEND-ISO-10303-21;\n`);
console.log(tag - 1000, "elements,", lines.length, "lines");
