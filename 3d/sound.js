// Sound effects. All recordings are CC0 (see CREDITS.txt). Nothing plays until the visitor's first click or key press.
const F = { creak: "creak.mp3", latch: "latch.mp3", clank: "clank.mp3", tap: "tap.mp3", thunk: "thunk.mp3", snap: "snap.mp3", glass: "glass.mp3", crickets: "crickets.m4a" }; for (let i = 1; i <= 6; i++) F["step" + i] = `step${i}.mp3`;
// Three kinds of sound, each with its own switch
const KIND = k => k === "crickets" ? "night" : k.startsWith("step") ? "steps" : "clicks", on = { night: true, steps: true, clicks: true }, bus = {};
let ctx, bed, level = .9, foot = 0; try { Object.assign(on, JSON.parse(localStorage.getItem("sounds") || "{}")); } catch {}
const buf = {}, raw = {}; for (const k in F) raw[k] = fetch("sounds/" + F[k]).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
export const log = [];                                  // what played, newest last (used by tests)
export function wake() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)(); const c = ctx.createDynamicsCompressor(); c.connect(ctx.destination); for (const k in on) { bus[k] = ctx.createGain(); bus[k].gain.value = on[k] ? 1 : 0; bus[k].connect(c); }
  for (const k in raw) buf[k] = raw[k].then(b => b && ctx.decodeAudioData(b)).catch(() => null);
  buf.crickets.then(b => { if (!b) return; const s = ctx.createBufferSource(); bed = ctx.createGain(); bed.gain.value = 0; s.buffer = b; s.loop = true; s.connect(bed).connect(bus.night); s.start(); bed.gain.setTargetAtTime(level, ctx.currentTime, 1.5); });
}
export function ambience(v) { if (level === v) return; level = v; if (bed) bed.gain.setTargetAtTime(v, ctx.currentTime, .8); }
export async function play(k, { gain = 1, rate = 1, delay = 0, pan = 0 } = {}) {
  const kind = KIND(k); if (!ctx || !on[kind]) return; const at = ctx.currentTime + delay, b = await buf[k]; if (!b) return; log.push(k); if (log.length > 200) log.shift();
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; p.pan.value = pan; s.connect(g).connect(p).connect(bus[kind]); s.start(Math.max(at, ctx.currentTime));
}
export function step() { foot++; play("step" + (foot % 6 + 1), { gain: .28, rate: .94 + Math.random() * .12, pan: foot % 2 ? -.12 : .12 }); }
export const isOn = k => on[k], state = () => ctx?.state;
export function set(k, v) { on[k] = v; try { localStorage.setItem("sounds", JSON.stringify(on)); } catch {} wake(); bus[k].gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, .05); }
export const quiet = () => !Object.values(on).some(Boolean);
