import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { TTFLoader } from "three/addons/loaders/TTFLoader.js";
import { Font } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { roundedRect, repairFont } from "./shapefix.js";
import { APPS, ROLES, STATS, STACK, LEDE, EMAIL } from "./content.js";
import { DETAILS } from "./details.js";
import { duo, duoPose, coverScreen } from "./phones.js";
import { createViewer } from "./viewer.js";
import * as sound from "./sound.js";
import { createHead } from "./head.js";

const $ = id => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
$("mail").href = "mailto:" + EMAIL;

// ---------- Plan, in metres. You walk towards -z: gate, hallway of years, octagonal glass room ----------
const GZ = -1.6, A0 = -6.2, STEP = 1.6, HW = 1.75, HE = 2.45, HR = 3.15;      // gate, hallway start, spacing, half width, eaves, ridge
const stopZ = i => A0 - 1.75 - i * STEP, A1 = stopZ(7) - 1.9, AP = 4.4, ZC = A1 - AP + .05, RE = 2.95, K = 1.25; // room: apothem, centre, eaves; cabinet scale
const EYE = 1.36;                                       // eye distance as a multiple of window height

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $("c"), powerPreference: "high-performance" });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color("#3a3346");
const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;

// ---------- Loading ----------
const man = new THREE.LoadingManager();
man.onProgress = (_, a, b) => document.querySelector("#load i").style.transform = `scaleX(${a / b})`;
const TL = new THREE.TextureLoader(man), aniso = renderer.capabilities.getMaxAnisotropy();
const tex = (f, srgb, rx = 1, ry = rx) => { const t = TL.load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const pbr = (n, r, o = {}) => new THREE.MeshStandardMaterial({ map: tex(`assets3d/tex/${n}_Diffuse.webp`, true, r), normalMap: tex(`assets3d/tex/${n}_nor_gl.webp`, false, r), roughnessMap: tex(`assets3d/tex/${n}_Rough.webp`, false, r), ...o });
const M = {
  floor: pbr("herringbone_parquet", .55, { color: "#c79f7c", roughness: 1.9, envMapIntensity: .16, normalScale: new THREE.Vector2(.45, .45) }),
  walnut: pbr("walnut_veneer", .9, { color: "#d6ad8c", envMapIntensity: .55 }),
  walnutDark: pbr("walnut_veneer", .9, { color: "#94694c", envMapIntensity: .5 }),
  wall: pbr("beige_wall_001", .7, { color: "#8fa6a0" }),
  hall: pbr("beige_wall_001", .7, { color: "#f0e6d6" }),
  rug: pbr("poly_wool_herringbone", 2.2, { color: "#c9703c" }),
  rugWool: null,
  grass: pbr("leafy_grass", .5, { color: "#7f9a6a" }), slab: pbr("concrete_pavement_02", .5, { color: "#b9b2ab" }), stone: pbr("castle_wall_slates", .7, { color: "#b3a797" }), path: pbr("pavement_01", .5, { color: "#a89c92" }),
  boucle: pbr("wool_boucle", 1.4, { color: "#fff" }),
  iron: new THREE.MeshStandardMaterial({ color: "#1b1e1f", metalness: .55, roughness: .42 }),
  trim: new THREE.MeshStandardMaterial({ color: "#efe7d8", roughness: .55 }),
  ceil: new THREE.MeshStandardMaterial({ color: "#f3ece0", roughness: .95 }),
  brass: new THREE.MeshStandardMaterial({ color: "#d9a657", metalness: 1, roughness: .27, envMapIntensity: 1.6 }),
  sign: new THREE.MeshStandardMaterial({ color: "#f0c27a", metalness: .55, roughness: .38, envMapIntensity: 1.5 }),
  cream: pbr("poly_wool_herringbone", 2.2, { color: new THREE.Color(1.9, 1.78, 1.58) }),
  black: new THREE.MeshStandardMaterial({ color: "#17181a", metalness: .8, roughness: .32 }),
  glow: new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffdca8").multiplyScalar(2.2) })
};

// ---------- Helpers ----------
const add = (o, x = 0, y = 0, z = 0, p = scene) => { o.position.set(x, y, z); p.add(o); return o; };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
// A box whose texture is laid out in real metres, with the grain along `grain`
function box(w, h, d, m, grain = "x") {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, off = Math.random() * 3;
  for (let i = 0; i < p.count; i++) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)], k = [0, 1, 2].filter(j => Math.abs(n.getComponent(i, j)) < .5), gi = "xyz".indexOf(grain);
    if (k[0] === gi) k.reverse();                       // v runs along the grain
    u.setXY(i, a[k[0]] + off, a[k[1]] + off * .7);
  }
  return mesh(g, m);
}
function panel(w, h, m, holes = []) {                   // flat wall, optional openings [x0,y0,x1,y1]
  const s = new THREE.Shape([[0, 0], [w, 0], [w, h], [0, h]].map(a => new THREE.Vector2(...a)));
  holes.forEach(([a, b, c, d]) => s.holes.push(new THREE.Path([[a, b], [a, d], [c, d], [c, b]].map(q => new THREE.Vector2(...q)))));
  m = m.clone(); m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide;
  return mesh(new THREE.ShapeGeometry(s), m);
}
function canvas(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}
function wrap(x, s, px, py, w, lh, max = 99) {
  let l = ""; const out = []; for (const q of s.split(" ")) { if (x.measureText(l + q).width > w && l) { out.push(l.trim()); l = ""; } l += q + " "; } out.push(l.trim());
  out.slice(0, max).forEach((t, i) => x.fillText(i === max - 1 && out.length > max ? t.replace(/[\s,.—]*$/, "…") : t, px, py + i * lh)); return py + Math.min(out.length, max) * lh;
}
const F = (px, w = 400, f = "Geist") => `${w} ${px}px ${f}`;
const picks = [];                                       // everything clickable
const clickable = (o, label, go) => { o.userData.label = label; o.userData.go = go; picks.push(o); return o; };
// Reading surfaces are evenly lit so text stays legible whatever the lamps are doing
const paper = t => new THREE.MeshBasicMaterial({ map: t, color: "#efe2cd" });
function framed(w, h, t, m = M.walnutDark, b = .045) {
  const g = new THREE.Group(); [[w + 2 * b, b, 0, (h + b) / 2, "x"], [w + 2 * b, b, 0, -(h + b) / 2, "x"], [b, h, (w + b) / 2, 0, "y"], [b, h, -(w + b) / 2, 0, "y"]].forEach(([a, c, x, y, gr]) => add(box(a, c, .045, m, gr), x, y, .022, g));
  const p = mesh(new THREE.PlaneGeometry(w, h), paper(t)); add(p, 0, 0, .012, g); g.userData.face = p; return g;
}
const fonts = Promise.all([document.fonts.load(F(20)), document.fonts.load(F(20, 600)), document.fonts.load(F(20, 400, "Kalam"))]);
const [ttf, hdr] = await Promise.all([new TTFLoader(man).loadAsync("../fonts/geist600.ttf"), new RGBELoader(man).loadAsync("assets3d/tex/bryanston_park_sunrise.hdr"), fonts]);
const font = repairFont(new Font(ttf));
hdr.mapping = THREE.EquirectangularReflectionMapping; scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(hdr).texture; scene.environmentIntensity = .34;
// envMapIntensity only applies to materials that hold the environment map themselves
for (const k of ["brass", "sign", "iron"]) M[k].envMap = scene.environment;
const letters = (s, size, depth, m = M.sign) => { const g = new TextGeometry(s, { font, size, depth, curveSegments: 8, bevelEnabled: true, bevelSize: size * .012, bevelThickness: size * .02, bevelSegments: 2 }); g.computeBoundingBox(); return mesh(g, m); };
const gltf = new GLTFLoader(man).setMeshoptDecoder(MeshoptDecoder);
async function model(n, x, y, z, s = 1, ry = 0, p = scene) {
  const o = (await gltf.loadAsync(`assets3d/models/${n}.glb`)).scene; o.scale.setScalar(s); o.rotation.y = ry;
  o.traverse(q => { if (q.isMesh) { q.castShadow = q.receiveShadow = true; } }); return add(o, x, y, z, p);
}

// ---------- Building blocks ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z), ironG = [], rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
function beam(a, b, t = .05, d = t) {                   // iron bar between two points, merged into one mesh later
  const g = new THREE.BoxGeometry(t, a.distanceTo(b), d), m = new THREE.Matrix4(), dir = b.clone().sub(a).normalize();
  m.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir)); m.setPosition(a.clone().add(b).multiplyScalar(.5)); ironG.push(g.applyMatrix4(m));
}
const glassG = [], quad = (...p) => { const g = new THREE.BufferGeometry().setFromPoints([p[0], p[1], p[2], p[0], p[2], p[3]]); g.computeVertexNormals(); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(12), 2)); return g; };
// One glazed bay between two floor points: plinth, rails, arch, transom lights
function bay(a, b, H, tr, arch = true) {
  const at = (t, y) => a.clone().lerp(b, t).setY(y), L = a.distanceTo(b), n = Math.max(2, Math.round(L / .85));
  beam(at(0, .36), at(1, .36), .07); beam(at(0, tr), at(1, tr), .06); beam(at(0, H), at(1, H), .11);
  for (let i = 1; i < n; i++) beam(at(i / n, tr), at(i / n, H), .035);
  if (arch) { const r = Math.min(.36, (tr - 1.05) / L), pts = []; for (let i = 0; i <= 14; i++) { const q = Math.PI * i / 14; pts.push(at(.5 - Math.cos(q) * r, tr - .06 - r * L + Math.sin(q) * r * L)); } for (let i = 0; i < 14; i++) beam(pts[i], pts[i + 1], .034); beam(at(.5 - r, .36), pts[0], .034); beam(at(.5 + r, .36), pts[14], .034); }
  glassG.push(quad(at(0, .36), at(1, .36), at(1, H), at(0, H))); const m = at(.5, .18), w = box(L, .36, .09, M.iron); w.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); add(w, m.x, m.y, m.z);
}
const blobT = canvas(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, "rgba(0,0,0,.75)"); g.addColorStop(.55, "rgba(0,0,0,.4)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, w, w); });
const blobM = new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false });
const blob = (x, z, w, d, y = .012, p = scene) => { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, d), blobM), x, y, z, p); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m; };
const gltfC = {}, load = n => gltfC[n] ??= gltf.loadAsync(`assets3d/models/${n}.glb`);
// Plant packs hold several plants side by side: pick those whose node name ends in `end`
async function plant(n, end, x, y, z, s = 1, ry = rnd() * 6, p = scene) {
  const src = (await load(n)).scene, g = new THREE.Group(); src.children.filter(c => end.test(c.name)).forEach(c => { const k = c.clone(); k.position.set(0, 0, 0); k.traverse(q => { if (q.isMesh) { q.castShadow = false; q.receiveShadow = true; if (q.material.map) { q.material.alphaTest = Math.max(q.material.alphaTest, .4); q.material.transparent = false; } } }); g.add(k); });
  g.scale.setScalar(s); g.rotation.y = ry; return add(g, x, y, z, p);
}
const jobs = [];

