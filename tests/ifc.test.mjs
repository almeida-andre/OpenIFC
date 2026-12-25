// node --test tests/   A small IFC written by hand with the cases that go wrong: units, accents, ";" and "#" inside texts, types, quantities.
import test from "node:test"; import assert from "node:assert/strict"; import { readIfc, OF_TYPE } from "../web/ifc-read.js"; import { addFile, removeFile, propsOf } from "../web/model.js"; import { buildIndex, legend } from "../web/color.js"; import { t, setLang, texts } from "../web/i18n.js"; import fs from "node:fs";
const IFC = `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');
FILE_NAME('a.ifc','2026-01-01',(''),(''),'prep','Revit 25; build #7','');
FILE_SCHEMA(('IFC2X3'));
ENDSEC;
DATA;
#1=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);
#2=IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.);
#3=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);
#4=IFCMEASUREWITHUNIT(IFCLENGTHMEASURE(0.0254),#3);
#5=IFCCONVERSIONBASEDUNIT(#9,.LENGTHUNIT.,'INCH',#4);
#6=IFCUNITASSIGNMENT((#1,#2));
#10=IFCCARTESIANPOINT((0.,0.,3000.));
#11=IFCAXIS2PLACEMENT3D(#10,$,$);
#12=IFCLOCALPLACEMENT($,#11);
#13=IFCLOCALPLACEMENT(#12,#11);
#20=IFCBUILDINGSTOREY('s1',$,'T\\X\\E9rreo; #1',$,$,#12,$,$,.ELEMENT.,0.);
#21=IFCBUILDINGSTOREY('s2',$,'2\\X2\\00BA\\X0\\ Pavimento',$,$,#13,$,$,.ELEMENT.,3000.);
#30=IFCWALL('w1',$,'Parede:15 cm:101',$,'Parede:15 cm',#12,#99,'101');
#31 = IFCWALL ( 'w2', $, 'D''Agua (int.);', $, $, #12, #99, '102' ) ;
#32=IFCWINDOW('j1',$,'Janela:J1:103',$,$,#12,#99,'103',1.,1.);
#33=IFCWALL('w3',$,'Sem geometria',$,$,#12,$,'104');
#34=IFCOPENINGELEMENT('o1',$,'Abertura',$,$,#12,#99,$);
#40=IFCRELCONTAINEDINSPATIALSTRUCTURE('r1',$,$,$,(#30,#31),#20);
#41=IFCRELCONTAINEDINSPATIALSTRUCTURE('r2',$,$,$,(#50),#21);
#50=IFCCURTAINWALL('c1',$,'Fachada',$,$,#12,$,'105');
#51=IFCRELAGGREGATES('r3',$,$,$,#50,(#32));
#60=IFCPROPERTYSINGLEVALUE('FireRating',$,IFCLABEL('60'),$);
#61=IFCPROPERTYSINGLEVALUE('Espessura',$,IFCLENGTHMEASURE(150.),$);
#62=IFCPROPERTYSINGLEVALUE('Aba',$,IFCLENGTHMEASURE(2.),#5);
#63=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCBOOLEAN(.T.),$);
#64=IFCPROPERTYENUMERATEDVALUE('Estado',$,(IFCLABEL('Novo')),$);
#65=IFCPROPERTYSINGLEVALUE('Vazio',$,$,$);
#66=IFCQUANTITYAREA('NetArea',$,$,12.5);
#70=IFCPROPERTYSET('p1',$,'Pset_WallCommon',$,(#60,#61,#62,#63,#64,#65));
#71=IFCELEMENTQUANTITY('q1',$,'BaseQuantities',$,$,(#66));
#72=IFCPROPERTYSET('p2',$,'Tipo',$,(#60));
#73=IFCRELDEFINESBYPROPERTIES('r4',$,$,$,(#30),#70);
#74=IFCRELDEFINESBYPROPERTIES('r5',$,$,$,(#30),#71);
#80=IFCWINDOWSTYLE('t1',$,'J1 200x120',$,$,(#72),$,$,.NOTDEFINED.,.NOTDEFINED.,.F.,.F.);
#81=IFCRELDEFINESBYTYPE('r6',$,$,$,(#32),#80);
#90=IFCMATERIAL('Concreto');
#91=IFCMATERIAL('Gesso');
#92=IFCMATERIALLAYER(#90,120.,$);
#93=IFCMATERIALLAYER(#91,30.,$);
#94=IFCMATERIALLAYERSET((#92,#93),$);
#95=IFCMATERIALLAYERSETUSAGE(#94,.AXIS2.,.POSITIVE.,0.);
#96=IFCRELASSOCIATESMATERIAL('r7',$,$,$,(#30),#95);
ENDSEC;
END-ISO-10303-21;
`;
const open = () => { const all = { files: new Map(), storeys: [], elements: [] }, data = readIfc(new TextEncoder().encode(IFC)); addFile(all, 0, "a.ifc", data, [30, 31, 32], -3, (i) => i); return { all, data, at: (id) => all.elements.find((e) => e.id === id) }; };

