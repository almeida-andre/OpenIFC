// Background thread: IFC -> data for the interface (ifc-read.js) + geometry for the 3D view (That Open).
import { IfcImporter } from "./vendor/fragments/fragments.js";
import { readIfc } from "./ifc-read.js";

onmessage = async ({ data: source }) => {
  try {
    const bytes = new Uint8Array(await (typeof source === "string" ? await fetch(source) : source).arrayBuffer()); // a URL or a File
    if (!new TextDecoder().decode(bytes.subarray(0, 64)).includes("ISO-10303-21")) throw new Error("This is not a text IFC file (.ifc).");
    const data = readIfc(bytes, (p) => postMessage({ p: p * 0.08, step: "Reading the properties" }));
    const importer = new IfcImporter(); importer.wasm = { path: new URL("./vendor/web-ifc/", import.meta.url).href, absolute: true }; importer.parseOnce = true; importer.doubleSidedMaterials = true;
    importer.classes.abstract.clear(); importer.relations.clear(); importer.includeUniqueAttributes = importer.includeRelationNames = false; // geometry only: ifc-read.js already has the data
    let last = 0; const frag = await importer.process({ readFromCallback: true, readCallback: (at, n) => bytes.subarray(at, at + (n || 65536)), progressCallback: (p) => { if (p - last > 0.005) { last = p; postMessage({ p: 0.08 + p * 0.9, step: "Reading the geometry" }); } } });
    postMessage({ frag, data }, [frag.buffer]);
  } catch (e) { postMessage({ error: String(e?.message ?? e) }); }
};
