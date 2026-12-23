// Two phones built to Apple's published dimensions. 1 unit = 100 mm.
// slab(): iPhone Pro Max, 78.0 x 163.4 x 8.75 mm.  duo(): iPhone Duo, 117.8 x 164.6 x 5.2 mm open, folds to any angle.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { roundedRect } from "./shapefix.js";
const mm = v => v / 100, V2 = (x, y) => new THREE.Vector2(x, y);

export const SLAB_FINISH = { "Cosmic Orange": ["#d5652a", "#c25a26"], "Deep Blue": ["#44557a", "#3b4b6c"], "Silver": ["#d9dadb", "#cfd0d1"], "Dark Cherry": ["#74303d", "#672a36"] };
export const DUO_FINISH = { "Star White": ["#c9c6bf", "#ebe8e1"], "Night Sky": ["#5b6a84", "#33435c"] };

const black = () => new THREE.MeshPhysicalMaterial({ color: "#040405", roughness: .12, clearcoat: 1, clearcoatRoughness: .04 });
const metal = c => new THREE.MeshStandardMaterial({ color: c, metalness: .92, roughness: .3 });
const satin = c => new THREE.MeshPhysicalMaterial({ color: c, metalness: .35, roughness: .42, clearcoat: .35, clearcoatRoughness: .3 });
// The lit display: the picture glows, the glass over it still catches reflections
const display = () => new THREE.MeshPhysicalMaterial({ color: "#000", emissive: "#fff", emissiveIntensity: 1, roughness: .16, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .22, toneMapped: false });
function show(m, t, k = 1) { m.emissiveMap = t; m.emissive.setScalar(t ? k : 0); m.needsUpdate = true; }

function plate(shape) {                                 // flat shape with 0..1 uvs across its own bounds
  const g = new THREE.ShapeGeometry(shape, 16); g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y)); return g;
}
// Solid with softly rounded edges, from z = -d to 0. `make(inset)` returns the outline pulled in by that much
function solid(make, d, b) { const g = new THREE.ExtrudeGeometry(make(b), { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 7, curveSegments: 16 }); g.translate(0, 0, b - d); return g; }
const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
const pill = (w, h) => roundedRect(w, h, Math.min(w, h) / 2 * .999);

const lensM = { ring: metal("#77797d"), glass: new THREE.MeshPhysicalMaterial({ color: "#07080c", roughness: .06, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.3 }), iris: new THREE.MeshPhysicalMaterial({ color: "#1b2447", roughness: .2, metalness: .6, clearcoat: 1 }), pupil: new THREE.MeshBasicMaterial({ color: "#020203" }), flash: new THREE.MeshPhysicalMaterial({ color: "#f3ead2", roughness: .35, clearcoat: 1, emissive: "#40382a" }) };
function lens(p, x, y, z, r, out = .016) {              // looks along -z
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.PI; p.add(g); const c = (a, h, m, zz) => { const o = add(g, new THREE.CylinderGeometry(a, a, h, 40), m, 0, 0, zz); o.rotation.x = Math.PI / 2; return o; };
  c(r, out, lensM.ring, out / 2); c(r * .9, .002, lensM.glass, out + .0008); add(g, new THREE.RingGeometry(r * .5, r * .56, 40), lensM.ring, 0, 0, out + .0022); add(g, new THREE.CircleGeometry(r * .42, 40), lensM.iris, 0, 0, out + .0022); add(g, new THREE.CircleGeometry(r * .2, 32), lensM.pupil, 0, 0, out + .0026);
}
const dot = (p, x, y, z, r, m) => { const o = add(p, new THREE.CircleGeometry(r, 28), m, x, y, z); o.rotation.y = Math.PI; return o; };
const back = (p, shape, m, x, y, z) => { const o = add(p, plate(shape), m, x, y, z); o.rotation.y = Math.PI; return o; };

