// Copies the libraries the page uses into web/vendor, ready to be served as they are (no bundler).
// npm install @thatopen/fragments web-ifc three  in a temporary folder, then:  node tools/vendor.mjs <that folder>/node_modules
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const from = process.argv[2], web = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "web"), to = path.join(web, "vendor");
if (!from) throw new Error("Usage: node tools/vendor.mjs <node_modules>");
// web workers ignore import maps, so package names become relative paths
const PATHS = { "three": "three/three.module.js", "web-ifc": "web-ifc/web-ifc-api.js" };
const copy = (src, dst) => {
  const out = path.join(to, dst); fs.mkdirSync(path.dirname(out), { recursive: true }); if (!/\.m?js$/.test(src)) return fs.copyFileSync(path.join(from, src), out);
  const rel = (p) => { const r = path.relative(path.dirname(dst), p).replaceAll("\\", "/"); return r.startsWith(".") ? r : "./" + r; };
  const js = fs.readFileSync(path.join(from, src), "utf8").replace(/(\bfrom\s*)(["'])(three|web-ifc|three\/examples\/jsm\/lines\/(\w+\.js))\2/g, (_, a, q, name, line) => a + q + rel(line ? "three/lines/" + line : PATHS[name]) + q).replace(/\n?\/\/# sourceMappingURL=\S+\s*$/, "\n");
  fs.writeFileSync(out, js);
};
const T = "three/examples/jsm/", F = "@thatopen/fragments/dist/";
copy("three/build/three.module.js", "three/three.module.js"); copy("three/build/three.core.js", "three/three.core.js"); copy("three/LICENSE", "three/LICENSE"); copy(T + "controls/OrbitControls.js", "three/OrbitControls.js");
for (const f of ["Line2", "LineGeometry", "LineMaterial", "LineSegments2", "LineSegmentsGeometry"]) copy(`${T}lines/${f}.js`, `three/lines/${f}.js`);
copy(F + "index.min.mjs", "fragments/fragments.js"); copy(F + "Worker/worker.min.mjs", "fragments/worker.js");
copy("web-ifc/web-ifc-api.js", "web-ifc/web-ifc-api.js"); copy("web-ifc/web-ifc.wasm", "web-ifc/web-ifc.wasm"); copy("web-ifc/LICENSE.md", "web-ifc/LICENSE.md");

// IFCWALL -> IfcWall for every class that can have geometry, in all IFC versions
const base = {}; for (const m of fs.readFileSync(path.join(from, "web-ifc/ifc-schema.d.ts"), "utf8").matchAll(/class (Ifc\w+) extends (Ifc\w+)/g)) base[m[1]] = m[2];
const product = (n) => n === "IfcProduct" || (n in base && product(base[n])), names = Object.keys(base).filter(product).sort();
fs.writeFileSync(path.join(web, "ifc-names.js"), `// Made by tools/vendor.mjs from the IFC schemas in web-ifc.\nexport const PRODUCTS = new Map("${names.map((n) => n.slice(3)).join(" ")}".split(" ").map((n) => ["IFC" + n.toUpperCase(), "Ifc" + n]));\n`);
const v = Object.fromEntries(["three", "@thatopen/fragments", "web-ifc"].map((p) => [p, JSON.parse(fs.readFileSync(path.join(from, p, "package.json"))).version]));
fs.writeFileSync(path.join(to, "fragments/LICENSE.txt"), `@thatopen/fragments ${v["@thatopen/fragments"]}, by That Open Company. MIT licence, as declared in its package.json.\nhttps://github.com/ThatOpen/engine_fragment\n`);
fs.writeFileSync(path.join(to, "versions.json"), JSON.stringify(v, null, 2) + "\n"); console.log(v, names.length, "product classes");