// ---------- Dusk garden ----------
{ const t = TL.load("assets3d/tex/sky.webp"); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const el = 90 - 600 / 4096 * 180, len = 1900 / 4096 * Math.PI, g = new THREE.SphereGeometry(90, 64, 24, 0, Math.PI * 2, (90 - el) * Math.PI / 180, len); g.scale(-1, 1, 1);
  const s = add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(.62, .55, .6), fog: false })), 0, 1.6, -14); s.rotation.y = 2.32; }
{ const g = new THREE.CircleGeometry(58, 64, 0, Math.PI * 2), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(1, 1, 1, i ? 0 : 1); const u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getY(i)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 4));
  const m = M.grass; m.vertexColors = true; m.transparent = true; const f = add(mesh(g, m), 0, -.02, -13); f.rotation.x = -Math.PI / 2; f.castShadow = false; }
const slab = (w, d, x, y, z, m, h = .12) => { const b = box(w, h, d, m); return add(b, x, y - h / 2, z); };
slab(2.3, 9, 0, .012, A0 + 4.6, M.path, .1); slab(4.6, 1.5, 0, .05, A0 + .5, M.slab); slab(3.8, .9, 0, .1, A0 + .2, M.slab);
// grass blades around the gate and path
{ const n = 16000, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-.007, 0, 0, .007, 0, 0, .012, .1, .02], 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const o = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9 }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const s = rnd() < .5 ? -1 : 1, x = s * (1.17 + rnd() ** 1.6 * 5.5), z = 2.2 - rnd() * 8; q.setFromEuler(new THREE.Euler((rnd() - .5) * .7, rnd() * 6.3, (rnd() - .5) * .7)); const k = .5 + rnd() * 1.1; o.setMatrixAt(i, m.compose(V(x, -.02, z), q, V(k, k, k))); o.setColorAt(i, c.setHSL(.24 + rnd() * .06, .38, .13 + rnd() * .1)); } o.receiveShadow = true; scene.add(o); }

// ---------- The gate ----------
const leaves = [];
jobs.push(load("large_iron_gate").then(g => { for (const c of [...g.scene.children]) { const b = new THREE.Box3().setFromObject(c), s = Math.sign(b.getCenter(V(0, 0, 0)).x) || 1; let L = leaves.find(l => l.s === s); if (!L) { L = { s, g: add(new THREE.Group(), s * 1.5, .02, GZ) }; leaves.push(L); } c.position.x -= s * 1.5; c.traverse(q => { if (q.isMesh) { q.material.color.set("#6d6a66"); q.castShadow = true; } }); L.g.add(c); } }));
for (const s of [-1, 1]) {
  add(box(.56, 2.75, .56, M.stone, "y"), s * 1.84, 1.375, GZ); add(box(.7, .1, .7, M.slab), s * 1.84, 2.8, GZ); add(box(.68, .22, .68, M.slab), s * 1.84, .1, GZ);
  add(box(5, .85, .36, M.stone, "y"), s * 4.62, .42, GZ); add(box(5.05, .07, .48, M.slab), s * 4.62, .88, GZ); blob(s * 1.84, GZ, 1.5, 1.5, .03);
}
beam(V(-1.84, 3.12, GZ), V(1.84, 3.12, GZ), .3, .1); for (const s of [-1, 1]) { beam(V(s * 1.84, 2.85, GZ), V(s * 1.84, 3.12, GZ), .1); beam(V(s * 1.84, 3.28, GZ), V(s * 2.25, 3.28, GZ), .04); }
{ const t = letters("Hemant Kumar Kaushik", .33, .05), w = t.geometry.boundingBox.max.x, k = Math.min(1, 4 / w); t.scale.setScalar(k); add(t, -w * k / 2, 3.32, GZ - .02);
  const c = letters("In love with code for 14 years", .098, .012); const cw = c.geometry.boundingBox.max.x, ck = Math.min(1, 3.4 / cw); c.scale.setScalar(ck); add(c, -cw * ck / 2, 3.085, GZ + .052); }
const plaque = (w, h, draw) => { const g = framed(w, h, canvas(900, Math.round(900 * h / w), draw), M.brass, .018); return g; };
{ const p = add(plaque(.4, .62, (c, w, h) => { c.fillStyle = "#1f2523"; c.fillRect(0, 0, w, h); c.fillStyle = "#f3d9a4"; c.font = F(92, 600); let y = wrap(c, "Systems that scale, AI that ships.", 70, 150, w - 140, 104); c.font = F(50); c.fillStyle = "#f4ead7"; y = wrap(c, "14 years taking systems from whiteboard to production scale.", 70, y + 30, w - 140, 68); c.fillStyle = "#f3d9a4"; c.font = F(50, 600); y += 50; for (const q of ["SEEK", "OLX Group", "Wood Mackenzie", `${APPS.filter(a => a.status === "On the App Store").length} iOS apps live`, `${APPS.filter(a => a.status !== "On the App Store").length} more in progress`]) { c.fillText(q, 70, y); y += 78; } }), -1.84, 1.6, GZ + .285); clickable(p, "Who lives here?", "hello");
  const q = add(plaque(.4, .62, (c, w, h) => { c.fillStyle = "#1f2523"; c.fillRect(0, 0, w, h); c.fillStyle = "#f3d9a4"; c.font = F(104, 600); let y = wrap(c, "Let’s build something.", 70, 165, w - 140, 116); c.font = F(52); c.fillStyle = "#f4ead7"; y = wrap(c, "Whether it’s a distributed system, an AI pipeline, or just a good conversation about engineering — my inbox is open.", 70, y + 30, w - 140, 72); c.fillStyle = "#f3d9a4"; c.font = F(46, 600); c.fillText(EMAIL, 70, h - 90); }), 1.84, 1.6, GZ + .285); clickable(q, "Say hello", "contact"); }
const door = (w, h, x, y, z, label, go) => clickable(add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })), x, y, z), label, go);
door(2.95, 2.9, 0, 1.45, GZ + .1, "Open the gate", "career/1");
for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { jobs.push(plant("shrub_03", /_[ab]$/, s * (2.7 + i * .95), 0, GZ + .55 + rnd() * .2, 2.1 + rnd() * .8)); jobs.push(plant("shrub_04", /./, s * (2.4 + i * 1.05), 0, GZ - .7 - rnd() * .5, 3.4 + rnd())); if (i < 3) jobs.push(plant("periwinkle_plant", new RegExp(`_0${i + 1}_`), s * (2.35 + i * .55), 0, GZ + .95, 1.3)); }

// ---------- Lanterns: iron, glass, candle, flame, and a warm pool on the ground ----------
const lamps = []; const lantern = (x, z, h = .42, y = .012) => lamps.push([x, y, z, h]);
for (const s of [-1, 1]) { lantern(s * 1.38, .35, .5); lantern(s * 1.72, .15, .34); lantern(s * 1.5, -.35, .28); lantern(s * 2.6, GZ, .38, .92); lantern(s * 4.1, GZ, .46, .92); for (const z of [-3, -4.4]) { lantern(s * 1.42, z, .44); lantern(s * 1.66, z - .24, .3); } lantern(s * 1.62, A0 + .55, .56, .05); lantern(s * 1.95, A0 + .75, .38, .05); }

// ---------- Hallway of years: a glass passage ----------
{ const n = 6, L = A0 - A1, z = i => A0 - L * i / n;
  slab(2 * HW + .1, L + .1, 0, .1, (A0 + A1) / 2, M.slab, .1); const run = add(box(1.05, .014, L - .3, M.rug), 0, .109, (A0 + A1) / 2);
  for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { beam(V(s * HW, 0, z(i)), V(s * HW, HE, z(i)), .1); beam(V(s * HW, HE, z(i)), V(0, HR, z(i)), .06); if (i < n) { bay(V(s * HW, 0, z(i)), V(s * HW, 0, z(i + 1)), HE, 2.02); glassG.push(quad(V(s * HW, HE, z(i)), V(s * HW, HE, z(i + 1)), V(0, HR, z(i + 1)), V(0, HR, z(i)))); beam(V(s * HW, HE, (z(i) + z(i + 1)) / 2), V(0, HR, (z(i) + z(i + 1)) / 2), .03); } }
  beam(V(0, HR, A0), V(0, HR, A1), .08);
  // entrance front
  for (const s of [-1, 1]) { beam(V(s * 1.02, 0, A0), V(s * 1.02, HE, A0), .08); bay(V(s * 1.02, 0, A0), V(s * HW, 0, A0), HE, 2.1, false); } beam(V(-1.02, 2.14, A0), V(1.02, 2.14, A0), .07); beam(V(-HW, HE, A0), V(HW, HE, A0), .11);
  for (const x of [-.5, 0, .5]) beam(V(x, 2.14, A0), V(x, HR - Math.abs(x) * .4, A0), .035);
}
const facing = () => .5, roleAt = i => V(-1.1, 1.36, stopZ(i)); // every board stands on the left; the right side is garden
ROLES.forEach((o, i) => {
  const t = canvas(1560, 1240, (c, W, H) => { c.fillStyle = "#fbf6ec"; c.fillRect(0, 0, W, H); c.fillStyle = "#211a14"; c.font = F(128, 600); c.fillText(o.co, 90, 190); c.fillStyle = "#a94f0a"; c.font = F(o.title.length > 40 ? 46 : 56, 600); let y = wrap(c, `${o.title}, ${o.when}`, 94, 282, W - 188, 62); c.fillStyle = "#33291f"; c.font = F(56); y = wrap(c, o.blurb, 94, y + 34, W - 188, 74) + 18; c.font = F(49); for (const p of o.pts) { c.strokeStyle = "#d9c8ab"; c.lineWidth = 3; c.beginPath(); c.moveTo(94, y - 36); c.lineTo(W - 94, y - 36); c.stroke(); y = wrap(c, p, 94, y + 28, W - 188, 62) + 24; } });
  const g = add(new THREE.Group(), ...roleAt(i).toArray()); g.rotation.y = facing(i); const fr = framed(1.02, .81, t, M.walnut, .04); g.add(fr); clickable(fr, `${o.co}, ${o.when}`, `career/${i + 1}`);
  for (const s of [-1, 1]) { add(box(.035, 1.72, .035, M.iron, "y"), s * .57, -.4, -.02, g); add(box(.05, .03, .3, M.iron), s * .57, -1.245, 0, g); }
  const y = letters(o.when.slice(0, 4), .2, .035), b = y.geometry.boundingBox; add(y, -b.max.x / 2, .47, -.02, g); add(box(1.18, .025, .06, M.iron), 0, .457, 0, g);
  const s = -1; blob(s * 1.1, stopZ(i), 1.5, .6, .112);
  jobs.push(plant(["calathea_orbifolia_01", "fern_02", "anthurium_botany_01", "fern_02"][i % 4], [/_a$/, /_b$/, /_b$/, /_c$/][i % 4], s * 1.42, .1, stopZ(i) - .62, 1.25), plant("shrub_03", /_c$/, s * 1.5, .1, stopZ(i) + .55, 1.7), plant(["anthurium_botany_01", "calathea_orbifolia_01"][i % 2], /_[ac]$/, -s * 1.4, .1, stopZ(i) + .05, 1.15));
  lantern(1.3, stopZ(i) - .35, .38, .1); lantern(1.07, stopZ(i) - .18, .24, .1);
  if (i % 2) { add(mesh(new THREE.CylinderGeometry(.17, .13, .3, 28), new THREE.MeshStandardMaterial({ color: "#a65a38", roughness: .85 })), 1.36, .25, stopZ(i) + .62); jobs.push(plant("pachira_aquatica_01", [/_a$/, /_c$/, /_d$/][i % 3], 1.36, .39, stopZ(i) + .62, .95)); } else jobs.push(plant("fern_02", /_b$/, 1.38, .1, stopZ(i) + .6, 1.5));
});
door(1.6, 2.2, 0, 1.2, A1 + .1, "Go into the glass room", "room");

