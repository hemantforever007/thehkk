// Follows the viewer's head with the webcam. Opt-in only. Every frame is processed in this browser and thrown away.
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
function euro(min, beta) {                              // smooths jitter when still, follows at once when moving
  let x = null, dx = 0; const k = (c, dt) => 1 / (1 + 1 / (2 * Math.PI * c * dt));
  return Object.assign((v, dt) => { if (x === null) return x = v; const d = (v - x) / dt; dx += (d - dx) * k(3.5, dt); x += (v - x) * k(min + beta * Math.abs(dx), dt); return x; }, { reset() { x = null; dx = 0; }, speed: () => dx });
}
// The face model runs in a worker so the garden keeps its frame rate. A blob worker inherits this page's rule that nothing may be sent elsewhere
const WORK = `let task; onmessage = async ({ data: d }) => {
  if (d.base) { try { const { FaceLandmarker } = await import(d.base + "vision_bundle.js"), files = { wasmLoaderPath: d.base + "vision_wasm_internal.js", wasmBinaryPath: d.base + "vision_wasm_internal.wasm" };
    const make = delegate => FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: d.base + "face_landmarker.task", delegate }, runningMode: "VIDEO", numFaces: 1, outputFacialTransformationMatrixes: true, canvas: typeof OffscreenCanvas === "undefined" ? undefined : new OffscreenCanvas(1, 1) });
    task = await make("CPU").catch(() => make("GPU"));  // the CPU is quicker here: the graphics chip is busy drawing the garden
    postMessage({ ready: true }); } catch (e) { postMessage({ fail: String(e) }); } return; }
  let m = null; const t = performance.now(); try { m = task.detectForVideo(d.frame, d.t).facialTransformationMatrixes?.[0]?.data; } catch {} d.frame.close(); postMessage({ m: m ? [m[12], m[13], m[14]] : null, ms: performance.now() - t });
};`;
let ready = null, W = null, got = () => {};
const load = () => ready ??= new Promise((ok, no) => { W = new Worker(URL.createObjectURL(new Blob([WORK], { type: "text/javascript" }))); W.onerror = e => no(new Error(e.message)); W.onmessage = ({ data }) => { if (data.ready) { W.onmessage = e => got(e.data); ok(); } else no(new Error(data.fail)); }; W.postMessage({ base: new URL("vendor/vision/", import.meta.url).href }); }).catch(e => { ready = null; W?.terminate(); console.warn("Head tracking:", e.message); throw e; });
const WHY = { NotAllowedError: "The webcam is blocked. You can allow it in your browser’s address bar, or keep using the mouse and scroll.", NotFoundError: "No webcam found. The mouse and scroll still work.", NotReadableError: "Another app is using the webcam. Close it and try again, or use the mouse and scroll." };
// onState: "off" | "asking" | "loading" | "on" | "lost"
export function createHead({ onState }) {
  const video = Object.assign(document.createElement("video"), { muted: true, playsInline: true }), fx = euro(1.1, 25), fy = euro(1.1, 25), fz = euro(1.2, 6);
  const h = { state: "off", x: 0, y: 0, z: 0, ms: 0, frames: 0 }; let shot = 0, shot0 = 0, stream = null, run = 0, seen = 0, last = 0, first = [], zero = null, vt = -1;
  const set = s => { if (h.state !== s) { h.state = s; onState(s); } };
  h.recentre = () => { first = []; zero = null; fx.reset(); fy.reset(); fz.reset(); };
  h.stop = () => { run++; stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; h.x = h.y = h.z = 0; set("off"); };
  h.start = async () => {
    if (h.state !== "off") return; const id = ++run; set("asking");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: "NotFoundError" });
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }); if (id !== run) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s; s.getVideoTracks()[0].addEventListener("ended", () => { if (id === run) h.stop(); }); set("loading"); video.srcObject = s; await video.play(); await load(); if (id !== run) return;
      busy = false; h.recentre(); seen = last = performance.now(); vt = -1; loop(id);
    } catch (e) { if (id !== run) return; h.stop(); return WHY[e.name] || "Head tracking could not start. The mouse and scroll still work."; }
  };
  let busy = false;
  async function loop(id) {
    if (id !== run) return; requestAnimationFrame(() => loop(id)); if (busy || document.hidden || video.readyState < 2 || video.currentTime === vt) return; vt = video.currentTime; busy = true;
    try { shot = performance.now(); const frame = await createImageBitmap(video); got = d => { busy = false; if (id === run) use(d); }; W.postMessage({ frame, t: performance.now() }, [frame]); } catch { busy = false; }
  }
  function use({ m, ms }) {
    const now = performance.now(); h.ms = h.ms * .9 + ms * .1; h.frames++;
    if (!m) { if (now - seen > 700) { set("lost"); fx.reset(); fy.reset(); fz.reset(); } return; }
    const dt = Math.min(.2, Math.max(.008, (now - last) / 1000)); last = seen = now; shot0 = shot;
    // head position in centimetres in front of the camera. The picture is not mirrored, so your right is its left
    const dist = Math.max(15, -m[2]), ax = -m[0] / dist, ay = m[1] / dist;
    if (!zero) { first.push([ax, ay, dist]); if (first.length < 10) return; zero = [0, 1, 2].map(i => med(first.map(f => f[i]))); }
    h.x = fx(ax - zero[0], dt); h.y = fy(ay - zero[1], dt); h.z = fz(Math.log(dist / zero[2]), dt); set("on");
  }
  // where the head is now, not where it was when the picture was taken: carries the movement on for a moment, and only when really moving
  const ahead = (v, f, still) => { const s = f.speed(), a = Math.abs(s); return v + s * Math.min(1, Math.max(0, (a - still) / (still * 2))) * Math.min(.02, (performance.now() - shot0) / 1000); };
  h.now = () => ({ x: ahead(h.x, fx, .1), y: ahead(h.y, fy, .1), z: h.z });
  return h;
}