export function slab(finish = "Deep Blue") {
  const W = .78, H = 1.634, D = .0875, R = .126, g = new THREE.Group(), frame = metal("#888"), rear = satin("#888"), glass = satin("#888"), blk = black(), scr = display(), line = new THREE.MeshStandardMaterial({ color: "#777", roughness: .6 });
  add(g, solid(i => roundedRect(W - 2 * i, H - 2 * i, R - i), D, .018), frame, 0, 0, D / 2);
  const zf = D / 2, zb = -D / 2;
  add(g, plate(roundedRect(W - .02, H - .02, R - .01)), blk, 0, 0, zf + .0012);
  add(g, plate(roundedRect(W - .05, H - .05, R - .024)), scr, 0, 0, zf + .002);
  add(g, plate(pill(.205, .06)), new THREE.MeshPhysicalMaterial({ color: "#000", roughness: .1, clearcoat: 1 }), 0, H / 2 - .083, zf + .003);
  add(g, new THREE.CircleGeometry(.014, 24), lensM.iris, .068, H / 2 - .083, zf + .0036);
  // back: full-width camera plateau, inset glass panel below it
  const py = H / 2 - .238; { const s = solid(i => roundedRect(.735 - 2 * i, .405 - 2 * i, .125 - i), .05, .016); add(g, s, rear, 0, py, zb + .026); }
  back(g, roundedRect(.7, 1.06, .1), glass, 0, -H / 2 + .575, zb - .0012);
  for (const [x, y] of [[.235, .095], [.235, -.095], [.055, 0]]) lens(g, x, py + y, zb - .023, .084);
  dot(g, -.26, py + .1, zb - .0248, .033, lensM.flash); dot(g, -.26, py + .005, zb - .0248, .008, lensM.pupil); dot(g, -.26, py - .1, zb - .0248, .03, lensM.glass);
  // side keys, antenna lines, port, speaker holes
  const key = (s, y, l) => { const b = add(g, solid(i => roundedRect(.034 - 2 * i, l - 2 * i, .016 - i), .012, .004), frame, s * (W / 2 + .004), y, 0); b.rotation.y = s * Math.PI / 2; b.position.x = s * (W / 2 + .0065); };
  key(1, .27, .2); key(1, -.24, .16); key(-1, .46, .075); key(-1, .28, .13); key(-1, .11, .13);
  for (const y of [H / 2 - .2, -H / 2 + .2]) for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(.0012, .012, D - .03), line, s * W / 2, y, 0);
  const down = (o) => { o.rotation.x = Math.PI / 2; }; down(add(g, plate(pill(.09, .03)), lensM.pupil, 0, -H / 2 - .0008, 0));
  { const h = []; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) h.push(new THREE.CircleGeometry(.0072, 14).translate(s * (.12 + i * .026), 0, 0)); down(add(g, mergeGeometries(h), lensM.pupil, 0, -H / 2 - .0008, 0)); }
  const o = { kind: "slab", group: g, H, W, setScreen: t => show(scr, t), setFinish(n) { const [a, b] = SLAB_FINISH[n]; frame.color.set(a); rear.color.set(a); glass.color.set(b); line.color.set(a).multiplyScalar(.6); o.finish = n; } }; o.setFinish(finish); return o;
}