// ---------- The octagonal glass room ----------
const RAD = Math.PI / 180, R8 = AP / Math.cos(22.5 * RAD), on = (deg, r, y = 0) => V(Math.sin(deg * RAD) * r, y, ZC - Math.cos(deg * RAD) * r); // 0° is the back wall
{ const apex = V(0, 4.75, ZC);
  for (let k = 0; k < 8; k++) { const a = on(45 * k - 22.5, R8), b = on(45 * k + 22.5, R8), up = q => q.clone().setY(RE); beam(a, up(a), .15); beam(up(a), apex, .07); beam(up(a).lerp(up(b), .5), apex, .035);
    if (k !== 4) bay(a, b, RE, 2.36); else { beam(up(a), up(b), .11); beam(a.clone().setY(2.36), b.clone().setY(2.36), .07); for (const t of [.25, .5, .75]) beam(a.clone().lerp(b, t).setY(2.36), a.clone().lerp(b, t).setY(RE), .035); } }
  const roof = (r, y0, y1, m, r2 = .01) => add(mesh(new THREE.CylinderGeometry(r2, r, y1 - y0, 8, 1, true, Math.PI / 8), m), 0, (y0 + y1) / 2, ZC);
  roof(R8 + .35, RE - .1, 4.95, new THREE.MeshStandardMaterial({ color: "#3b4046", metalness: .6, roughness: .45 })); const inn = roof(R8, RE, 4.78, new THREE.MeshStandardMaterial({ color: "#f0dcc0", roughness: .95, side: THREE.BackSide, emissive: "#d99a55", emissiveIntensity: .12 })); inn.castShadow = false;
  roof(.75, 4.75, 5.35, M.iron, .3); add(mesh(new THREE.SphereGeometry(.17, 24, 16), M.iron), 0, 5.5, ZC);
  const f = add(mesh(new THREE.CircleGeometry(R8, 8, Math.PI / 8), M.floor), 0, .1, ZC); f.rotation.x = -Math.PI / 2; const u = f.geometry.attributes.uv, p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getY(i)); add(mesh(new THREE.CylinderGeometry(R8 + .5, R8 + .5, .1, 48), M.slab), 0, .045, ZC); }
// everything in the room stands on this level
const room = add(new THREE.Group(), 0, .1, 0);
// hand-knotted style rug
{ const t = canvas(2048, 2048, (x, w) => { const c = w / 2, C = ["#c2185b", "#e4476f", "#f08a4b", "#f6c9a8", "#7d1846", "#d6336c", "#2f5d5a"]; x.fillStyle = C[0]; x.fillRect(0, 0, w, w); x.translate(c, c);
    const petals = (n, r, l, b, col, ln) => { for (let i = 0; i < n; i++) { x.save(); x.rotate(i * Math.PI * 2 / n); x.beginPath(); x.moveTo(0, -r); x.bezierCurveTo(b, -r - l * .35, b, -r - l * .75, 0, -r - l); x.bezierCurveTo(-b, -r - l * .75, -b, -r - l * .35, 0, -r); x.fillStyle = col; x.fill(); if (ln) { x.strokeStyle = ln; x.lineWidth = 6; x.stroke(); } x.restore(); } }, ring = (r, l, col) => { x.beginPath(); x.arc(0, 0, r, 0, 7); x.strokeStyle = col; x.lineWidth = l; x.stroke(); };
    ring(985, 60, C[4]); ring(935, 26, C[3]); ring(800, 230, C[1]); petals(36, 715, 170, 46, C[4], C[3]); petals(36, 745, 95, 22, C[2]); ring(690, 18, C[3]); petals(24, 440, 220, 66, C[5], C[3]); petals(24, 480, 130, 30, C[3]); petals(24, 520, 70, 14, C[4]); ring(420, 22, C[2]); petals(16, 200, 200, 60, C[4], C[2]); petals(16, 235, 120, 28, C[2]); ring(190, 14, C[3]); petals(12, 30, 150, 34, C[3], C[4]); petals(12, 40, 80, 14, C[0]);
    x.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 26000; i++) { x.fillStyle = i % 2 ? "rgba(255,225,200,.10)" : "rgba(60,0,30,.11)"; x.fillRect(rnd() * w, rnd() * w, 3 + rnd() * 26, 2); } });
  const m = new THREE.MeshStandardMaterial({ map: t, normalMap: M.rug.normalMap, roughness: .95 }), r = add(mesh(new THREE.CylinderGeometry(2.05, 2.05, .02, 72), [M.rug, m, m]), 0, .01, ZC + .1, room); }
// curved sofa in four cushions
const cloth = M.boucle.clone(); cloth.map = null; cloth.color.set("#efe2cf"); cloth.roughnessMap = null; cloth.roughness = .95; const wick = new THREE.MeshStandardMaterial({ color: "#5a3823", roughness: .75, normalMap: M.rug.normalMap });
function arc(profile, d0, d1, m) { // profile [r, y][], angles in room degrees
  const a = (180 - d1) * RAD, l = (d1 - d0) * RAD, pts = profile.map(p => new THREE.Vector2(...p)); add(mesh(new THREE.LatheGeometry([...pts, pts[0]], 14, a, l), m), 0, 0, ZC, room);
  for (const [d, s] of [[d0, 1], [d1, -1]]) { const mm = m.clone(); mm.side = THREE.DoubleSide; mm.normalMap = null; const c = add(mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), mm), 0, 0, ZC, room); c.rotation.y = (90 - d) * RAD; } }
const soft = (r0, r1, y0, y1, k) => { const o = []; for (const [cx, cy, s] of [[r1 - k, y0 + k, -90], [r1 - k, y1 - k, 0], [r0 + k, y1 - k, 90], [r0 + k, y0 + k, 180]]) for (let i = 0; i <= 5; i++) o.push([cx + Math.cos((s + i * 18) * RAD) * k, cy + Math.sin((s + i * 18) * RAD) * k]); return o; };
const S0 = -118, S1 = -30, SN = 4; arc(soft(2.42, 3.42, .03, .27, .02), S0, S1, wick);
for (let i = 0; i < SN; i++) { const w = (S1 - S0) / SN, a = S0 + i * w + .25, b = a + w - .5; arc(soft(2.36, 3.22, .27, .47, .07), a, b, cloth); arc(soft(3.12, 3.44, .3, .92, .11), a, b, cloth); }
// cushions
const pats = [["#d61f5c", "dots"], ["#ee7a33", "stripe"], ["#f3dcc0", "flower"], ["#3f5a50", "plain"], ["#c4303a", "flower"], ["#f0a05a", "dots"], ["#e8d8c4", "stripe"]].map(([c, k]) => new THREE.MeshStandardMaterial({ roughness: .92, normalMap: M.boucle.normalMap, map: canvas(512, 512, (x, w) => { x.fillStyle = c; x.fillRect(0, 0, w, w); const alt = ["#fbe3c8", "#d61f5c", "#f0893f", "#7d1846"]; if (k === "stripe") for (let i = 0; i < 12; i++) { x.fillStyle = alt[(i + (c === "#ee7a33" ? 0 : 1)) % 4]; x.fillRect(i * 44, 0, 15, w); } if (k === "dots") for (let i = 0; i < 64; i++) { x.fillStyle = alt[i % 2 ? 0 : 3]; x.beginPath(); x.ellipse((i % 8) * 66 + 24, Math.floor(i / 8) * 66 + 24, 15, 22, i, 0, 7); x.fill(); } if (k === "flower") for (let i = 0; i < 16; i++) { const X = (i % 4) * 130 + 60, Y = Math.floor(i / 4) * 130 + 60; for (let j = 0; j < 6; j++) { x.fillStyle = alt[(i % 3) + 1]; x.beginPath(); x.ellipse(X + Math.cos(j * 1.05) * 26, Y + Math.sin(j * 1.05) * 26, 24, 13, j * 1.05, 0, 7); x.fill(); } x.fillStyle = "#f9d27a"; x.beginPath(); x.arc(X, Y, 12, 0, 7); x.fill(); } }) }));
const pilG = (() => { const g = new THREE.SphereGeometry(1, 36, 24), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = Math.max(Math.abs(x), Math.abs(y)) || 1e-6, l = Math.hypot(x, y) || 1e-6, k = l / m, X = x * k, Y = y * k, e = 1 - .09 * (1 - X * X) * Y * Y - 0; p.setXYZ(i, X * (1 - .08 * (1 - Y * Y)) * .24, Y * (1 - .08 * (1 - X * X)) * .24, Math.sign(z) * Math.pow(Math.abs(z), .8) * .1); u.setXY(i, X / 2 + .5, Y / 2 + .5); } g.computeVertexNormals(); return g; })();
[-114, -105, -97, -88, -79, -69, -60, -50, -40, -33].forEach((d, i) => { const q = on(d, 3.0 - (i % 3) * .05, .66), o = add(mesh(pilG, pats[i * 3 % 7]), q.x, q.y, q.z, room); o.rotation.set(-.28, -d * RAD, (rnd() - .5) * .3, "YXZ"); });
// round woven table
const wax = new THREE.MeshStandardMaterial({ color: "#ffe3b8", emissive: "#ff8a2e", emissiveIntensity: .75, roughness: .6 }), flame = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb347").multiplyScalar(5) });
{ const g = [], c = new THREE.CatmullRomCurve3([V(.4, .02, 0), V(.56, .13, 0), V(.57, .27, 0), V(.45, .4, 0)]), t = new THREE.TubeGeometry(c, 14, .0105, 6); for (let i = 0; i < 52; i++) g.push(t.clone().rotateY(i * Math.PI * 2 / 52)); for (const [r, y] of [[.4, .02], [.55, .11], [.578, .2], [.55, .3], [.45, .4]]) g.push(new THREE.TorusGeometry(r, .013, 6, 60).rotateX(Math.PI / 2).translate(0, y, 0));
  const T = add(new THREE.Group(), 0, .02, ZC + .1, room); T.add(mesh(mergeGeometries(g), new THREE.MeshStandardMaterial({ color: "#74472a", roughness: .6 }))); add(mesh(new THREE.CylinderGeometry(.5, .5, .03, 56), M.walnut), 0, .42, 0, T); blob(0, ZC + .1, 1.7, 1.7, .126); add(mesh(new THREE.CylinderGeometry(.24, .22, .03, 40), M.brass), .08, .45, .06, T);
  jobs.push(model("brass_vase_01", -.17, .435, -.12, .42, 0, T)); for (let i = 1; i < 5; i++) jobs.push(plant("periwinkle_plant", new RegExp(`_0${i}_`), -.17, .66, -.12, .75, i * 1.6, T)); for (const [x, z, h] of [[.02, .1, .11], [.14, .12, .08], [.1, 0, .14]]) candle(x, .465, z, h, T); }
