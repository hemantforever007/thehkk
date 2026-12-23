import { Shape, Vector2 } from "three";
// Rounded rectangle from explicit points, with no repeated ones: near-duplicates made phones lose a triangle.
export function roundedRect(w, h, r, n = 10) {
  const p = []; [[w / 2 - r, -h / 2 + r, -90], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180]].forEach(([x, y, a]) => { for (let i = 0; i <= n; i++) { const t = (a + 90 * i / n) * Math.PI / 180; p.push(new Vector2(x + Math.cos(t) * r, y + Math.sin(t) * r)); } });
  return new Shape(p);
}
// Geist draws its capital H as one outline that crosses itself, which fills in wrongly. Redraw it as a plain H.
export function repairFont(font) {
  const make = font.generateShapes.bind(font);
  font.generateShapes = (...a) => make(...a).map(s => {
    const p = s.getPoints(1); if (p.length !== 17 || s.holes.length || !crosses(p)) return s;
    const x = [...new Set([0, 1, 4, 7, 9].map(i => p[i].x))].sort((m, n) => m - n), [x0, x1, x2, x3] = [x[0], x[1], x[2], x[x.length - 1]], b = p[0].y, t = p[2].y, hi = p[5].y, lo = p[13].y;
    return new Shape([[x0, b], [x1, b], [x1, lo], [x2, lo], [x2, b], [x3, b], [x3, t], [x2, t], [x2, hi], [x1, hi], [x1, t], [x0, t]].map(q => new Vector2(...q)));
  });
  return font;
}
export function crosses(p) {
  const o = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), n = p.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { const a = p[i], b = p[(i + 1) % n], c = p[j], d = p[(j + 1) % n]; if (o(a, b, c) * o(a, b, d) < -1e-14 && o(c, d, a) * o(c, d, b) < -1e-14) return true; } return false;
}
