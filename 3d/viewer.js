// The phone you can pick up: a second, transparent canvas over the blurred room
import * as THREE from "three";
import { slab, duo, duoPose, coverScreen, flatScreen, SLAB_FINISH, DUO_FINISH } from "./phones.js";
import * as sound from "./sound.js";
const $ = i => document.getElementById(i), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, V = (...a) => new THREE.Vector3(...a);
const ease = t => 1 - (1 - t) ** 3;
export function createViewer({ onClose, onStep, onOpen }) {
  const box = $("view"), cv = $("pc"), R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); R.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 60), pose = new THREE.Group(), tilt = new THREE.Group(), roll = new THREE.Group(), pitch = new THREE.Group(); scene.add(pose); pose.add(tilt); tilt.add(roll); roll.add(pitch);
  { // photo studio: big soft panels, seen only as reflections
    const s = new THREE.Scene(), p = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color("#4b4a4d"); p(5, 5, 0, 2, 9, "#fff", 1.1); p(3, 9, -7, 1, 3, "#fff8f0", 7); p(2, 9, 8, 0, 1, "#dfe6ff", 5); p(9, 3, 0, 8, 2, "#fff", 5); p(6, 2, 0, -7, 3, "#ffb980", 1.6); p(3, 8, 5, 1, -7, "#fff3e2", 6); p(3, 8, -6, 2, -6, "#e6ebff", 5);
    const g = new THREE.PMREMGenerator(R); scene.environment = g.fromScene(s, .02).texture; g.dispose(); }
  const key = new THREE.DirectionalLight("#fff4e4", 1.3); key.position.set(-3, 4, 6); scene.add(key);
  const TL = new THREE.TextureLoader(), T = {}, tex = n => T[n] ??= TL.loadAsync(`../assets/screens/${n}.jpg`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = R.capabilities.getMaxAnisotropy(); R.initTexture(t); return t; });
  const phones = {}, get = k => phones[k] ??= k === "duo" ? duo() : slab(); let cover, flat;
  let open = false, cur = null, st = null, fold = 180, foldTo = 180, anim = null, vel = V(0, 0, 0), drag = null, zoom = 1, zoomTo = 1, px = 0, py = 0, shotTex = null, mode = "", closing = null, token = 0, raf = 0, last = 0, tw = null; const pts = new Map(); let led = false;
  function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  // distance so the phone fills the space between the top of the screen and the controls
  function dist() { const t = Math.tan(cam.fov * Math.PI / 360), free = Math.max(.45, (innerHeight - 190) / innerHeight), k = ss(0, 70, fold), o = ss(120, 180, fold), h = cur?.kind === "duo" ? 1.2 + .24 * k + .22 * o : 1.64, w = cur?.kind === "duo" ? .86 + .4 * k : .8; return Math.max(h / (2 * t * free), w / (2 * t * cam.aspect * .8)) / zoom; }
  const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  function applyFold() {
    if (cur.kind !== "duo") { roll.rotation.z = pitch.rotation.x = 0; return; }
    cur.setFold(fold); const [a, b] = duoPose(fold); pitch.rotation.x = a; roll.rotation.z = b;
    const m = fold < 12 ? "cover" : fold > 158 ? "flat" : "half"; if (m !== mode) { mode = m; screens(); }
    $("fold").value = Math.round(fold); document.querySelectorAll("#pre button").forEach(q => q.setAttribute("aria-pressed", String({ closed: fold < 12, half: fold > 80 && fold < 130, open: fold > 168 }[q.dataset.f])));
  }
  function screens() { if (cur.kind !== "duo") return; const own = st.fold < 12 ? "cover" : st.fold > 158 ? "flat" : "half"; $("vcap").textContent = mode === own ? st.cap : { cover: "Folded: your servers, quick connect and pinned actions on the cover screen.", flat: "Fully open: the terminal fills the whole display.", half: "Half-folded: a pocket laptop, with the terminal above and a full keyboard below." }[mode]; cur.setCover(mode === "cover" ? cover : null); cur.setInner(mode === "cover" ? null : mode === "flat" && flat ? flat : shotTex); }
  async function show(s, first) {
    const id = ++token; st = s; const phone = get(s.device); $("vcap").textContent = s.cap; $("vname").textContent = s.app; const L = $("vlink"); L.hidden = !s.store; if (s.store) L.href = s.store;
    if (cur !== phone) { if (cur) cur.group.removeFromParent(); cur = phone; pitch.add(cur.group); mode = ""; $("folds").hidden = s.device !== "duo"; swatches(); }
    if (!first) { settle(new THREE.Quaternion()); sound.play("tap", { gain: .35, rate: 1.25 }); }
    if (s.device === "duo") { if (first) fold = foldTo = s.fold; else foldBy(s.fold); }
    const t = await tex(s.shot); if (id !== token) return; shotTex = t;
    if (s.device === "duo") { await document.fonts.load("20px Geist"); cover ??= coverScreen(); flat ??= flatScreen((await tex("foldterminal-01-laptop")).image); if (id !== token) return; mode = ""; applyFold(); screens(); } else { cur.setScreen(t); applyFold(); }
  }
  function swatches() { const F = cur.kind === "duo" ? DUO_FINISH : SLAB_FINISH; $("sw").replaceChildren(...Object.keys(F).map(n => { const b = document.createElement("button"); b.style.background = F[n][cur.kind === "duo" ? 1 : 0]; b.title = n; b.setAttribute("aria-label", n); b.setAttribute("aria-pressed", String(cur.finish === n)); b.onclick = () => { cur.setFinish(n); sound.play("tap", { gain: .3, rate: 1.5 }); swatches(); }; return b; })); }
  const foldBy = v => { foldTo = v; tw = calm ? null : { a: fold, b: v, t: 0, T: .35 + Math.abs(v - fold) / 200 }; if (calm) { fold = v; applyFold(); } };
  const settle = q => { vel.set(0, 0, 0); if (calm) pose.quaternion.copy(q); else anim = { a: pose.quaternion.clone(), b: q, t: 0, T: .6 }; };
  function start(s, from) {                             // from: {x, y, h} on screen, in pixels
    open = true; closing = null; box.hidden = false; requestAnimationFrame(() => box.classList.add("on")); size(); fold = foldTo = s.fold ?? 180; tw = null; zoom = zoomTo = 1; cur?.group.removeFromParent(); cur = null; show(s, true); if (s.finish && cur.kind === "slab") { cur.setFinish(s.finish); swatches(); }
    pose.quaternion.identity(); anim = null; vel.set(0, 0, 0); entry = calm ? null : { t: 0, from: from || { x: innerWidth / 2, y: innerHeight / 2, h: 120 } }; place(entry ? 0 : 1); sound.play("glass", { gain: .22, rate: 1.1 }); sound.play("tap", { gain: .4 }); onOpen?.(); $("vclose").focus({ preventScroll: true }); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  let entry = null;
  function place(k) {                                   // k: 0 where it stood on the shelf, 1 in front of you
    const d = dist(), t = Math.tan(cam.fov * Math.PI / 360), e = entry || closing; cam.position.set(0, 0, d); const u = 2 * d * t / innerHeight, home = V(0, 62 * u, 0);
    if (!e) { pose.position.copy(home); pose.scale.setScalar(1); return; }
    const f = e.from, s = Math.max(.05, f.h * u / 1.64), p = V((f.x - innerWidth / 2) * u, (innerHeight / 2 - f.y) * u, 0); pose.position.lerpVectors(p, home, k); pose.position.z += Math.sin(k * Math.PI) * .5; pose.scale.setScalar(s + (1 - s) * k); tilt.rotation.y = (1 - k) * -1.1;
  }
  function stop(from) { if (!open) return; open = false; box.classList.remove("on"); sound.play("tap", { gain: .3, rate: .8 }); closing = { t: 0, from: from || entry?.from || { x: innerWidth / 2, y: innerHeight / 2, h: 90 } }; entry = null; if (calm) closing.t = 1; settle(new THREE.Quaternion()); }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; raf = requestAnimationFrame(tick);
    if (tw) { tw.t = Math.min(1, tw.t + dt / tw.T); const e = tw.t < .5 ? 2 * tw.t ** 2 : 1 - (-2 * tw.t + 2) ** 2 / 2, old = fold; fold = tw.a + (tw.b - tw.a) * e; clicks(old, fold); applyFold(); if (tw.t === 1) tw = null; }
    if (anim) { anim.t = Math.min(1, anim.t + dt / anim.T); pose.quaternion.slerpQuaternions(anim.a, anim.b, ease(anim.t)); if (anim.t === 1) anim = null; }
    else if (!drag && vel.lengthSq() > 1e-5) { spin(vel.x * dt, vel.y * dt); vel.multiplyScalar(Math.exp(-dt * 3.2)); }
    zoom += (zoomTo - zoom) * (1 - Math.exp(-dt / .1));
    if (entry) { entry.t = Math.min(1, entry.t + dt / .75); place(ease(entry.t)); if (entry.t === 1) entry = null; } else if (closing) { closing.t = Math.min(1, closing.t + dt / .38); place(1 - closing.t ** 2); if (closing.t === 1) { closing = anim = tw = null; box.hidden = true; cancelAnimationFrame(raf); raf = 0; R.clear(); return; } } else { place(1); const k = 1 - Math.exp(-dt / .15); tilt.rotation.y += ((drag ? 0 : px * .16) - tilt.rotation.y) * k; tilt.rotation.x += ((drag ? 0 : py * .1) - tilt.rotation.x) * k; }
    R.render(scene, cam);
  }
  function clicks(a, b) { for (const s of [1.5, 178.5]) if ((a - s) * (b - s) < 0) sound.play("snap", { gain: s < 90 ? .7 : .45, rate: s < 90 ? .85 : 1.1 }); }
  const Q = new THREE.Quaternion(), YA = V(0, 1, 0), XA = V(1, 0, 0);
  function spin(x, y) { pose.quaternion.premultiply(Q.setFromAxisAngle(YA, x)).premultiply(Q.setFromAxisAngle(XA, y)).normalize(); }
  cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0, x0: e.clientX, y0: e.clientY }; anim = null; vel.set(0, 0, 0); cv.classList.add("held"); });
  addEventListener("pointermove", e => { if (!led) { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; } if (!drag || !open || !pts.has(e.pointerId)) return;
    if (pts.size === 2) { const o = [...pts.values()], d0 = Math.hypot(o[0][0] - o[1][0], o[0][1] - o[1][1]); pts.set(e.pointerId, [e.clientX, e.clientY]); const n = [...pts.values()], d1 = Math.hypot(n[0][0] - n[1][0], n[0][1] - n[1][1]); zoomTo = Math.min(2.2, Math.max(.7, zoomTo * d1 / Math.max(1, d0))); drag.far = 99; return; }
    pts.set(e.pointerId, [e.clientX, e.clientY]); const n = performance.now(), dx = (e.clientX - drag.x) * .0085, dy = (e.clientY - drag.y) * .0085, dt = Math.max(.008, (n - drag.t) / 1000); drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0)); spin(dx, dy); vel.set(vel.x * .6 + dx / dt * .4, vel.y * .6 + dy / dt * .4, 0); Object.assign(drag, { x: e.clientX, y: e.clientY, t: n }); });
  const up = e => { if (!pts.delete(e.pointerId) || !drag) return; if (performance.now() - drag.t > 80 || calm) vel.set(0, 0, 0); const tap = drag.far < 5; if (!pts.size) drag = null; cv.classList.remove("held"); if (tap && open && e.type === "pointerup" && !hitPhone(e)) onClose(); };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("dblclick", () => { settle(new THREE.Quaternion()); zoomTo = 1; });
  cv.addEventListener("wheel", e => { e.preventDefault(); zoomTo = Math.min(2.2, Math.max(.7, zoomTo * Math.exp(-e.deltaY * .0015))); }, { passive: false });
  const ray = new THREE.Raycaster(), hitPhone = e => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); return ray.intersectObject(pose, true).length > 0; };
  const flip = () => { const f = V(0, 0, 1).applyQuaternion(pose.quaternion).z >= 0; sound.play("tap", { gain: .3, rate: 1.1 }); settle(new THREE.Quaternion().setFromAxisAngle(YA, f ? Math.PI * .92 : 0)); };
  $("vclose").onclick = onClose; $("vprev").onclick = () => onStep(-1); $("vnext").onclick = () => onStep(1); $("vflip").onclick = flip;
  $("fold").oninput = e => { const o = fold; tw = null; anim = null; fold = foldTo = +e.target.value; clicks(o, fold); applyFold(); };
  document.querySelectorAll("#pre button").forEach(b => b.onclick = () => { foldBy({ closed: 0, half: 105, open: 180 }[b.dataset.f]); settle(new THREE.Quaternion()); });
  addEventListener("resize", () => { if (!box.hidden) size(); });
  // Follow the head instead of the mouse; null hands it back
  const look = v => { led = !!v; if (v) { px = v.x * 1.8; py = v.y * 1.8; } };
  // A still of the phone on a clear background, for the 2D site
  const still = (yaw, tip) => { pose.quaternion.setFromEuler(new THREE.Euler(tip, yaw, 0, "YXZ")); tilt.rotation.set(0, 0, 0); pose.position.set(0, 0, 0); R.render(scene, cam); const u = cv.toDataURL("image/png"); pose.quaternion.identity(); return u; };
  return { look, still, start, show, stop, flip, preload: tex, get open() { return open; }, get busy() { return !!(entry || closing || tw || anim); }, get fold() { return fold; }, get kind() { return cur?.kind; }, get mode() { return mode; }, pose, foldBy, get rendering() { return !!raf; } };
}