function candle(x, y, z, h, p) { add(mesh(new THREE.CylinderGeometry(.032, .032, h, 20), wax), x, y + h / 2, z, p); const f = add(new THREE.Mesh(new THREE.SphereGeometry(.011, 10, 10), flame), x, y + h + .02, z, p); f.scale.y = 2.1; }
// table lamps on slim stands
function tableLamp(d, r, h = .72) { const q = on(d, r), g = add(new THREE.Group(), q.x, 0, q.z, room); add(mesh(new THREE.CylinderGeometry(.2, .2, .03, 32), M.walnutDark), 0, h, 0, g); add(mesh(new THREE.CylinderGeometry(.02, .03, h, 12), M.iron), 0, h / 2, 0, g); add(mesh(new THREE.CylinderGeometry(.14, .16, .02, 24), M.iron), 0, .01, 0, g);
  add(mesh(new THREE.LatheGeometry([[0, 0], [.07, 0], [.08, .02], [.05, .06], [.09, .14], [.085, .2], [.03, .27], [.02, .34], [0, .34]].map(a => new THREE.Vector2(...a)), 28), M.brass), 0, h + .015, 0, g); add(new THREE.Mesh(new THREE.CylinderGeometry(.11, .2, .24, 36, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd296").multiplyScalar(1.25), side: THREE.DoubleSide })), 0, h + .43, 0, g); }
for (const d of [-122, -74, -27, 74]) tableLamp(d, 3.82);
// festoon chandelier
const bulbs = [], cords = []; for (let i = 0; i < 19; i++) { const a = i * 2.4, r = .1 + .55 * Math.sqrt(i / 19), y = 2.25 + rnd() * .75; bulbs.push([Math.cos(a) * r, y, ZC + Math.sin(a) * r, 1]); cords.push([V(Math.cos(a) * r, y + .06, ZC + Math.sin(a) * r), V(Math.cos(a) * r * .3, 4.3, ZC + Math.sin(a) * r * .3)]); }
for (const x of [0]) for (let i = 0; i < (A0 - A1 - .4) / .56; i++) bulbs.push([x, HR - .2 - .12 * Math.abs(Math.sin(i * Math.PI / 4)), A0 - .3 - i * .56, .62]);
for (const s of [-1, 1]) for (let i = 0; i <= 9; i++) { const t = i / 9; bulbs.push([s * (2.2 - t * .5), 3.2 - t * .7 - Math.sin(t * Math.PI) * .45, GZ + (A0 - GZ) * t, .7]); }
cords.forEach(([a, b]) => beam(a, b, .006));

// ---------- Desk corner: laptop and whiteboard ----------
const DA = 47, desk = add(new THREE.Group(), ...on(DA, 3.45).toArray(), room); desk.rotation.y = -DA * RAD;
const board = framed(1.32, .82, canvas(1980, 1230, (x, w, h) => {
  x.fillStyle = "#f8f8f4"; x.fillRect(0, 0, w, h); x.fillStyle = "#26323c"; x.font = F(92, 400, "Kalam"); x.fillText("from whiteboard", 90, 140); x.fillStyle = "#c2500c"; x.fillText("to production scale", 800, 140);
  x.lineWidth = 6; x.lineCap = "round"; const c = ["#26323c", "#1f5fa8", "#1f7a4d", "#c2500c", "#26323c"];
  STACK.forEach(([a, b], i) => { const y = 215 + i * 192, X = 90 + (i % 2) * 40; x.strokeStyle = x.fillStyle = c[i]; x.beginPath(); x.moveTo(X, y + 4); x.lineTo(X + 340, y - 3); x.lineTo(X + 345, y + 122); x.lineTo(X - 4, y + 118); x.closePath(); x.stroke(); x.font = F(62, 400, "Kalam"); x.fillText(a, X + 30, y + 82); x.font = F(58, 400, "Kalam"); x.fillText(b, X + 420, y + 82);
    if (i < 4) { x.beginPath(); x.moveTo(X + 170, y + 126); x.lineTo(X + 190, y + 180); x.lineTo(X + 172, y + 164); x.moveTo(X + 190, y + 180); x.lineTo(X + 202, y + 160); x.stroke(); } });
}), M.trim, .03);
add(board, 0, 1.66, -.62, desk); clickable(board, "See how the systems fit together", "stack"); for (const s of [-1, 1]) add(box(.04, 2.1, .04, M.iron, "y"), s * .62, 1.05, -.66, desk);

// ---------- Cabinet: nine little rooms ----------
const CW = .70, CH = .42, CD = .47, T = .03, CX = 0, CB = .50, CF = .53, cabW = 3 * CW + 4 * T, cabH = 3 * CH + 4 * T;
const cab = add(new THREE.Group(), 0, 0, ZC - AP + .1); cab.scale.setScalar(K);
const cells = [], isOpen = a => a.status === "On the App Store", cellPos = i => [CX - cabW / 2 + T + CW / 2 + (i % 3) * (CW + T), CB + T + CH / 2 + (2 - Math.floor(i / 3)) * (CH + T)];
{
  const cz = CF - CD / 2;
  for (let i = 0; i < 4; i++) { add(box(T, cabH, CD, M.walnut, "y"), CX - cabW / 2 + T / 2 + i * (CW + T), CB + cabH / 2, cz, cab); add(box(cabW, T, CD - .002, M.walnut), CX, CB + T / 2 + i * (CH + T), cz, cab); }
  add(box(cabW, cabH, .015, M.walnutDark), CX, CB + cabH / 2, CF - CD, cab);
  add(box(cabW + .07, .035, CD + .05, M.walnut), CX, CB + cabH + .0175, cz + .012, cab); add(box(cabW + .035, .02, CD + .03, M.walnutDark), CX, CB + cabH - .004, cz + .012, cab);
  // drawers with brass label plates carrying the headline numbers
  add(box(cabW, .36, CD - .02, M.walnutDark), CX, CB - .18, cz - .01, cab); const dw = cabW / 4;
  STATS.forEach(([n, l], i) => {
    const x = CX - cabW / 2 + dw * (i + .5); add(mesh(new RoundedBoxGeometry(dw - .018, .325, .022, 3, .006), M.walnut), x, CB - .18, CF - .006, cab);
    const t = canvas(720, 330, (c, w, h) => { c.fillStyle = "#f6eedd"; c.fillRect(0, 0, w, h); c.fillStyle = "#2a1d12"; c.textAlign = "center"; c.font = F(170, 600); c.fillText(n, w / 2, 178); c.font = F(58); c.fillText(l, w / 2, 272); });
    add(mesh(new RoundedBoxGeometry(.345, .165, .012, 2, .005), M.brass), x, CB - .135, CF + .008, cab); add(mesh(new THREE.PlaneGeometry(.32, .147), paper(t, .2)), x, CB - .135, CF + .0146, cab);
    const k = add(mesh(new THREE.SphereGeometry(.015, 20, 16), M.brass), x, CB - .275, CF + .026, cab); const st = add(mesh(new THREE.CylinderGeometry(.006, .009, .02, 12), M.brass), x, CB - .275, CF + .012, cab); st.rotation.x = Math.PI / 2;
  });
  for (const sx of [-1, 1]) for (const dz of [.05, CD - .06]) { const l = add(mesh(new THREE.CylinderGeometry(.026, .015, .15, 20), M.walnutDark), CX + sx * (cabW / 2 - .1), .07, CF - dz, cab); l.rotation.z = sx * .08; }
}
const rr = (w, h, r) => { const s = roundedRect(w, h, r);
  const g = new THREE.ShapeGeometry(s, 10), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; };
const img = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = u; });
const css = c => { const x = document.createElement("canvas").getContext("2d"); x.fillStyle = c; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return new THREE.Color().setRGB(d[0] / 255, d[1] / 255, d[2] / 255, THREE.SRGBColorSpace); };
const gradient = canvas(8, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#fff"); g.addColorStop(.5, "#777"); g.addColorStop(1, "#2a2a2a"); x.fillStyle = g; x.fillRect(0, 0, w, h); });
// An app that is not out yet: dim shelf, warning tape and a hanging sign. It cannot be entered
const tapeT = canvas(1024, 64, (x, w, h) => { x.fillStyle = "#f2b632"; x.fillRect(0, 0, w, h); x.fillStyle = "#1c1a18"; for (let i = -1; i < 17; i++) { x.beginPath(); x.moveTo(i * 64, h); x.lineTo(i * 64 + 32, h); x.lineTo(i * 64 + 64, 0); x.lineTo(i * 64 + 32, 0); x.fill(); } });
function building(a, i, g, col, x, y) {
  const L = Math.hypot(CW, CH) - .035, an = Math.atan2(CH, CW); for (const s of [-1, 1]) { const t = add(new THREE.Mesh(new THREE.PlaneGeometry(L, .036, 24, 1), new THREE.MeshStandardMaterial({ map: tapeT, roughness: .55, side: THREE.DoubleSide, emissive: "#fff", emissiveMap: tapeT, emissiveIntensity: .22 })), 0, 0, s > 0 ? -.012 : -.008, g); t.rotation.z = s * an; const p = t.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin((p.getX(k) / L + .5) * Math.PI) * -.012); t.geometry.computeVertexNormals(); }
  const it = new THREE.CanvasTexture(icons[i]); it.colorSpace = THREE.SRGBColorSpace; it.anisotropy = aniso; const ic = add(new THREE.Mesh(rr(.125, .125, .029), new THREE.MeshStandardMaterial({ map: it, emissiveMap: it, emissive: "#fff", emissiveIntensity: .35, roughness: .8, transparent: true })), 0, .128, -.06, g);
  const sw = add(new THREE.Group(), 0, CH / 2 - .004, .012, g), t = canvas(1240, 560, (c, w, h) => { c.fillStyle = "#f7ecd6"; c.fillRect(0, 0, w, h); c.fillStyle = "#1c1a18"; c.fillRect(0, 0, w, 74); c.fillRect(0, h - 74, w, 74); c.fillStyle = "#f2b632"; for (const Y of [0, h - 74]) for (let k = -1; k < 18; k++) { c.beginPath(); c.moveTo(k * 74, Y + 74); c.lineTo(k * 74 + 37, Y + 74); c.lineTo(k * 74 + 74, Y); c.lineTo(k * 74 + 37, Y); c.fill(); } c.textAlign = "center"; c.fillStyle = "#211a14"; c.font = F(124, 600); c.fillText("Under construction", w / 2, 252); c.fillStyle = "#6b4a22"; c.font = F(72); c.fillText(`${a.name} is still being built`, w / 2, 380); });
  add(box(.43, .2, .014, M.walnut), 0, -.262, 0, sw); add(new THREE.Mesh(new THREE.PlaneGeometry(.41, .185), paper(t)), 0, -.262, .0076, sw); for (const s of [-1, 1]) { const r = add(mesh(new THREE.CylinderGeometry(.0022, .0022, .165, 8), M.brass), s * .17, -.082, 0, sw); add(mesh(new THREE.SphereGeometry(.007, 12, 10), M.brass), s * .17, -.166, .004, sw); }
  const pt = canvas(560, 72, (c, w, h) => { c.fillStyle = "#d8ab63"; c.fillRect(0, 0, w, h); c.fillStyle = "#2a1a0a"; c.textAlign = "center"; c.font = F(52, 600); c.fillText(a.name, w / 2, 54); }); add(mesh(new THREE.PlaneGeometry(.21, .027), new THREE.MeshStandardMaterial({ map: pt, metalness: .5, roughness: .4, emissive: "#fff", emissiveMap: pt, emissiveIntensity: .12 })), 0, -CH / 2 - T / 2, .0015, g);
  cells.push({ a, d: DETAILS[a.id], g, ic: null, sign: sw, swing: 0, phones: [], open: 0, x, y });
  clickable(add(new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })), 0, 0, .03, g), `${a.name}: under construction`, `wip/${a.id}`).userData.cell = i;
}
const icons = await Promise.all(APPS.map(a => img(`../assets/${a.id}.png`)));
APPS.forEach((a, i) => {
  const d = DETAILS[a.id], [x, y] = cellPos(i), g = add(new THREE.Group(), x, y, CF, cab); const col = css(a.c), soft = col.clone().lerp(new THREE.Color("#8a6a4c"), .35);
  const wm = new THREE.MeshStandardMaterial({ color: soft, roughness: .9, normalMap: M.wall.normalMap, emissive: soft, emissiveMap: gradient, emissiveIntensity: isOpen(a) ? .75 : .22 });
  const bk = add(mesh(new THREE.PlaneGeometry(CW, CH), wm), 0, 0, -CD + .012, g); for (const s of [-1, 1]) { const p = add(mesh(new THREE.PlaneGeometry(CD, CH), wm), s * (CW / 2 - .001), 0, -CD / 2, g); p.rotation.y = -s * Math.PI / 2; }
  add(box(CW, .006, CD - .01, M.walnut), 0, -CH / 2 + .003, -CD / 2, g); add(box(CW - .06, .006, .012, M.glow), 0, CH / 2 - .004, -.035, g);
  if (!isOpen(a)) { building(a, i, g, col, x, y); return; }
  // text board
  const t = canvas(1160, 1305, (c, w, h) => {
    c.fillStyle = "#fbf6ec"; c.fillRect(0, 0, w, h); c.fillStyle = a.c; c.fillRect(0, h - 14, w, 14); c.fillStyle = a.c; c.font = F(46, 600); c.fillText(a.status, 345, 112);
    c.fillStyle = "#211a14"; c.font = F(a.name.length > 11 ? 104 : 122, 600); c.fillText(a.name, 341, 232); c.font = F(62, 600); let yy = wrap(c, d.tag, 70, 400, w - 140, 74); c.font = F(48); c.fillStyle = "#3a2f26"; yy = wrap(c, d.intro, 70, yy + 14, w - 140, 64, Math.floor((h - 130 - yy) / 64)); c.fillStyle = "#5d5043"; c.font = F(42); c.fillText("iOS · " + a.foot, 74, h - 62); });
  const bd = add(mesh(new THREE.BoxGeometry(.32, .36, .01), [M.trim, M.trim, M.trim, M.trim, paper(t, .32), M.trim]), -.172, -.024, -.14, g); bd.rotation.y = .16;
  // app icon: large in the cabinet, tucks into the board when you step inside
  const it = new THREE.CanvasTexture(icons[i]); it.colorSpace = THREE.SRGBColorSpace; it.anisotropy = aniso;
  const ic = new THREE.Group(), b = mesh(new THREE.ExtrudeGeometry(rr(1, 1, .23).parameters.shapes, { depth: .16, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, curveSegments: 10 }), new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(.45), roughness: .35, metalness: .2 })); ic.add(b); add(new THREE.Mesh(rr(1, 1, .23), new THREE.MeshStandardMaterial({ map: it, emissiveMap: it, emissive: "#fff", emissiveIntensity: .5, roughness: .8, envMapIntensity: .3, transparent: true })), 0, 0, .178, ic); g.add(ic);
  // phones
  const phones = [], fold = a.id === "foldterminal", stand = (p, k, h) => { p.userData.h = h; phones.push(p); clickable(p, `Pick up this phone: ${a.name}`, `app/${a.id}/${k}`); };
  const slabAt = (px, pz, ry, k) => { const ph = .269, p = add(new THREE.Group(), px, -CH / 2 + ph / 2 + .009, pz, g); p.rotation.set(-.05, ry, 0);
    const bodyM = mesh(new THREE.ExtrudeGeometry(rr(.127, ph - .002, .02).parameters.shapes, { depth: .008, bevelEnabled: true, bevelSize: .001, bevelThickness: .001, bevelSegments: 2, curveSegments: 10 }), M.black); bodyM.position.z = -.0045; p.add(bodyM);
    const sc = add(new THREE.Mesh(rr(.12, ph - .009, .017), new THREE.MeshBasicMaterial({ toneMapped: false })), 0, 0, .0058, p); add(new THREE.Mesh(rr(.034, .0098, .0048), M.black), 0, ph / 2 - .0145, .0062, p); p.userData.sc = sc; p.userData.shot = d.shots[k - 1]; stand(p, k, ph); };
  if (!fold) [[.06, -.3, .1], [.178, -.2, 0], [.285, -.1, -.14]].forEach(([px, pz, ry], k) => slabAt(px, pz, ry, k + 1));
  else { // the Duo stands here as itself: folded shut, and half-folded as a laptop
    const Dz = .1646, one = (deg, px, pz, ry, lift, k) => { const o = duo(), p = add(new THREE.Group(), px, -CH / 2 + .006 + lift, pz, g), rl = new THREE.Group(), pt = new THREE.Group(); p.rotation.y = ry; p.add(rl); rl.add(pt); pt.add(o.group); o.group.scale.setScalar(Dz); o.setFold(deg); const [t, z] = duoPose(deg, 0); pt.rotation.x = t; rl.rotation.z = z; stand(p, k, deg ? .16 : .194); return o; };
    const shut = one(0, .065, -.3, .12, .097, 6), lap = one(108, .165, -.13, -.1, .0, 1); slabAt(.29, -.29, -.12, 3); shut.setCover(coverScreen(), .9);
    jobs.push(TL.loadAsync("../assets/screens/foldterminal-01-laptop.jpg").then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; lap.setInner(t, .95); }));
    lap.group.updateWorldMatrix(true, true); const bx = new THREE.Box3().setFromObject(lap.group), fl = g.localToWorld(V(0, -CH / 2 + .0065, 0)).y; phones[1].position.y += (fl - bx.min.y) / K; }
  cells.push({ a, d, g, ic, phones, open: 0, x, y });
  // brass name plate on the shelf edge
  const pt = canvas(560, 72, (c, w, h) => { c.fillStyle = "#d8ab63"; c.fillRect(0, 0, w, h); c.fillStyle = "#2a1a0a"; c.textAlign = "center"; c.font = F(52, 600); c.fillText(a.name, w / 2, 54); });
  add(mesh(new THREE.PlaneGeometry(.21, .027), new THREE.MeshStandardMaterial({ map: pt, metalness: .5, roughness: .4, emissive: "#fff", emissiveMap: pt, emissiveIntensity: .12 })), 0, -CH / 2 - T / 2, .0015, g);
  clickable(add(new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })), 0, 0, 0, g), `Step into ${a.name}`, `app/${a.id}`).userData.cell = i;
});
// Screens on the standing phones, and the list each app shows once a phone is picked up
const first = Promise.all(cells.flatMap(c => c.phones.filter(p => p.userData.sc).map(p => TL.loadAsync(`../assets/screens/${p.userData.shot}-s.jpg`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; const m = p.userData.sc.material; m.map = t; m.needsUpdate = true; }))));
const FINISH = { panchang: "Cosmic Orange", fastring: "Deep Blue", worth: "Silver", gymloop: "Cosmic Orange", lagna: "Dark Cherry", staffbook: "Silver", foldterminal: "Deep Blue" }, DUO = new Set(["foldterminal-01-laptop", "foldterminal-02-ask", "foldterminal-05-scrollpad"]);
const stages = c => c.stages ??= [...c.d.shots.map((shot, i) => ({ shot, cap: i ? c.d.caps[i - 1] : c.d.tag, device: DUO.has(shot) ? "duo" : "slab", fold: 105 })), ...(c.a.id === "foldterminal" ? [{ shot: "foldterminal-01-laptop", cap: "Folded: your servers, quick connect and pinned actions on the cover screen.", device: "duo", fold: 0 }, { shot: "foldterminal-01-laptop", cap: "Fully open: the terminal fills the whole display.", device: "duo", fold: 180 }] : [])].map(s => ({ ...s, app: c.a.name, store: c.d.store, finish: FINISH[c.a.id] }));

