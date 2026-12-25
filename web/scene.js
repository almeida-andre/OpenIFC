// 3D view: models, camera, picking, section, colours. Draws only when something changes, so it is idle at rest.
// Element ids are numbers: model number * 2^32 + the #id of the line in the IFC.
import * as THREE from "./vendor/three/three.module.js";
import { OrbitControls } from "./vendor/three/OrbitControls.js";
import { FragmentsModels, SnappingClass } from "./vendor/fragments/fragments.js";

export const MODEL = 2 ** 32;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rad = THREE.MathUtils.degToRad;
const split = (ids) => { const by = new Map(); for (const id of ids) { const m = Math.floor(id / MODEL); let l = by.get(m); if (!l) by.set(m, l = []); l.push(id - m * MODEL); } return by; };
const minus = (a, b) => { const out = []; for (const x of a) if (!b.has(x)) out.push(x); return out; };

// Outlines drawn from the depth of the image, so they cost the same for ten elements or a hundred thousand.
// On a flat face 1/distance changes at a constant rate across the screen; where that rate jumps there is an edge.
const EDGES = /* glsl */`
  uniform sampler2D tColor, tDepth; uniform vec2 px; uniform vec3 edge; uniform float ink, ortho, near, far, pix; varying vec2 vUv;
  float w(float x, float y) { float d = texture2D(tDepth, vUv + vec2(x, y) * px).r; return ortho > .5 ? -(near + d * (far - near)) : (far - d * (far - near)) / (far * near); }
  void main() {
    vec4 c = texture2D(tColor, vUv); float m = w(0., 0.), s = ortho > .5 ? pix : m * pix;
    float h = (w(1., 0.) + w(-1., 0.) - 2. * m) / s, v = (w(0., 1.) + w(0., -1.) - 2. * m) / s, noise = 6e-7 * (ortho > .5 ? far - near : (far - near) / (far * near)) / s;
    float front = max(-h, -v), back = max(h, v), e = max(smoothstep(.3, 1.1, front - noise), smoothstep(.3, 1.1, back - noise) * (1. - smoothstep(6., 14., back)));
    c = mix(c, vec4(edge, 1.), e * ink); float a = max(c.a, 1e-4); gl_FragColor = vec4(linearToOutputTexel(vec4(c.rgb / a, 1.)).rgb * c.a, c.a);
  }`;

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, powerPreference: "high-performance" }), clip = renderer.clippingPlanes = []; // the library reads this same list
  const scene = new THREE.Scene(), root = new THREE.Group(), caps = new THREE.Group(), frame = new THREE.Group(), through = new THREE.Group();
  scene.add(root, caps, frame, through, new THREE.HemisphereLight(0xffffff, 0xb9b9c2, 2.1)); const sun = new THREE.DirectionalLight(0xffffff, 1.7); scene.add(sun, sun.target);
  const persp = new THREE.PerspectiveCamera(38, 1, 0.05, 2000), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 2000); let cam = persp; persp.position.set(22, 14, 24);
  const controls = new OrbitControls(cam, canvas); controls.enableDamping = false; controls.zoomToCursor = true; controls.screenSpacePanning = true;
  const listeners = { frame: [], hover: [], click: [], dbl: [] }, on = (k, f) => listeners[k].push(f), emit = (k, ...a) => listeners[k].forEach((f) => f(...a));

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType) });
  const edges = new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries({ tColor: target.texture, tDepth: target.depthTexture, px: new THREE.Vector2(), edge: new THREE.Color(), ink: 0.6, ortho: 0, near: 0, far: 0, pix: 0 }).map(([k, value]) => [k, { value }])), vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: EDGES, depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending });
  const post = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), edges); quad.frustumCulled = false; post.add(quad);

  const library = new FragmentsModels(new URL("./vendor/fragments/worker.js", import.meta.url).href), models = new Map(), boxes = new Map(), whole = new THREE.Sphere(V(), 1);
  const S = { selected: new Set(), hidden: new Set(), tint: null, style: "edges" }; let capColor = 0x27272a, accent = 0x1f6fd0, cut = null, queued = false;
  const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthTest: opacity === 1, depthWrite: opacity === 1 }), throughMat = flat(accent, 0.22), planeMat = new THREE.LineBasicMaterial({ color: accent });

  function render() {
    queued = false; cam.updateMatrixWorld(); const d = cam.position.distanceTo(whole.center), R = whole.radius;
    if (cam === ortho) { cam.near = d - R * 1.1; cam.far = d + R * 1.1; } else { cam.near = Math.max(d - R * 1.05, R / 4000, 0.02); cam.far = Math.max(d + R * 1.1, cam.near * 2); } cam.updateProjectionMatrix(); // tight, for a precise depth
    sun.target.position.copy(whole.center); sun.position.copy(whole.center).add(V(-6, 14, 11));
    const u = edges.uniforms, h = canvas.clientHeight || 1; u.near.value = cam.near; u.far.value = cam.far; u.ortho.value = cam === ortho ? 1 : 0; u.pix.value = (cam === ortho ? (ortho.top - ortho.bottom) / ortho.zoom : 2 * Math.tan(rad(persp.fov / 2))) / (h * renderer.getPixelRatio());
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(post, postCam); emit("frame");
  }
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  let rest = 0; const refresh = () => { clearTimeout(rest); rest = setTimeout(() => library.update(true).then(draw), 90); }; // which parts to load depends on the camera
  controls.addEventListener("change", () => { draw(); library.update(); refresh(); });
  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); const s = renderer.getDrawingBufferSize(new THREE.Vector2()); target.setSize(s.x, s.y); edges.uniforms.px.value.set(1 / s.x, 1 / s.y);
    persp.aspect = w / h; const hh = (ortho.top - ortho.bottom) / 2; ortho.left = -hh * w / h; ortho.right = hh * w / h; applyOffset(); render(); refresh();
  }

  // ---- models
  async function add(m, frag, ids) { // ids: what the interface knows; returns what really has geometry
    const model = await library.load(frag, { modelId: String(m), camera: cam, clippingPlanes: clip }), o = model.object, far = o.position.length() > 5000; if (far) o.position.set(0, 0, 0); root.add(o); o.updateMatrixWorld(true); // kilometres away from the first file: put together by the origin
    const shape = new Set(await model.getItemsIdsWithGeometry()), list = ids.filter((i) => shape.has(i)), bs = await model.getBoxes(list);
    list.forEach((i, n) => { if (!bs[n].isEmpty()) boxes.set(m * MODEL + i, bs[n]); }); models.set(m, model); model.onViewUpdated.add(draw); model.tiles.onItemSet.add(draw); measureAll();
    const c = (await model.getCoordinationMatrix()).elements; S.done = null; await library.update(true); draw(); return { ids: list.filter((i) => boxes.has(m * MODEL + i)), up: c[13] + o.position.y, far };
  }
  async function remove(m) { models.delete(m); for (const id of [...boxes.keys()]) if (Math.floor(id / MODEL) === m) boxes.delete(id); await library.disposeModel(String(m)); if (!models.size) library.baseCoordinates = null; measureAll(); buildCaps(); draw(); }
  const measureAll = () => { const b = boxOf(null); if (!b.isEmpty()) b.getBoundingSphere(whole); };
  const boxOf = (ids) => { const b = new THREE.Box3(); if (ids) { for (const id of ids) if (boxes.has(id)) b.union(boxes.get(id)); } else for (const [id, x] of boxes) if (!S.hidden.has(id)) b.union(x); return b; };
  const each = (ids, f) => Promise.all([...split(ids)].map(([m, l]) => models.has(m) && f(models.get(m), l)));

  // ---- visibility and colours: only the difference is sent, one change at a time, always ending in the latest state
  let busy = null, again = false; const GHOST = 0x8e8e98, SEE = { transparent: true, depthWrite: false, renderedFaces: 1 };
  const look = (row, x) => async (m, l) => { if (x || (row && !row.color)) await m.highlight(l, { ...SEE, color: new THREE.Color(row?.color ?? GHOST), opacity: row?.color ? 0.3 : 0.12 }); else if (row) await m.setColor(l, new THREE.Color(row.color)); else await m.resetHighlight(l); }; // how an element looks when it is not selected
  function sync() { again = true; return busy ??= (async () => { while (again) { again = false; try { await push(); } catch (e) { console.error(e); } } busy = null; })(); }
  async function push() {
    const now = { ...S }, was = S.done ?? { selected: new Set(), hidden: new Set(), tint: null, style: "edges", fresh: true }, jobs = [], blue = new THREE.Color(accent), color = (ids, c) => each(ids, (m, l) => m.setColor(l, new THREE.Color(c)));
    if (was.hidden !== now.hidden) jobs.push(each(minus(now.hidden, was.hidden), (m, l) => m.setVisible(l, false)), each(minus(was.hidden, now.hidden), (m, l) => m.setVisible(l, true)));
    const x = now.style === "xray", rows = now.tint?.rows ?? (x ? [{ ids: [...boxes.keys()] }] : []);
    if (was.fresh || was.tint !== now.tint || was.style !== now.style || was.accent !== accent) {
      await Promise.all([...models.values()].map((m) => m.resetHighlight())); await Promise.all(rows.map((r) => each(r.ids, look(now.tint && r, x)))); if (now.selected.size) await color(now.selected, blue);
    } else if (was.selected !== now.selected) {
      const back = new Map(); for (const id of minus(was.selected, now.selected)) { const r = now.tint?.of.get(id); if (!back.has(r)) back.set(r, []); back.get(r).push(id); }
      for (const [r, ids] of back) jobs.push(each(ids, look(r, x))); jobs.push(color(minus(now.selected, was.selected), blue));
    }
    jobs.push(showThrough(now.selected)); await Promise.all(jobs); S.done = { ...now, accent }; await library.update(true); draw();
  }
  const clear = (g) => { for (const o of g.children) { o.geometry.dispose(); } g.clear(); };
  async function showThrough(ids) { // a small selection stays visible behind whatever hides it
    const meshes = []; if (ids.size && ids.size <= 200) await each([...ids].filter((i) => !S.hidden.has(i)), async (m, l) => { for (const item of await m.getItemsGeometry(l)) for (const d of item) if (d.positions) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(d.positions, 3)); g.setIndex(new THREE.BufferAttribute(d.indices, 1)); const o = new THREE.Mesh(g, throughMat); o.renderOrder = 5; o.matrixAutoUpdate = false; o.matrix.copy(m.object.matrixWorld).multiply(d.transform); meshes.push(o); } });
    clear(through); if (meshes.length) through.add(...meshes);
  }

  // ---- camera
  let anim = 0, goal = null, off = { x: 0, y: 0 }, insets = () => ({ l: 0, r: 0, t: 0, b: 0 });
  function applyOffset() { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; for (const c of [persp, ortho]) c.setViewOffset(w, h, -off.x, -off.y, w, h); }
  function moveTo(pos, to3, instant, to = off) {
    const o0 = { ...off }, p0 = cam.position.clone(), t0 = controls.target.clone(), start = performance.now(); cancelAnimationFrame(anim); goal = pos.clone().sub(to3);
    const step = (now) => { const k = instant ? 1 : Math.min(1, (now - start) / 260), e = 1 - (1 - k) ** 3; cam.position.lerpVectors(p0, pos, e); controls.target.lerpVectors(t0, to3, e); off = { x: o0.x + (to.x - o0.x) * e, y: o0.y + (to.y - o0.y) * e }; applyOffset(); controls.update(); draw(); refresh(); if (k < 1) anim = requestAnimationFrame(step); else goal = null; };
    step(start);
  }
  function fit(ids, instant, dir) {
    const b = boxOf(ids); if (b.isEmpty()) return; const d = (dir ?? goal?.clone() ?? cam.position.clone().sub(controls.target)).normalize(), center = b.getCenter(V());
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, n = insets(), ty = Math.tan(rad(persp.fov / 2)) * Math.max(200, h - n.t - n.b) / h * 0.9, tx = Math.tan(rad(persp.fov / 2)) * persp.aspect * Math.max(200, w - n.l - n.r) / w * 0.9;
    const look = new THREE.Matrix4().lookAt(d, V(), V(0, 1, 0)), right = V(), up = V(); look.extractBasis(right, up, V()); let dist = 0.1, hh = 0.03; // the eight corners of the box inside the free part of the screen
    for (let k = 0; k < 8; k++) { const c = V(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).sub(center), x = Math.abs(c.dot(right)), y = Math.abs(c.dot(up)); dist = Math.max(dist, c.dot(d) + Math.max(x / tx, y / ty)); hh = Math.max(hh, Math.max(x / tx, y / ty) * Math.tan(rad(persp.fov / 2))); }
    if (cam === ortho) { setOrthoHeight(hh); dist = Math.max(dist, whole.radius); }
    moveTo(center.clone().addScaledVector(d, dist), center, instant, { x: (n.l - n.r) / 2, y: (n.t - n.b) / 2 });
  }
  function setOrthoHeight(hh) { ortho.zoom = 1; ortho.top = hh; ortho.bottom = -hh; ortho.left = -hh * persp.aspect; ortho.right = hh * persp.aspect; ortho.updateProjectionMatrix(); }
  function setOrtho(v) {
    const next = v ? ortho : persp; if (next === cam) return; const d = cam.position.distanceTo(controls.target), t = Math.tan(rad(persp.fov / 2)); let dist = d;
    if (v) setOrthoHeight(d * t); else dist = ortho.top / ortho.zoom / t;
    next.position.copy(controls.target).addScaledVector(cam.position.clone().sub(controls.target).normalize(), dist); next.quaternion.copy(cam.quaternion); cam = next; for (const m of models.values()) m.useCamera(cam); controls.object = cam; controls.update(); draw(); refresh();
  }

  // ---- section
  const AX = { x: 0, y: 1, z: 2 };
  function setSection(s) { // { axis, t: 0..1 or pos, flip } or null; returns the position in metres
    if (!s) { cut = null; clip.length = 0; buildCaps(); draw(); refresh(); return null; }
    const b = boxOf(null), i = AX[s.axis], lo = b.min.getComponent(i), hi = b.max.getComponent(i), pos = s.pos ?? lo + (hi - lo) * s.t, n = V().setComponent(i, s.flip ? 1 : -1);
    cut = { i, pos, box: b, plane: new THREE.Plane(n, s.flip ? -pos : pos) }; clip[0] = cut.plane; buildCaps(); draw(); refresh(); return { pos, lo, hi };
  }
  let capBusy = false, capJob = 0;
  async function buildCaps() { // the cut faces, in the colour of each group; while the plane moves only the latest position counts
    capJob++; outline(); if (capBusy) return; capBusy = true;
    for (let job = 0; job !== capJob;) {
      job = capJob; const at = cut, made = [], mats = new Map(), mat = (k, f) => mats.get(k) ?? mats.set(k, f()).get(k), line = mat("line", () => new THREE.LineBasicMaterial({ color: capColor }));
      const crossed = (ids) => { const out = []; for (const i of ids) { const b = boxes.get(i); if (b && !S.hidden.has(i) && b.min.getComponent(at.i) <= at.pos && b.max.getComponent(at.i) >= at.pos) out.push(i); } return out; };
      const part = async (m, ids, color, lift) => { const o0 = m.object.position, s = await m.getSection(at.plane.clone().translate(o0.clone().negate()), ids); if (!s?.index) return; const p = new THREE.BufferAttribute(s.buffer.slice(0, s.index * 3), 3), lines = new THREE.BufferGeometry().setAttribute("position", p), fill = new THREE.BufferGeometry().setAttribute("position", p); fill.setIndex(s.fillsIndices); for (const o of [new THREE.LineSegments(lines, line), color && new THREE.Mesh(fill, mat(color, () => flat(color)))]) if (o) { o.position.copy(at.plane.normal).multiplyScalar(lift).add(o0); made.push(o); } };
      const group = (ids, color, lift = 0.001) => [...split(crossed(ids))].flatMap(([m, l]) => { const jobs = []; for (let k = 0; k < l.length; k += 10) jobs.push(part(models.get(m), l.slice(k, k + 10), color, lift)); return jobs; }); // ten at a time: fourteen times faster than all at once, and no face is left unfilled
      try { if (at) await Promise.all([...(S.tint ? S.tint.rows.flatMap((r) => group(r.ids, r.color)) : group(boxes.keys(), capColor)), ...group(S.selected, accent, 0.002)]); } catch (e) { console.error(e); }
      for (const o of caps.children) o.material.dispose(); clear(caps); if (made.length) caps.add(...made); draw();
    }
    capBusy = false;
  }
  function outline() {
    clear(frame); if (!cut) return; const { i, box } = cut, [u, v] = [0, 1, 2].filter((k) => k !== i), a = box.min.clone().subScalar(0.3), z = box.max.clone().addScalar(0.3), at = cut.pos + cut.plane.normal.getComponent(i) * 0.002;
    const P = (p, q) => V().setComponent(i, at).setComponent(u, p.getComponent(u)).setComponent(v, q.getComponent(v)); frame.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([P(a, a), P(z, a), P(z, z), P(a, z)]), planeMat));
  }

  // ---- picking and snapping
  const toScreen = (p) => { const q = p.clone().project(cam); return { x: (q.x + 1) / 2 * canvas.clientWidth, y: (1 - q.y) / 2 * canvas.clientHeight, front: q.z < 1 }; };
  const cast = (x, y, more) => { const r = canvas.getBoundingClientRect(), data = { camera: cam, mouse: new THREE.Vector2(x + r.left, y + r.top), dom: canvas, ...more }; return Promise.all([...models].map(async ([m, model]) => [m, await (more ? model.raycastWithSnapping(data) : model.raycast(data))])); };
  const near = (hits) => { let best = null; for (const [m, h] of hits) if (h && (!best || h.distance < best.distance)) best = { id: m * MODEL + h.localId, point: h.point, distance: h.distance, normal: h.normal }; return best; };
  const pick = async (x, y) => near(await cast(x, y));
  async function snap(x, y) {
    let h = await pick(x, y); for (let k = 0; !h && k < 8; k++) h = await pick(x + 7 * Math.cos(k * Math.PI / 4), y + 7 * Math.sin(k * Math.PI / 4)); // corners on the outline: look around the cursor
    if (!h) return null; const all = (await cast(x, y, { snappingClasses: [SnappingClass.POINT, SnappingClass.LINE] })).flatMap(([, l]) => l ?? []), n = h.normal?.clone(); let best = null; if (n && n.dot(h.point.clone().sub(cam.position)) > 0) n.negate();
    for (const r of all) { if ((cut && cut.plane.distanceToPoint(r.point) < -1e-4) || (n && n.dot(r.point) - n.dot(h.point) < -2e-3)) continue; // cut away, or behind the face under the cursor
      const s = toScreen(r.point), v = r.snappingClass === SnappingClass.POINT, d = Math.hypot(s.x - x, s.y - y) - (v ? 6 : 0); if (d < 8 && (!best || d < best.d)) best = { d, point: r.point, kind: v ? "vertex" : "edge" }; }
    return best ? { ...h, point: best.point, kind: best.kind } : { ...h, kind: "face" };
  }
  let down = null;
  canvas.addEventListener("pointerdown", (e) => { down = [e.offsetX, e.offsetY, e.button]; });
  canvas.addEventListener("pointermove", (e) => { if (!e.buttons) emit("hover", e.offsetX, e.offsetY); });
  canvas.addEventListener("pointerup", (e) => { if (down && down[2] === 0 && Math.hypot(e.offsetX - down[0], e.offsetY - down[1]) < 4) emit("click", e.offsetX, e.offsetY, e); down = null; });
  canvas.addEventListener("dblclick", (e) => emit("dbl", e.offsetX, e.offsetY));
  new ResizeObserver(resize).observe(canvas);

  return {
    on, add, remove, pick, snap, toScreen, fit, setOrtho, setSection, draw, moveTo, boxOf, renderer, library,
    get rotation() { return cam.matrixWorldInverse.elements; },
    setState(s) { const now = { ...S, ...s }, caps = now.tint !== S.tint || now.hidden !== S.hidden || now.selected !== S.selected, seen = now.hidden !== S.hidden; Object.assign(S, s); if (seen) measureAll(); edges.uniforms.ink.value = S.style === "shaded" ? 0 : 0.6; if (caps && cut) buildCaps(); draw(); return sync(); },
    setTheme(t) { edges.uniforms.edge.value.set(t.edge); capColor = t.cap; accent = t.accent; planeMat.color.set(accent); throughMat.color.set(accent); if (cut) buildCaps(); draw(); if (models.size) sync(); },
    idle: async () => { do { await new Promise((r) => setTimeout(r, 10)); await busy; } while (busy || capBusy); }, // for tests
    view(d) { fit(null, false, V(...d)); },
    volume: async (ids) => { let v = 0; await each(ids, async (m, l) => { v += await m.getItemsVolume(l); }); return v; },
    set insets(f) { insets = f; },
    nearIsLow: (axis) => (goal ?? cam.position.clone().sub(controls.target)).getComponent(AX[axis]) < 0, // which half of the model faces the camera
  };
}