export function duo(finish = "Star White") {
  const W = 1.178, HL = .823, D = .052, L = .034, R = .115, B = HL - L / 2, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const frame = metal("#888"), rear = satin("#888"), blk = black(), inner = display(), cover = display(), spineM = metal("#888");
  // half outline: square at the hinge (y = 0), rounded at the free edge
  const half = (w, h, r, y0 = 0) => { const p = [V2(-w / 2, y0), V2(w / 2, y0)]; for (const [cx, a0] of [[w / 2 - r, 0], [-w / 2 + r, 90]]) for (let i = 0; i <= 14; i++) { const a = (a0 + i * 90 / 14) * Math.PI / 180; p.push(V2(cx + Math.cos(a) * r, y0 + h - r + Math.sin(a) * r)); } return new THREE.Shape(p); };
  const top = new THREE.Group(), bot = new THREE.Group(); body.add(top, bot);
  for (const h of [top, bot]) add(h, solid(i => half(W - 2 * i, B - 2 * i, R - i, i), D, .011), frame);
  // top half, outside: the cover display. Its picture is upright when the hinge is on the left
  { const o = add(top, plate(half(W - .03, B - .03, R - .015, .015)), blk, 0, 0, -D - .0012); o.material = blk.clone(); o.material.side = THREE.BackSide;
    const s = plate(roundedRect(1.123, .772, .088)), p = s.attributes.position, u = s.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getY(i) / .772 + .5, p.getX(i) / 1.123 + .5); cover.side = THREE.BackSide; add(top, s, cover, 0, B / 2 + .002, -D - .002);
    dot(top, .485, B / 2 + .3, -D - .003, .021, lensM.pupil); dot(top, .485, B / 2 + .3, -D - .0034, .009, lensM.iris); }
  // bottom half, outside: glass back with the two-camera bar
  { const o = add(bot, plate(half(W - .03, B - .03, R - .015, .015)), rear, 0, 0, -D - .0012); o.material = rear; rear.side = THREE.DoubleSide;
    add(bot, solid(i => roundedRect(.225 - 2 * i, .56 - 2 * i, .11 - i), .034, .013), rear, -.42, B - .34, -D + .008);
    lens(bot, -.42, B - .17, -D - .025, .085, .014); lens(bot, -.42, B - .375, -D - .025, .085, .014); dot(bot, -.39, B - .53, -D - .0268, .022, lensM.flash); dot(bot, -.45, B - .53, -D - .0268, .007, lensM.pupil); }
  { const k = (p, x, y, l, side) => { const b = add(p, solid(i => roundedRect(.022 - 2 * i, l - 2 * i, .0105 - i), .01, .003), frame, x, y, -D / 2); if (side) { b.rotation.y = side * Math.PI / 2; b.position.x = x + side * .006; } else { b.rotation.set(-Math.PI / 2, 0, 0); } }; k(top, W / 2, B - .3, .17, 1); k(bot, W / 2, B - .32, .1, 1); k(bot, W / 2, B - .46, .1, 1); }
  // folding display: rows across the hinge, each placed on the bend
  function sheet(e, r, lift, mat) {
    const hw = W / 2 - e, hl = HL - e, S = []; for (let i = 0; i <= 14; i++) S.push(hl - r + Math.sin(i / 14 * Math.PI / 2) * r); for (let i = 0; i <= 12; i++) S.push(L / 2 * i / 12); S.push(hl * .35, hl * .65);
    const s = [...new Set(S.flatMap(v => [v, -v]).map(v => +v.toFixed(6)))].sort((a, b) => a - b), n = s.length, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), uv = new Float32Array(n * 4), ix = [];
    const x = s.map(v => { const d = Math.max(0, Math.abs(v) - (hl - r)); return hw - r + Math.sqrt(Math.max(0, r * r - d * d)); });
    for (let i = 0; i < n; i++) { uv.set([.5 - x[i] / hw / 2, (s[i] + hl) / hl / 2, .5 + x[i] / hw / 2, (s[i] + hl) / hl / 2], i * 4); if (i) { const a = 2 * i - 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.setIndex(ix); const m = add(body, geo, mat); m.frustumCulled = false;
    return at => { for (let i = 0; i < n; i++) { const [y, z, ny, nz] = at(s[i]); for (const [j, q] of [[0, -1], [1, 1]]) { pos.set([q * x[i], y + ny * lift, z + nz * lift], i * 6 + j * 3); nor.set([0, ny, nz], i * 6 + j * 3); } } geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; geo.computeBoundingSphere(); };
  }
  const bend = [sheet(.011, R - .011, .0012, blk), sheet(.034, R - .034, .0022, inner)];
  // hinge cover, rebuilt for each angle
  const SN = 14, sg = new THREE.BufferGeometry(), spine = add(body, sg, spineM); spine.frustumCulled = false;
  function hinge(phi, at) {
    const r = phi > 1e-4 ? L / 2 / phi : 1e4, py = phi > 1e-4 ? r * Math.sin(phi) : L / 2, pz = phi > 1e-4 ? r * (1 - Math.cos(phi)) : 0, d = D - .002, ay = py + Math.sin(phi) * d, az = pz - Math.cos(phi) * d, cz = az - .036 * Math.sin(phi), ring = [];
    for (let i = 0; i <= SN; i++) { const t = i / SN, u = 1 - t; ring.push([ay * (u * u - t * t), az * (u * u + t * t) + 2 * u * t * cz]); } for (let i = 0; i <= SN; i++) { const [y, z, ny, nz] = at(-L / 2 + L * i / SN); ring.push([y - ny * .003, z - nz * .003]); }
    const X = W / 2 - .006, P = [], n = ring.length; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; P.push(X, ...a, -X, ...a, -X, ...b, X, ...a, -X, ...b, X, ...b); }
    const c = [0, (az + pz) / 2]; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; P.push(X, ...c, X, ...a, X, ...b, -X, ...c, -X, ...b, -X, ...a); }
    sg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); sg.computeVertexNormals();
  }
  spineM.side = THREE.DoubleSide;
  const o = { kind: "duo", group: g, body, H: 1.646, W, fold: -1,
    setFold(deg) { if (deg === o.fold) return; o.fold = deg; const phi = (180 - deg) * Math.PI / 360, r = phi > 1e-4 ? L / 2 / phi : 0;
      const at = s => { const a = Math.min(1, Math.abs(s) / (L / 2)) * phi, q = Math.sign(s) || 1; let y, z; if (phi > 1e-4) { y = r * Math.sin(a); z = r * (1 - Math.cos(a)); } else { y = Math.min(Math.abs(s), L / 2); z = 0; } const e = Math.max(0, Math.abs(s) - L / 2); y += Math.cos(phi) * e; z += Math.sin(phi) * e; return [q * y, z, -q * Math.sin(a), Math.cos(a)]; };
      bend.forEach(f => f(at)); hinge(phi, at); const [y, z] = at(L / 2);
      top.position.set(0, y, z); top.rotation.set(phi, 0, 0); bot.position.set(0, -y, z); bot.rotation.set(0, 0, 0); bot.matrixAutoUpdate = false; const c = Math.cos(phi), n = Math.sin(phi); bot.matrix.makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -c, n), new THREE.Vector3(0, n, c)).setPosition(0, -y, z);
      body.position.set(0, 0, -(z + Math.sin(phi) * B / 2) + Math.cos(phi) * D / 2); body.updateMatrixWorld(true); },
    setInner: (t, k) => show(inner, t, k), setCover: (t, k) => show(cover, t, k),
    setFinish(n) { const [a, b] = DUO_FINISH[n]; frame.color.set(a); spineM.color.set(a).multiplyScalar(.75); rear.color.set(b); o.finish = n; } };
  o.setFinish(finish); o.setFold(180); return o;
}
// How the Duo should sit for a given fold: [tilt about x, roll about z]. Closed: a small phone with its hinge on the left. Half: a laptop. Open: a flat tablet.
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function duoPose(deg, look = 30) { const lap = 90 - deg / 2 - 90 + look, o = ss(135, 180, deg), c = 1 - ss(0, 70, deg); return [(lap * (1 - o) * (1 - c) + 90 * c) * Math.PI / 180, c * Math.PI / 2]; }