// ---------- Books ----------
function books(n, x, y, z, ry, p = scene) { const g = add(new THREE.Group(), x, y, z, p); g.rotation.y = ry; let X = 0; const C = ["#7a2f1d", "#c98a3b", "#2f4a43", "#e8dcc4", "#27364d", "#9c5a2c", "#4d5b3c"];
  for (let i = 0; i < n; i++) { const w = .018 + Math.random() * .022, h = .17 + Math.random() * .07, d = .13 + Math.random() * .03, m = new THREE.MeshStandardMaterial({ color: C[(i * 3 + n) % 7], roughness: .75 }), b = add(mesh(new RoundedBoxGeometry(w, h, d, 2, .004), m), X + w / 2, h / 2, 0, g); for (const q of [.3, .36, -.34]) add(mesh(new THREE.BoxGeometry(w * .82, .003, .001), M.brass), 0, h * q, d / 2 + .0004, b); X += w + .001; } return g; }

const things = Promise.all([
  model("wooden_table_02", 0, 0, 0, 1.05, 0, desk), model("desk_lamp_arm_01", .44, .92, -.12, .72, -1.9, desk), model("potted_plant_04", -.48, .84, -.1, .75, 0, desk), model("standing_picture_frame_01", .38, .84, .14, .7, -1.95, desk),
  model("mid_century_lounge_chair", ...on(92, 2.75).toArray(), .92, -92 * RAD - .25, room),
  model("mantel_clock_01", .69, CB + cabH + .085, CF - .22, 1, -.12, cab), model("Camera_01", .06, CB + cabH + .035, CF - .2, 1.1, .5, cab), model("ceramic_vase_01", -.89, CB + cabH + .035, CF - .26, .75, 0, cab), model("brass_vase_03", -.67, CB + cabH + .035, CF - .2, 1.1, 0, cab),
  model("potted_plant_01", ...on(118, 3.35).toArray(), 1.1, .6, room), model("potted_plant_02", ...on(29, 3.55, .1).toArray(), .7, 0, room), model("brass_candleholders", ...on(-27, 3.8, 5).toArray(), .001, 0, room),
  model("classic_laptop", -.1, .84, .02, .82, .1, desk).then(o => {
    const t = canvas(1600, 1200, (c, w, h) => { c.fillStyle = "#12110f"; c.fillRect(0, 0, w, h); c.font = "600 74px Geist"; c.fillStyle = "#f6ead8"; c.fillText("Systems that scale,", 90, 150); c.fillStyle = "#f0a254"; c.fillText("AI that ships.", 90, 236); c.fillStyle = "#e4d8c6"; c.font = F(47); let y = wrap(c, LEDE, 90, 340, w - 180, 66); y = wrap(c, "I’ve spent 14 years owning systems from whiteboard to production scale. My current focus is AI infrastructure: prompt caching, vector search optimization, guardrails, and taming non-deterministic model outputs. On the side, I design and ship iOS apps end-to-end.", 90, y + 34, w - 180, 66); c.font = "42px ui-monospace, Menlo, monospace"; c.fillStyle = "#7fd6a4"; c.fillText("$ deploy ai-orchestration   ✓ guardrails online", 90, Math.min(h - 60, y + 56)); });
    o.traverse(q => { if (q.isMesh && q.material.name === "classic_laptop_screen") {
      // remap the screen mesh's UVs from its own extents so our page fills it
      const g = q.geometry, p = g.attributes.position; g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3()); let best = null;
      q.userData.size = s.toArray(); const v = s.y > s.z ? "y" : "z"; const uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = (p.getX(i) - b.min.x) / s.x; uv[2 * i + 1] = (p["get" + v.toUpperCase()](i) - b.min[v]) / s[v]; if (v === "z") uv[2 * i + 1] = 1 - uv[2 * i + 1]; }
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); q.material = new THREE.MeshBasicMaterial({ map: t }); window.__screen = q;
    } }); clickable(o, "About me", "about");
  })
]);
books(9, -.57, CB + cabH + .035, CF - .22, 0, cab); books(6, .36, CB + cabH + .035, CF - .24, 0, cab);
// lush edges of the room
for (const [d, r, n, e, s] of [[-34, 4.05, "pachira_aquatica_01", /_a$/, 1.05], [-68, 4.05, "pachira_aquatica_01", /_c$/, 1.2], [-112, 4, "pachira_aquatica_01", /_d$/, 1.25], [31, 4.2, "pachira_aquatica_01", /_d$/, .9], [70, 4.05, "pachira_aquatica_01", /_a$/, 1.3], [104, 4, "pachira_aquatica_01", /_c$/, 1.3], [-46, 3.95, "fern_02", /_b$/, 1.6], [-90, 3.95, "anthurium_botany_01", /_b$/, 1.7], [-56, 4, "calathea_orbifolia_01", /_a$/, 1.8], [-100, 4, "calathea_orbifolia_01", /_c$/, 1.8], [84, 3.95, "fern_02", /_c$/, 1.6], [62, 4, "calathea_orbifolia_01", /_b$/, 1.6], [112, 3.8, "anthurium_botany_01", /_c$/, 1.6], [-128, 3.7, "fern_02", /_b$/, 1.5], [128, 3.6, "calathea_orbifolia_01", /_a$/, 1.7]]) { const q = on(d, r); const tall = n[0] === "p"; if (tall) { add(mesh(new THREE.CylinderGeometry(.2, .15, .34, 28), new THREE.MeshStandardMaterial({ color: "#a65a38", roughness: .85 })), q.x, .17, q.z, room); } jobs.push(plant(n, e, q.x, tall ? .33 : 0, q.z, s, rnd() * 6, room)); }
for (const [d, r, h] of [[-20, 3.3, .42], [-17, 3.05, .28], [21, 3.35, .44], [-133, 3.2, .5], [-138, 2.95, .32], [134, 3.1, .5], [139, 2.85, .3], [66, 3.0, .36], [115, 2.5, .3]]) { const q = on(d, r); lantern(q.x, q.z, h, .1); }