test("header, storeys and heights", () => { const { data } = open(); assert.equal(data.schema, "IFC2X3"); assert.equal(data.app, "Revit 25; build #7"); assert.deepEqual(data.storeys.map((s) => [s.name, s.z]), [["Térreo; #1", 3], ["2º Pavimento", 6]]); });
test("elements: names, tag, storey through the curtain wall, no openings", () => {
  const { all, at } = open(); assert.deepEqual(all.elements.map((e) => e.id), [30, 31, 32]); assert.equal(at(30).name, "Parede · 15 cm"); assert.equal(at(30).tag, "101"); assert.equal(at(31).name, "D'Agua (int.);"); assert.equal(at(31).storey, "Térreo; #1"); assert.equal(at(32).storey, "2º Pavimento"); assert.equal(at(32).type, "J1 200x120"); assert.equal(all.storeys[0].z, 0);
});
test("properties: units, own unit, booleans, lists, quantities, type and material", () => {
  const { all, at } = open(), p = propsOf(all, at(30)); assert.deepEqual(p["Pset_WallCommon"], { FireRating: "60", Espessura: { v: 0.15, u: "len" }, Aba: { v: 0.0508, u: "len" }, IsExternal: true, Estado: "Novo", Vazio: "" }); assert.deepEqual(p.BaseQuantities.NetArea, { v: 12.5, u: "m2" }); assert.equal(p.Material.Material, "Concreto + Gesso"); assert.deepEqual(propsOf(all, at(32)), { ["Tipo" + OF_TYPE]: { FireRating: "60" } });
});
test("colours: one property over instance and type, the rest without value", () => {
  const { all } = open(), index = buildIndex(all.files, all.elements, { Class: (e) => e.cls }), l = legend(index.get("FireRating"), "light", all.elements.map((e) => e.id)); assert.deepEqual(l.rows.map((r) => [r.from, r.ids, r.color === null]), [["60", [30, 32], false], [undefined, [31], true]]); assert.deepEqual([...index.get("@Class").values.keys()], ["IfcWall", "IfcWindow"]); assert.equal(index.get("Vazio")?.values.size ?? 0, 0);
});
test("closing a file", () => { const { all } = open(); removeFile(all, 0); assert.equal(all.elements.length + all.storeys.length + all.files.size, 0); });
test("texts: everything in the interface has a Portuguese version, and nothing is left over", () => {
  const read = (f) => fs.readFileSync(new URL("../web/" + f, import.meta.url), "utf8"), html = read("index.html"), code = ["app.js", "scene.js", "model.js", "open.js", "convert.worker.js"].map(read).join("\n"), known = new Set(texts);
  const used = [...code.matchAll(/\bt\("([^"]+)"/g)].map((m) => m[1]); for (const m of html.matchAll(/<[^>]*data-t="([^"]+)"[^>]*>([^<]*)/g)) used.push(m[1] === "text" ? m[2] : new RegExp(` ${m[1]}="([^"]+)"`).exec(m[0])[1]);
  assert.deepEqual(used.filter((x) => !known.has(x)), []); assert.deepEqual(texts.filter((x) => !code.includes(`"${x}"`) && !html.includes(x) && !/^(1|\{0\}) /.test(x)), []);
  for (const x of texts) { setLang("pt"); const pt = t(x, "<0>", "<1>"); setLang("en"); assert.deepEqual(pt.match(/<\d>/g), t(x, "<0>", "<1>").match(/<\d>/g), x); }
});
test("the sample house", () => { const d = readIfc(fs.readFileSync(new URL("../samples/small-house.ifc", import.meta.url))); assert.equal(d.schema, "IFC4"); assert.deepEqual(d.storeys.map((s) => s.name), ["Ground Floor", "First Floor", "Roof"]); assert.ok(d.els.length > 90 && d.els.every((e) => e[6] >= 0)); });