// ---------- Screens the site has no capture of, drawn after the app's own layouts ----------
const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const G = (px, w = 400) => `${w} ${px}px Geist`, MONO = px => `${px}px ui-monospace, Menlo, monospace`;
const box = (x, a, b, w, h, r, f, s) => { x.beginPath(); x.roundRect(a, b, w, h, r); if (f) { x.fillStyle = f; x.fill(); } if (s) { x.strokeStyle = s; x.lineWidth = 3; x.stroke(); } };
export const coverScreen = () => canvas(1398, 1923, (x, W, H) => { // folded: servers, quick connect, pinned actions
  x.fillStyle = "#1e1f22"; x.fillRect(0, 0, W, H); x.fillStyle = "#ececee"; x.font = G(52, 600); x.fillText("9:41", 84, 104);
  x.fillStyle = "#3fb950"; x.font = MONO(44); x.fillText("~$ fold", 70, 214); x.fillStyle = "#ececee"; x.font = G(92, 600); x.fillText("Servers", 66, 318);
  x.fillStyle = "#a3a4a9"; x.font = G(42); x.fillText("Quick connect", 70, 408); box(x, 66, 434, W - 132, 130, 32, "#26272b", "#3a3b40"); x.fillStyle = "#77787d"; x.font = MONO(46); x.fillText("user@host[:port]", 108, 516);
  [["prod-api-1", "Reachable", "38 ms", "#3fb950"], ["staging-db", "Disk 86% full", "112 ms", "#d29922"], ["build-runner", "Reachable", "54 ms", "#3fb950"], ["home-pi", "Offline since 08:40", "", "#ff7b72"]].forEach(([n, s, l, c], i) => { const y = 606 + i * 208; box(x, 66, y, W - 132, 182, 40, "#26272b"); x.fillStyle = c; x.beginPath(); x.arc(126, y + 92, 15, 0, 7); x.fill(); x.fillStyle = "#ececee"; x.font = G(56, 600); x.fillText(n, 176, y + 82); x.fillStyle = "#a3a4a9"; x.font = G(44); x.fillText(s, 176, y + 142); x.textAlign = "right"; x.font = MONO(42); x.fillText(l, W - 116, y + 108); x.textAlign = "left"; });
  ["Restart pod", "Tail logs"].forEach((t, i) => { const w = (W - 162) / 2, X = 66 + i * (w + 30); box(x, X, 1452, w, 144, 36, null, "#4a4b51"); x.fillStyle = "#ececee"; x.font = G(50); x.textAlign = "center"; x.fillText(t, X + w / 2, 1542); x.textAlign = "left"; });
  box(x, 66, 1636, W - 132, 190, 42, "#17181a"); box(x, 116, 1692, 78, 52, 8, null, "#7cc4ff"); x.fillStyle = "#7cc4ff"; x.fillRect(100, 1754, 110, 7); x.fillStyle = "#ececee"; x.font = G(50, 600); x.fillText("Half-fold for laptop mode", 250, 1722); x.fillStyle = "#a3a4a9"; x.font = G(42); x.fillText("Your session continues with a full keyboard", 250, 1782);
  box(x, W / 2 - 210, H - 40, 420, 13, 6, "#d8d8dc");
});
export const flatScreen = img => canvas(1252, 1780, (x, W, H) => {  // fully open: the terminal fills the display
  x.fillStyle = "#1e1f22"; x.fillRect(0, 0, W, H); const cut = Math.round(303.5 / 909 * 1780); x.drawImage(img, 0, 0, W, cut, 0, 0, W, cut);
  const lh = 30.2, P = "\u0001deploy@prod-api-1\u0000:\u0004~\u0000$ "; let y = cut + 23; x.font = MONO(24.7);
  const C = ["#e6e6e8", "#3fb950", "#c8453b", "#a7a52c", "#5b7fd6", "#8b8c91"], put = l => { let X = 11, c = 0, s = ""; const fl = () => { x.fillStyle = C[c]; x.fillText(s, X, y); X += x.measureText(s).width; s = ""; }; for (const ch of l) { const k = ch.charCodeAt(0); if (k < 6) { fl(); c = k; } else s += ch; } fl(); y += lh; };
  [P + "kubectl rollout restart deployment ledger-db -n payments", "deployment.apps/ledger-db restarted", P + "kubectl rollout status deployment ledger-db -n payments", "Waiting for deployment \"ledger-db\" rollout to finish: 0 of 1", "updated replicas are available...", "\u0001deployment \"ledger-db\" successfully rolled out", P + "kubectl logs ledger-sync-88b1c-4lq7d --tail=6", "2026-10-27T09:14:02Z INFO  starting ledger-sync v2.8.1", "2026-10-27T09:14:02Z INFO  connected to ledger-db:5432", "2026-10-27T09:14:03Z INFO  replaying 214 queued entries", "\u00032026-10-27T09:14:05Z WARN  2 entries already settled, skipped", "2026-10-27T09:14:06Z INFO  queue drained in 3.1s", "2026-10-27T09:14:06Z INFO  healthy", P + "kubectl get pods -n payments", "NAME                          READY   STATUS    RESTARTS   AGE", "payments-api-7d9f4c6b8-x2kqp  1/1     Running   0          3d", "payments-api-7d9f4c6b8-mm4zr  1/1     Running   0          3d", "payments-worker-5c2a1-9vtqw   1/1     Running   2          3d", "\u0001ledger-sync-88b1c-4lq7d       1/1     Running   15         43m", "redis-0                       1/1     Running   0          12d", P + "df -h /var/lib/postgresql", "Filesystem      Size  Used Avail Use% Mounted on", "/dev/nvme1n1    200G   86G  114G  43% /var/lib/postgresql", P + "uptime", " 09:15:21 up 41 days,  3:12,  1 user,  load average: 0.42, 0.51, 0.60"].forEach(put);
  put(P); x.fillStyle = "#e6e6e8"; x.fillRect(11 + x.measureText("deploy@prod-api-1:~$ ").width, y - lh - 21, 15, 27);
  const a = Math.round(366 / 909 * 1780), b = Math.round(404 / 909 * 1780); x.drawImage(img, 0, a, W, b - a, 0, H - 168, W, b - a); x.fillStyle = "#26272b"; x.fillRect(0, H - 94, W, 94); x.fillStyle = "#a3a4a9"; x.font = G(25); x.fillText("xterm-256color · 82×52 · UTF-8", 28, H - 42); x.fillStyle = "#ececee"; x.textAlign = "right"; x.fillText("half-fold for keyboard", W - 40, H - 42); x.textAlign = "left"; box(x, W / 2 - 200, H - 16, 400, 7, 3, "#77787d");
});