// ---------- Instanced lanterns, bulbs, vines ----------
const inst = (g, m, list, set, shadow) => { const o = new THREE.InstancedMesh(g, m, list.length), M4 = new THREE.Matrix4(); list.forEach((l, i) => o.setMatrixAt(i, set(l, M4))); o.castShadow = !!shadow; o.receiveShadow = !!shadow; o.frustumCulled = false; scene.add(o); return o; };
{ const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z), fr = [B(.46, .05, .46, 0, .025, 0), B(.44, .03, .44, 0, .7, 0)]; for (const x of [-1, 1]) for (const z of [-1, 1]) fr.push(B(.03, .66, .03, x * .195, .37, z * .195));
  fr.push(new THREE.ConeGeometry(.33, .17, 4).rotateY(Math.PI / 4).toNonIndexed().translate(0, .8, 0), new THREE.CylinderGeometry(.05, .05, .06, 12).toNonIndexed().translate(0, .9, 0), new THREE.TorusGeometry(.07, .011, 6, 20).toNonIndexed().translate(0, .98, 0));
  const put = ([x, y, z, h], m) => m.compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.sin(x * 9 + z * 5) * .5), V(h, h, h));
  inst(mergeGeometries(fr), new THREE.MeshStandardMaterial({ color: "#58544f", metalness: .8, roughness: .38 }), lamps, put, true); inst(new THREE.BoxGeometry(.38, .64, .38).translate(0, .37, 0), new THREE.MeshStandardMaterial({ color: "#ffb765", emissive: "#ff8a30", emissiveIntensity: .28, transparent: true, opacity: .2, roughness: .1, depthWrite: false }), lamps, put);
  inst(new THREE.CylinderGeometry(.085, .085, .3, 18).translate(0, .2, 0), wax, lamps, put); inst(new THREE.SphereGeometry(.028, 10, 10).scale(1, 2, 1).translate(0, .4, 0), flame, lamps, put);
  const pool = canvas(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, "rgba(255,150,60,.62)"); g.addColorStop(.35, "rgba(255,130,45,.24)"); g.addColorStop(1, "rgba(255,120,40,0)"); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  const po = inst(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2).translate(0, .03, 0), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), lamps.filter(l => l[1] < .5), put); po.renderOrder = 2;
  inst(new THREE.SphereGeometry(.05, 16, 14).scale(1, 1.2, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffc36b").multiplyScalar(2.6) }), bulbs, ([x, y, z, s], m) => m.makeScale(s, s, s).setPosition(x, y, z)); inst(new THREE.CylinderGeometry(.022, .026, .06, 12).translate(0, .075, 0), M.brass, bulbs, ([x, y, z, s], m) => m.makeScale(s, s, s).setPosition(x, y, z)); }
{ // climbing vines on the posts and along the eaves
  const L = [], fl = [], leaf = new THREE.BufferGeometry(); leaf.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, .032, .045, .008, 0, .1, 0, 0, 0, 0, 0, .1, 0, -.032, .045, .008], 3)); leaf.computeVertexNormals();
  const vine = (f, n, s = .1) => { for (let i = 0; i < n; i++) { const p = f(i / n); p.x += (rnd() - .5) * s * 2; p.y += (rnd() - .5) * s; p.z += (rnd() - .5) * s * 2; (rnd() < .035 ? fl : L).push(p); } };
  for (let k = 0; k < 8; k++) { const a = on(45 * k - 22.5, R8 - .14); if (k !== 0 || 1) vine(t => a.clone().setY(.4 + t * 2.6), 150, .11); if (k !== 4) { const b = on(45 * k + 22.5, R8 - .16); vine(t => a.clone().lerp(b, t).setY(RE - .12 - Math.sin(t * Math.PI) * .22 - rnd() * .2), 170, .09); } }
  for (const s of [-1, 1]) { vine(t => V(s * (HW - .1), HE - .1 - rnd() * .3, A0 - t * (A0 - A1)), 720, .08); for (let i = 0; i <= 6; i++) vine(t => V(s * (HW - .1), .4 + t * 2, A0 - (A0 - A1) * i / 6), 70, .09); vine(t => V(s * (2.2 + Math.sin(t * 9) * .03), t * 2.7, GZ + .3 - Math.max(0, Math.sin(t * 7)) * .3), 200, .05); vine(t => V(s * (1.04 + t * .1), 2.3 - t * .2 + Math.sin(t * 20) * .1, A0 + .06), 60, .12); vine(t => V(s * (2.2 + t * 4.6), .88 - rnd() * .35, GZ + .22), 420, .1); }
  const put = k => (p, m) => m.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 2.4 - 1.2, rnd() * 6.3, rnd() * 2.4 + 1.2)), V(1, 1, 1).multiplyScalar(k * (.7 + rnd() * .7)));
  const o = inst(leaf, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7 }), L, put(1)), c = new THREE.Color(); L.forEach((_, i) => o.setColorAt(i, c.setHSL(.24 + rnd() * .09, .42, .16 + rnd() * .16)));
  const f = inst(new THREE.IcosahedronGeometry(.017, 1), new THREE.MeshStandardMaterial({ roughness: .8 }), fl, put(1)); fl.forEach((_, i) => f.setColorAt(i, c.set(["#e0356b", "#f2784b", "#f6a5b8", "#d3203f"][i % 4]))); }
const ironMesh = mesh(mergeGeometries(ironG), M.iron); scene.add(ironMesh);
const glass = new THREE.Mesh(mergeGeometries(glassG), new THREE.MeshStandardMaterial({ color: "#ffd9ae", transparent: true, opacity: .07, roughness: .06, metalness: .1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1 })); scene.add(glass);

// ---------- Light: cool dusk outside, warm bulbs and candles inside ----------
scene.add(new THREE.HemisphereLight("#b9b4dc", "#59613f", .75)); const dusk = new THREE.DirectionalLight("#ffb3a0", .55); dusk.position.set(-9, 9, 14); dusk.target.position.set(0, 0, -10); scene.add(dusk, dusk.target);
const P = (c, i, d, x, y, z) => add(new THREE.PointLight(c, i, d, 2), x, y, z);
const chand = P("#ffc27c", 22, 13, 0, 2.62, ZC); chand.castShadow = true; chand.shadow.mapSize.set(1024, 1024); chand.shadow.bias = -.002; chand.shadow.normalBias = .03; chand.shadow.radius = 6; chand.shadow.camera.near = .3;
P("#ffd0a0", 3.2, 7, 0, 2.3, ZC - 2); P("#ffb569", 5, 6, -2.9, 1.5, ZC + .6); P("#ffbf7c", 3.5, 6, 2.6, 1.7, ZC + .2);
const gateL = [P("#ffc488", 9, 7, -1.1, 2.6, .5), P("#ffc488", 9, 7, 1.1, 2.6, .5)]; P("#ffae5e", 9, 7, 0, 1.6, -4.4);
const cellL = P("#ffe2b8", 0, 1.4, 0, 0, 0), hallL = [0, 1, 2].map(() => P("#ffc588", 0, 6, 0, 2.5, 0));

