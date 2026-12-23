// Launched light and matter: exact paths in double precision, drawn in the main view through the bent light, and on a flat map.
import { start, follow, traceRay, horizon, ergosphere, isco, photonOrbit } from './kerr.js';
export function launch(o) {                                                    // {kind, r, phi, aim (deg, 0 = straight in, 90 = with the spin), tilt (deg out of the disk plane), speed}
  const A = o.aim * Math.PI / 180, B = (o.tilt || 0) * Math.PI / 180, s = start(o.r, o.z || 0, o.phi || 0, [-Math.cos(A), -Math.sin(A) * Math.sin(B), Math.sin(A) * Math.cos(B)], o.kind === 'photon' ? 1 : o.speed, o.a), p = follow(s, { h: .05, far: o.far || 60, steps: o.steps || 6000, tmax: o.tmax || 1500 });
  let turns = 0, last = null; for (const q of p.pts) { const f = Math.atan2(q[1], q[0]); if (last !== null) { let d = f - last; d -= 2 * Math.PI * Math.round(d / 2 / Math.PI); turns += d; } last = f; }
  return { ...p, kind: o.kind, turns: turns / 2 / Math.PI, color: o.color || (o.kind === 'photon' ? [1.6, 1.35, .5] : [.35, 1.3, 1.7]), born: null, screen: [], next: 0, near: Math.min(...p.pts.map(q => q[5])) };
}
export const at = (p, t) => { const a = p.pts; let lo = 0, hi = a.length - 1; if (t >= a[hi][3]) return [hi, 0]; while (hi - lo > 1) { const m = lo + hi >> 1; a[m][3] <= t ? lo = m : hi = m; } return [lo, (t - a[lo][3]) / (a[hi][3] - a[lo][3] || 1)]; };

