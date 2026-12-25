// Opens an IFC: converted once, then kept on this computer and reopened from there while the file does not change.
const VERSION = 2; // raise it when the converter changes, so every file is converted again
const KEEP = 30; // files kept

// file: { name, path, size, time, source: URL or File }
export async function openIfc(file, onProgress) {
  const cache = await caches.open("openifc"), key = `/kept/${VERSION}/${encodeURIComponent([file.path || file.name, file.size, file.time].join("|"))}`;
  const kept = await Promise.all([cache.match(key + ".frag"), cache.match(key + ".json")]);
  if (kept[0] && kept[1]) return { frag: await kept[0].arrayBuffer(), data: await kept[1].json(), kept: true };
  const out = await new Promise((done, fail) => {
    const w = new Worker(new URL("./convert.worker.js", import.meta.url), { type: "module" });
    w.onmessage = ({ data: m }) => { if (m.p != null) return onProgress(m.p, m.step); w.terminate(); m.error ? fail(new Error(m.error)) : done(m); };
    w.onerror = (e) => { w.terminate(); fail(new Error(e.message || "The conversion stopped.")); }; w.postMessage(file.source);
  });
  try { // no room on the disk is not a reason to fail
    await cache.put(key + ".frag", new Response(out.frag)); await cache.put(key + ".json", new Response(JSON.stringify(out.data)));
    const all = await cache.keys(); for (const r of all.slice(0, Math.max(0, all.length - KEEP * 2))) await cache.delete(r);
  } catch (e) { console.warn("Not kept:", e); }
  return out;
}