// ---------- The window: where you are, and the off-axis view through it ----------
const rig = { p: V(0, 1.75, 0), yaw: 0, h: 3.7 }, E = { x: 0, y: 0, z: 1, tx: 0, ty: 0, tz: 1 };  // z: eye distance, 1 = normal
let aspect = 1, range = 1, clear = 0, moved = false, opened = 0;
const pose = (p, yaw, h, w) => ({ p, yaw, h, w }), zone = r => /^(gate|hello|contact)/.test(r) ? 0 : /^career/.test(r) ? 1 : 2, aboutP = pose(V(0, 1, ZC), 0, .6, .7);
const inCab = (x, y, z) => cab.localToWorld(V(x, y, z)), inDesk = (x, y, z) => desk.localToWorld(V(x, y, z));
function poseOf(r) {
  const [a, b, c] = r.split("/");
  if (a === "hello" || a === "contact") return pose(V((a === "hello" ? -1 : 1) * 1.84, 1.6, GZ + .32), 0, .84, .8);
  if (a === "career") { const i = Math.max(0, Math.min(ROLES.length - 1, (+b || 1) - 1)), y = facing(i), s = 1; return pose(roleAt(i).add(V(Math.cos(y) * .3 * s + Math.sin(y) * .2, .1, -Math.sin(y) * .3 * s + Math.cos(y) * .2)), y, 1.34, 1.9); }
  if (a === "room") return pose(V(0, 1.62, ZC + 1.15), 0, 3.05, 4.4);
  if (a === "apps") return pose(inCab(0, CB + cabH / 2 - .1, CF + .06), 0, 1.98 * K, (cabW + .3) * K);
  if (a === "app") { const q = cells.find(k => k.a.id === b); return pose(inCab(q.x, q.y, CF + .004), 0, (CH + .03) * K, (CW + .02) * K); }
  if (a === "stack") return pose(inDesk(0, 1.64, -.5), desk.rotation.y, 1.02, 1.5);
  if (a === "about") return aboutP;
  return pose(V(0, 1.78, 0), 0, 3.75, 5.4);
}
let route = "gate", fly = null; const heightFor = q => Math.max(q.h, q.w / aspect);
function travel(to) {
  const za = zone(route), zb = zone(to), b = poseOf(to), pts = [{ p: rig.p.clone(), yaw: rig.yaw, h: rig.h }]; route = to;
  const way = [[V(0, 1.6, A0 + 1.2), 0], [V(0, 1.55, A1 + .6), 0]].map(([p]) => ({ p, yaw: 0, h: 1.9 })); if (za < zb) pts.push(...way.slice(za, zb)); if (za > zb) pts.push(...way.slice(zb, za).reverse());
  if (za === 1 && zb === 1 && Math.abs(rig.p.z - b.p.z) > 2 * STEP) pts.push({ p: V(0, 1.5, (rig.p.z + b.p.z) / 2), yaw: 0, h: 1.6 });
  pts.push({ p: b.p, yaw: b.yaw, h: heightFor(b) }); let d = 0; for (let i = 1; i < pts.length; i++) d += pts[i].p.distanceTo(pts[i - 1].p) + Math.abs(Math.log(pts[i].h / pts[i - 1].h)) * .8;
  fly = { pts, t: 0, T: calm ? .001 : Math.min(5.4, .9 + d * .32), wait: calm || za || !zb ? 0 : 1.25 }; hud();
  if (!za && zb) { sound.play("latch", { gain: .7 }); sound.play("creak", { gain: 2.6, delay: .28 }); sound.play("clank", { gain: .3, delay: 2.7, rate: .8 }); } else if (za && !zb) { sound.play("creak", { gain: 1.8, rate: 1.12, delay: 1.2 }); sound.play("clank", { gain: .55, delay: 3.3 }); } else if (/^app\/\w+$/.test(to)) sound.play("tap", { gain: .3, rate: .7 });
  sound.ambience(zb === 0 ? 1.2 : zb === 1 ? .75 : .45);
}
const lerp = (a, b, t) => a + (b - a) * t, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function stepRig(dt) {
  if (!fly) return; if (fly.wait > 0) { fly.wait -= dt; return; } fly.t = Math.min(1, fly.t + dt / fly.T); const e = fly.t < .5 ? 2 * fly.t ** 2 : 1 - (-2 * fly.t + 2) ** 2 / 2, P = fly.pts, n = P.length - 1;
  fly.len ??= P.slice(1).map((q, i) => q.p.distanceTo(P[i].p) + .3); const tot = fly.len.reduce((a, b) => a + b), at = e * tot; let i = 0, acc = 0; while (i < n - 1 && acc + fly.len[i] < at) acc += fly.len[i++]; const f = Math.min(1, (at - acc) / fly.len[i]);
  const B = P[i], C = P[i + 1]; if (n === 1) { rig.p.lerpVectors(B.p, C.p, f); rig.yaw = lerp(B.yaw, C.yaw, f); } else { const A = P[Math.max(0, i - 1)], D = P[Math.min(n, i + 2)]; for (const k of "xyz") rig.p[k] = cr(A.p[k], B.p[k], C.p[k], D.p[k], f); rig.yaw = lerp(B.yaw, C.yaw, f * f * (3 - 2 * f)); }
  rig.h = Math.exp(lerp(Math.log(B.h), Math.log(C.h), f)); if (fly.t === 1) fly = null;
}
function view() {
  const h = rig.h, w = h * aspect, d = EYE * h * E.z, ex = E.x * .7 * range * w / 2, ey = -E.y * .42 * range * h / 2, n = lerp(d * .12, d - .5 * EYE * h, clear), f = 160, k = n / d;
  camera.near = n; camera.far = f; camera.rotation.set(0, rig.yaw, 0); camera.position.set(ex, ey, d).applyEuler(camera.rotation).add(rig.p); camera.updateMatrixWorld();
  camera.projectionMatrix.makePerspective((-w / 2 - ex) * k, (w / 2 - ex) * k, (h / 2 - ey) * k, (-h / 2 - ey) * k, n, f); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
// Only things in the part of the house you are in can be clicked
const reach = o => { const g = o.userData.go, z = zone(route); return z === 0 ? /^(career\/1|hello|contact)$/.test(g) && (g !== "career/1" || o.geometry) : z === 1 ? /^career|^room$/.test(g) && !(g === "career/1" && o.geometry) : /^(app|wip|stack|about)/.test(g); };

// ---------- Interface ----------
let chosen = false; const head = createHead({ onState(s) {
  const b = $("cam"); b.textContent = { off: "Use my webcam", asking: "Waiting for permission…", loading: "Starting…", on: "Head tracking on", lost: "Can’t see you" }[s]; b.setAttribute("aria-pressed", String(s !== "off")); $("mid").hidden = s !== "on" && s !== "lost";
  if (s === "on" && !told) { told = true; toast("Move your head to look around. Scroll or click to walk."); } if (s !== "on") viewer.look(null); if (s === "off") { E.tx = E.ty = 0; } } });
let told = false; const camera_ = async () => { if (head.state !== "off") { head.stop(); return; } const why = await head.start(); if (why) toast(why, 7000); };
const choose = () => { chosen = true; $("start").hidden = true; };
const nav = (r, swap) => { if (location.hash === "#" + r) return; if (swap) { history.replaceState(null, "", "#" + r); go(r); } else location.hash = r; };
let say = 0; function toast(t, ms = 3600) { $("toast").textContent = t; $("toast").classList.add("on"); clearTimeout(say); say = setTimeout(() => $("toast").classList.remove("on"), ms); }
function hud() {
  const [a, b, c] = route.split("/"), q = cells.find(k => k.a.id === b), tab = { gate: "#gate", hello: "#gate", contact: "#gate", room: "#room", apps: "#apps", app: "#apps", career: "#career/1", about: "#about", stack: "#about" }[a];
  document.querySelectorAll(".tabs a").forEach(t => t.getAttribute("href") === tab ? t.setAttribute("aria-current", "page") : t.removeAttribute("aria-current"));
  $("start").hidden = a !== "gate" || chosen; $("bar").hidden = a === "gate" || a === "room" || !!c; $("link").hidden = true; const list = a === "career" || a === "app"; $("prev").hidden = $("next").hidden = !list;
  if (a === "apps") $("cap").textContent = "Pick an app to step inside";
  if (a === "stack") $("cap").textContent = "How the systems fit together";
  if (a === "about") $("cap").textContent = "About me";
  if (a === "career") { const o = ROLES[b - 1]; $("cap").textContent = `${o.co}, ${o.when}`; $("link").hidden = false; $("link").textContent = "Résumé (PDF)"; $("link").href = "../assets/resume.pdf"; }
  if (a === "hello") $("cap").textContent = "Hemant Kumar Kaushik";
  if (a === "contact") { $("cap").textContent = "Let’s build something."; $("link").hidden = false; $("link").textContent = "Email me"; $("link").href = "mailto:" + EMAIL; }
  if (a === "app") {
    $("cap").textContent = `${q.a.name}: ${q.a.status.toLowerCase().replace("app store", "App Store")}`;
    if (q.d.store) { $("link").hidden = false; $("link").textContent = "Get it on the App Store"; $("link").href = q.d.store; }
  }
}
function step(s) {
  const [a, b, c] = route.split("/");
  if (a === "career") { const j = +b + s; nav(j < 1 ? "gate" : j > ROLES.length ? "room" : "career/" + j); }
  else if (a === "app" && c) { const n = stages(cells.find(k => k.a.id === b)).length; nav(`app/${b}/${(+c - 1 + s + n) % n + 1}`, true); }
  else if (a === "app") { const o = APPS.filter(isOpen); nav("app/" + o[(o.findIndex(k => k.id === b) + s + o.length) % o.length].id); }
}
function back() { const [a, b, c] = route.split("/"); nav(a === "app" ? c ? "app/" + b : "apps" : zone(route) === 2 ? "room" : "gate"); }
$("prev").onclick = () => step(-1); $("next").onclick = () => step(1); $("back").onclick = back; $("range").oninput = e => range = +e.target.value;
addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("sounds").hidden) { menu(false); $("snd").focus(); return; } back(); return; } if (e.target.type === "range") return; if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); });
const valid = r => { const [a, b, c] = r.split("/"); return a === "app" ? cells.some(k => k.a.id === b && isOpen(k.a) && (!c || +c >= 1 && +c <= stages(k).length)) : a === "career" ? +b >= 1 && +b <= ROLES.length : ["gate", "hello", "room", "apps", "stack", "about", "contact"].includes(a); };
const settleRoute = r => valid(r) ? r : /^app\//.test(r) ? "apps" : "gate";
// Where a standing phone is on screen, so it can lift off from there
function spot(c, n) { const p = c.phones.find(q => q.userData.go === `app/${c.a.id}/${n}`) || c.phones[1], v = p.getWorldPosition(V(0, 0, 0)), px = q => { q.project(camera); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; }, h = p.userData.h * K / 2, a = px(v.clone().add(V(0, h, 0))), b = px(v.clone().add(V(0, -h, 0))); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, h: Math.abs(a[1] - b[1]) }; }
function go(r) {
  r = settleRoute(r); const [a, b, n] = r.split("/"), was = route.split("/"), c = a === "app" && cells.find(k => k.a.id === b);
  if (n && viewer.open && was[1] === b) { route = r; hud(); viewer.show(stages(c)[n - 1]); return; }
  if (viewer.open) { const o = cells.find(k => k.a.id === was[1]); viewer.stop(o && !n && was[1] === b ? spot(o, was[2]) : null); if (a === "app" && !n && was[1] === b) { route = r; hud(); return; } }
  if (n) { const near = route === `app/${b}` && !fly; if (near) { route = r; hud(); } else travel(r); viewer.start(stages(c)[n - 1], near ? spot(c, n) : null); return; }
  travel(r); if (c) stages(c).slice(0, 3).forEach(q => viewer.preload(q.shot));
}
const viewer = createViewer({ onClose: back, onStep: s => step(s) });
addEventListener("hashchange", () => go(location.hash.slice(1) || "gate"));
let wheel = 0, quiet = 0;                               // scroll walks forward and back through the hallway
addEventListener("wheel", e => { const t = performance.now(); if (t - quiet > 250) wheel = 0; quiet = t; if (fly || viewer.open) return; wheel += e.deltaY; if (Math.abs(wheel) < 60) return; const s = Math.sign(wheel); wheel = 0; if (zone(route) === 1) step(s); else if (route === "gate" && s > 0) nav("career/1"); else if (route === "room" && s < 0) nav("career/" + ROLES.length); else if (s < 0 && route !== "gate") back(); }, { passive: true });
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let hover = null, px = 0, py = 0;
function hit() {
  ray.setFromCamera(mouse, camera); const inApp = route.startsWith("app/") ? route.split("/")[1] : null;
  for (const h of ray.intersectObjects(picks, true)) { if (h.distance < camera.near) continue; let o = h.object; while (o && !o.userData.go) o = o.parent; if (!o) continue; const g = o.userData.go;
    if (g === route || !reach(o)) continue; if (inApp && g === "app/" + inApp) continue; if (!inApp && /^app\/\w+\/\d/.test(g)) continue; if (inApp && !g.startsWith("app/" + inApp)) continue; return o; } return null;
}
addEventListener("pointermove", e => { moved = true; px = e.clientX; py = e.clientY; mouse.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2); if (head.state !== "on") { E.tx = mouse.x; E.ty = -mouse.y; } });
$("c").addEventListener("click", e => { mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); const o = fly ? null : hit(); if (!o) return; const g = o.userData.go;
  if (g.startsWith("wip/")) { const c = cells.find(k => "wip/" + k.a.id === g); c.swing = 1; sound.play("thunk", { gain: .8, rate: .8 }); toast(`${c.a.name} isn’t open yet. It’s still being built.`); return; }
  if (route === "gate") choose();
  if (!/^career\/1$/.test(g) || zone(route)) sound.play("tap", { gain: .45 }); nav(g); });