// Which screen point shows a given place in space? Aim a ray, see by how much it misses, correct, repeat (Newton's method on the real bent rays).
export function miss(cam, x, y, P) {
  let best = 1e9, bx = null, l = null; const see = q => { const r = 1 / Math.max(q[0], 1e-6), f = Math.atan2(q[3], q[2]) - q[8], s = Math.hypot(q[2], q[3]); return [r * s * Math.cos(f), r * s * Math.sin(f), r * q[4]]; };
  let prev = see([1 / cam.rc, 0, cam.s, 0, cam.c, 0, 0, 0, 0]);
  traceRay(cam, x, y, { h: .14, onStep: q => { const c = see(q), d = c.map((v, i) => v - prev[i]), n = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, k = Math.min(1, Math.max(0, ((P[0] - prev[0]) * d[0] + (P[1] - prev[1]) * d[1] + (P[2] - prev[2]) * d[2]) / n)), m = [0, 1, 2].map(i => prev[i] + k * d[i] - P[i]), e = m[0] ** 2 + m[1] ** 2 + m[2] ** 2; if (e < best) best = e, bx = m, l = d; prev = c; return e > best * 40 + 60; } });
  if (!bx) return null; const L = Math.hypot(...l), u = l.map(v => v / L), a = [-u[1], u[0], 0], q = Math.hypot(a[0], a[1]) || 1; a[0] /= q; a[1] /= q; const b = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]]; return [bx[0] * a[0] + bx[1] * a[1], bx[0] * b[0] + bx[1] * b[1] + bx[2] * b[2], Math.sqrt(best)];
}
export function straight(cam, P) { const { s, c, rc } = cam, f = rc - (P[0] * s + P[2] * c), up = -P[0] * c + P[2] * s; return f > .1 ? [P[1] / f, up / f] : null; }
export function toScreen(cam, P, guess, bend = true) {
  const flat = straight(cam, P); if (!bend) return flat; const r = Math.hypot(...P); if (r > cam.rc * .98) return null;
  for (const g of [guess, flat && [flat[0] * (1 + 6 / (r * r)), flat[1] * (1 + 6 / (r * r))], flat && (h => [flat[0] * h, flat[1] * h])(Math.max(1, .13 * 48 / cam.rc / Math.hypot(...flat)))]) {
    if (!g) continue; let [x, y] = g; for (let i = 0; i < 9; i++) {
      const m = miss(cam, x, y, P); if (!m) break; if (m[2] < .004 + .0006 * r) return [x, y]; const e = 1e-4, a = miss(cam, x + e, y, P), b = miss(cam, x, y + e, P); if (!a || !b) break;
      const A = (a[0] - m[0]) / e, B = (b[0] - m[0]) / e, C = (a[1] - m[1]) / e, D = (b[1] - m[1]) / e, det = A * D - B * C; if (Math.abs(det) < 1e-6) break; let dx = (D * m[0] - B * m[1]) / det, dy = (A * m[1] - C * m[0]) / det; const s = Math.min(1, .04 * 48 / cam.rc / Math.hypot(dx, dy)); x -= dx * s; y -= dy * s; if (Math.hypot(x, y) > 3) break;
    }
  }
  return null;
}
// a soft ribbon for the WebGL line shader: x, y, brightness, 0
export function ribbon(p, tan, [W, H], upto, width = 1.6) {
  const S = p.screen, out = [], n = Math.min(upto, S.length - 1); let pen = false; const put = (x, y, b) => out.push(x, y, b, 0);
  for (let i = 0; i < n; i++) {
    const a = S[i], b = S[i + 1]; if (!a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) > .3 * tan[1]) { pen = false; continue; } const x = [a[0] / tan[0], a[1] / tan[1]], y = [b[0] / tan[0], b[1] / tan[1]]; let dx = (y[0] - x[0]) * W, dy = (y[1] - x[1]) * H; const l = Math.hypot(dx, dy); if (l < 1e-4) continue; const nx = -dy / l * width / W * 2, ny = dx / l * width / H * 2, k = .35 + .65 * (i / n) ** 2;
    if (!pen) { put(x[0] - nx, x[1] - ny, 0); put(x[0] - nx, x[1] - ny, k); put(x[0] + nx, x[1] + ny, k); pen = true; } put(y[0] - nx, y[1] - ny, k); put(y[0] + nx, y[1] + ny, k); const z = S[i + 2]; if (i + 1 >= n || !z || Math.hypot(b[0] - z[0], b[1] - z[1]) > .3 * tan[1]) { put(y[0] + nx, y[1] + ny, 0); pen = false; }
  }
  return new Float32Array(out);
}
export function drawMap(cv, a, paths, now, side, span) {
  const c = cv.getContext('2d'), W = cv.width, k = W / 2 / span, X = v => W / 2 + v * k, ring = (r, col, w = 2, dash = []) => { c.beginPath(); c.setLineDash(dash); c.arc(W / 2, W / 2, r * k, 0, 7); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.setLineDash([]); };
  c.clearRect(0, 0, W, W); c.fillStyle = '#060504'; c.fillRect(0, 0, W, W); const rp = horizon(a), ri = isco(a);
  c.beginPath(); if (side) for (let i = 0; i <= 90; i++) { const t = i / 90 * 2 * Math.PI, r = ergosphere(a, t); c.lineTo(X(r * Math.sin(t)), X(-r * Math.cos(t))); } else c.arc(W / 2, W / 2, 2 * k, 0, 7); c.fillStyle = '#6d3a6466'; c.fill(); c.strokeStyle = '#ff8ce6'; c.lineWidth = 2; c.stroke();
  if (side) { c.strokeStyle = '#ffb56655'; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(X(s * ri), X(0)); c.lineTo(X(s * span), X(0)); c.stroke(); } c.setLineDash([5, 6]); c.strokeStyle = '#ffffff44'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(0), 0); c.lineTo(X(0), W); c.stroke(); c.setLineDash([]); } else { ring(ri, '#40e6ff', 2, [7, 6]); ring(photonOrbit(a), '#fff266', 2, [3, 5]); }
  c.beginPath(); c.arc(W / 2, W / 2, rp * k, 0, 7); c.fillStyle = '#000'; c.fill(); c.strokeStyle = '#ffffffaa'; c.lineWidth = 2; c.stroke();
  for (const p of paths) { const [i, f] = at(p, now - p.born); c.beginPath(); const pt = q => side ? [X(q[1]), X(-q[2])] : [X(q[0]), X(-q[1])]; for (let j = 0; j <= i; j++) c.lineTo(...pt(p.pts[j])); const q = p.pts[i], n = p.pts[Math.min(i + 1, p.pts.length - 1)], h = pt([0, 1, 2].map(u => q[u] + (n[u] - q[u]) * f)); c.lineTo(...h); const m = Math.max(...p.color); c.strokeStyle = `rgb(${p.color.map(v => v / m * 255 | 0)})`; c.lineWidth = 2.5; c.stroke(); c.beginPath(); c.arc(...h, 5, 0, 7); c.fillStyle = '#fff'; c.fill(); }
}