for (const e of ["pointerdown", "keydown"]) addEventListener(e, sound.wake, { capture: true });
document.querySelectorAll("nav a, #bar button").forEach(b => b.addEventListener("click", () => sound.play("tap", { gain: .3, rate: 1.3 })));
$("cam").onclick = camera_; $("mid").onclick = () => { head.recentre(); toast("Centred on where you are now."); };
$("s-cam").onclick = () => { choose(); if (head.state === "off") camera_(); }; $("s-mouse").onclick = choose;
const KINDS = ["night", "steps", "clicks"], snd = () => { $("snd").textContent = sound.quiet() ? "Sound off" : "Sound"; for (const k of KINDS) $("s-" + k).checked = sound.isOn(k); $("s-all").textContent = sound.quiet() ? "Turn all on" : "Turn all off"; };
for (const k of KINDS) $("s-" + k).onchange = e => { sound.set(k, e.target.checked); snd(); if (e.target.checked && k !== "night") k === "steps" ? sound.step() : sound.play("tap", { gain: .45 }); };
$("s-all").onclick = () => { const v = sound.quiet(); KINDS.forEach(k => sound.set(k, v)); snd(); }; snd();
const menu = v => { $("sounds").hidden = !v; $("snd").setAttribute("aria-expanded", String(v)); }; $("snd").onclick = () => menu($("sounds").hidden);
addEventListener("pointerdown", e => { if (!$("mv").contains(e.target)) menu(false); });

// ---------- Draw ----------
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .26, .5, 1); composer.addPass(bloom); composer.addPass(new OutputPass());
let dpr = Math.min(devicePixelRatio, 1.75);
function size() { aspect = innerWidth / innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight); if (!fly) rig.h = heightFor(poseOf(route)); }
addEventListener("resize", size);
await Promise.all([things, first, ...jobs]); scene.updateMatrixWorld(true);
{ const q = window.__screen; if (q) { const b = q.geometry.boundingBox, c = q.localToWorld(b.getCenter(V(0, 0, 0))), s = q.getWorldScale(V(0, 0, 0)), yaw = desk.rotation.y + .1; aboutP.p.copy(c).add(V(Math.sin(yaw) * .1, 0, Math.cos(yaw) * .1)); aboutP.yaw = yaw; aboutP.h = q.userData.size[1] * s.y * 1.42; aboutP.w = q.userData.size[0] * s.x * 1.4; } }
{ const h = location.hash.slice(1); if (h) route = settleRoute(h); } size(); { const b = poseOf(route); rig.p.copy(b.p); rig.yaw = b.yaw; rig.h = heightFor(b); } hud();
renderer.shadowMap.needsUpdate = true;
let last = performance.now(), slow = 0, frames = 0, still = 0, walked = 0, stepAt = 0; const was = rig.p.clone();
if (route.split("/")[2]) { const [, b, n] = route.split("/"); viewer.start(stages(cells.find(k => k.a.id === b))[n - 1], null); }
function frame(now) {
  if (viewer.open && !fly && still > 45) { last = now; requestAnimationFrame(frame); return; } still = viewer.open && !fly ? still + 1 : 0;  // the room holds still behind the phone
  const raw = now - last, dt = Math.min(.05, raw / 1000); last = now;
  if (head.state === "on") { // your head is the eye: the same angle to the window as you have to your screen
    const c = (v, a, b) => Math.min(b, Math.max(a, v)), at = head.now(); E.tx = c(at.x * EYE * 1.35 / (.7 * aspect / 2), -1.15, 1.15); E.ty = c(-at.y * EYE * .85 / (.42 / 2), -1.15, 1.15); E.tz = c(Math.exp(head.z * .8), .68, 1.35); viewer.look(at);
  } else E.tz = 1;
  if (!moved && !calm && head.state !== "on") { E.tx = Math.sin(now / 2100) * .45; E.ty = Math.sin(now / 3100) * .2; }
  const k = calm ? 1 : 1 - Math.exp(-dt / .12), ke = head.state === "on" ? 1 - Math.exp(-dt / .022) : k; E.z += (E.tz - E.z) * k; E.x += (E.tx - E.x) * ke; E.y += (E.ty - E.y) * ke; stepRig(Math.min(.12, raw / 1000)); { const d = Math.hypot(rig.p.x - was.x, rig.p.z - was.z); was.copy(rig.p); if (fly && d < 1 && !/^apps?/.test(route)) { walked += d; if (walked > .72 && now - stepAt > 270) { walked = 0; stepAt = now; sound.step(); } } else if (!fly) walked = .4; }
  clear += ((route === "room" && !fly ? 1 : 0) - clear) * k; view();  // clear: in the room, skip the front posts right beside your eye
  opened += ((zone(route) || rig.p.z < GZ ? 1 : 0) - opened) * (calm ? 1 : 1 - Math.exp(-dt / .85)); leaves.forEach(l => l.g.rotation.y = -l.s * opened * 1.75);
  hover = moved && !fly && matchMedia("(hover:hover)").matches ? hit() : null; $("tip").hidden = !hover; $("c").style.cursor = hover ? "pointer" : ""; if (hover) { $("tip").textContent = hover.userData.label; $("tip").style.left = Math.min(px, innerWidth - 220) + "px"; $("tip").style.top = py + "px"; }
  const act = route.startsWith("app/") ? cells.findIndex(c => c.a.id === route.split("/")[1]) : -1, hv = hover?.userData.cell ?? -1;
  cells.forEach((c, i) => { if (c.sign) { c.swing *= Math.exp(-dt / .7); const q = now / 1000; c.sign.rotation.x = Math.sin(q * 8.5) * .3 * c.swing; c.sign.rotation.z = Math.sin(q * 6.1) * .06 * c.swing + (calm ? 0 : Math.sin(q * .9 + i) * .006); return; } const g = i === act ? 1 : 0; c.open += (g - c.open) * (calm ? 1 : 1 - Math.exp(-dt / .28)); const o = c.open, s = lerp(i === hv && act < 0 ? .285 : .25, .068, o); c.ic.scale.setScalar(s); c.ic.position.set(lerp(0, -.285, o), lerp(-CH / 2 + s / 2 + .012, .108, o), lerp(-.11, -.116, o)); c.ic.rotation.y = lerp(0, .16, o); });
  const li = act >= 0 ? act : hv; if (li >= 0) cellL.position.set(cells[li].x - .05, cells[li].y + .12, CF - .02); cellL.intensity += ((li >= 0 ? .16 : 0) - cellL.intensity) * k;
  cellL.position.applyMatrix4(li >= 0 ? cab.matrixWorld : new THREE.Matrix4());
  const eyeZ = rig.p.z, inH = eyeZ < A0 + 3 && eyeZ > A1 - 1, base = Math.max(1, Math.min(6, Math.round((stopZ(0) - eyeZ) / STEP))); hallL.forEach((l, i) => { const zz = inH ? stopZ(base) + (1 - i) * 2.4 : A0 - 2 - i * 4; l.position.z += (zz - l.position.z) * k; l.intensity = 3.2; });
  if (!calm) { const fk = 1 + Math.sin(now / 90) * .05 + Math.sin(now / 37) * .04; flame.color.set("#ffb347").multiplyScalar(5 * fk); wax.emissiveIntensity = .75 * fk; }
  composer.render(dt);
  if (++frames > 40 && raw < 400 && !viewer.open) { slow = slow * .95 + raw * .05; if (slow > 21 && dpr > 1 && frames > 120) { dpr = Math.max(1, dpr - .25); frames = 0; slow = 0; size(); } }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame); $("load").classList.add("done"); window.__house = { rig, get flying() { return !!fly; }, get route() { return route; }, get ms() { return slow; }, get dpr() { return dpr; }, get info() { return renderer.info.render; }, cells, camera, scene, THREE, viewer, sound, head, E, get still() { return still; } };
