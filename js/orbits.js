// The library of matter orbits: 4,000 different exact geodesics, worked out in double precision whenever the spin changes.
// Kerr looks the same at every moment and from every azimuth, so one geodesic, started at another time and turned to another azimuth, is again an exact geodesic.
// That is how 5.2 million particles can each have their own path without storing 5.2 million integrations.
import { isco, horizon, circular, frame, flux, fluxPeak } from './kerr.js';
export const ROWS = 4000, SAMPLES = 128, FALLING = 200, R_OUT = 24, T0 = 48;     // 200 of the orbits are plunges from the innermost stable orbit
const rnd = i => { let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };

function deriv(y, c, d) {                                                        // d/dt of r, vr, z, vz, phi: the separated equations divided by dt/dMino
  const r = y[0], z = y[2], { a, E, L, Q, K, b } = c, D = r * r - 2 * r + a * a, g = r * r + a * a, P = E * g - a * L, s2 = 1 - z * z, ti = 1 / (a * (L - a * E * s2) + g * P / D);
  d[0] = y[1] * ti; d[1] = (2 * E * r * P - (r - 1) * (r * r + K) - D * r) * ti; d[2] = y[3] * ti; d[3] = (-(Q + b + L * L) * z + 2 * b * z * z * z) * ti; d[4] = (L / s2 - a * E + a * P / D) * ti;
}
const A = [0, 0, 0, 0, 0], B = A.slice(), C = A.slice(), D4 = A.slice(), q = A.slice();
function rk(y, h, c) { deriv(y, c, A); for (let i = 0; i < 5; i++) q[i] = y[i] + h / 2 * A[i]; deriv(q, c, B); for (let i = 0; i < 5; i++) q[i] = y[i] + h / 2 * B[i]; deriv(q, c, C); for (let i = 0; i < 5; i++) q[i] = y[i] + h * C[i]; deriv(q, c, D4); for (let i = 0; i < 5; i++) y[i] += h / 6 * (A[i] + 2 * B[i] + 2 * C[i] + D4[i]); }
export function kicked(r, a, kr, kz, kp) {                                        // a circular orbit given a small push: still a true geodesic, now slightly oval and tilted
  const c0 = circular(r, a), f = frame(r, 0, a), g0 = (c0.E - f.omega * c0.L) / f.alpha, v = [kr, kz, c0.L / f.w / g0 * (1 + kp)], g = 1 / Math.sqrt(1 - v[0] ** 2 - v[1] ** 2 - v[2] ** 2);
  const L = f.w * g * v[2], E = f.alpha * g + f.omega * L, pz = r * g * v[1], Q = pz * pz; return { c: { a, E, L, Q, K: Q + (L - a * E) ** 2, b: a * a * (1 - E * E) }, y: [r, Math.sqrt(f.D) * r * g * v[0], 0, pz, 0], W: c0.W };
}
export function build(a, keep) {
  const orbit = new Float32Array(ROWS * SAMPLES * 4), row = new Float32Array(ROWS * 8), ri = isco(a), rp = horizon(a), n = ROWS - FALLING; let worst = 0, strays = 0; const starts = [];
  for (let i = 0; i < ROWS; i++) {
    let c, y, W, T, life, start, dens, kind = 1;
    if (i < n) {
      const s = (i + .5) / n, x = s ** .9; start = ri + (R_OUT - ri) * x; dens = n / (.9 * s ** -.1 * (R_OUT - ri));      // orbits per unit radius, so that every particle can carry its fair share of light
      const near = Math.min(1, 1.6 * (start / ri - 1) ** 1.5), e = .03 * near, h = .012 + .012 * Math.min(1, (start - ri) / 8), v = Math.sqrt(1 / start), k = kicked(start, a, e * v * (2 * rnd(i) - 1), 1.6 * h * Math.min(1, .25 + near) * v * Math.sqrt(-2 * Math.log(1 - .95 * rnd(i + 9e6))) * .7, e * .3 * (2 * rnd(i + 5e6) - 1));
      ({ c, y, W } = k); const P = 2 * Math.PI / W, l = Math.log2(1.2 * P / T0), z = Math.max(0, Math.floor(l + rnd(i + 3e6))); life = T0 * 2 ** z; T = life + P; kind = -z;   // each orbit is kept for one to three turns, then handed new gas
    } else {
      const s = (i - n + .5) / FALLING; start = ri * .9995; const k = kicked(start, a, -.004 - .012 * s, .01 * (rnd(i) + .2), -.0005); ({ c, y, W } = k); dens = 0;
      const p = y.slice(); T = 0; const h = .06 / W; while (T < 4000 && p[0] > rp + .012 * rp) { rk(p, h * Math.min(1, 3 * (p[0] - rp) / p[0] + .02), c); T += h * Math.min(1, 3 * (p[0] - rp) / p[0] + .02); } life = T;
    }
    if (keep) starts[i] = { r: y[0], c: 0, E: c.E, L: c.L, pr: y[1] / (y[0] ** 2 - 2 * y[0] + a * a), pth: -y[3], T };
    const dt = T / (SAMPLES - 1), sub = Math.max(i < n ? 2 : 10, Math.ceil(dt * W / .12)), o = i * SAMPLES * 4;
    for (let j = 0; j < SAMPLES; j++) { if (j) for (let k = 0; k < sub; k++) rk(y, dt / sub, c); deriv(y, c, A); orbit[o + j * 4] = y[0]; orbit[o + j * 4 + 1] = y[2]; orbit[o + j * 4 + 2] = y[4]; orbit[o + j * 4 + 3] = A[0]; }
    if (i < n && !(y[0] > ri * .9)) strays++;                                     // a disk orbit that fell in: must never happen
    const r = y[0], P = c.E * (r * r + a * a) - a * c.L, R = P * P - (r * r - 2 * r + a * a) * (r * r + c.K); worst = Math.max(worst, Math.abs(y[1] ** 2 - R) / (P * P));   // the radial equation must still hold at the end of the path
    const wm = orbit[o + SAMPLES * 4 - 2] / T; for (let j = 0; j < SAMPLES; j++) orbit[o + j * 4 + 2] -= wm * j * dt;             // keep only the small wobble around steady rotation: more digits for the picture
    row.set([start, wm, life, dt, c.E, c.L, dens, kind], i * 8);
  }
  return { orbit, row, worst, strays, a, starts };
}
export const DISK = 1024, vOf = (r, rp) => Math.sqrt(Math.max(0, (r - rp) / (R_OUT * 1.15 - rp)));
export function disk(a) {                                                         // one-dimensional tables along the disk radius: temperature, gas velocity, and the fall inside the innermost stable orbit
  const out = new Float32Array(DISK * 8), ri = isco(a), rp = horizon(a), pk = fluxPeak(a), ci = circular(ri, a), K = (ci.L - a * ci.E) ** 2, fall = new Float64Array(DISK * 2); let f = 0, t = 0, last = ri * .999;
  const vel = (r, c, ur) => { const D = r * r - 2 * r + a * a, A = (r * r + a * a) ** 2 - a * a * D; return [(c.E * A - 2 * a * r * c.L) / (r * r * D), ur, (2 * a * r * c.E + (r * r - 2 * r) * c.L) / (r * r * D)]; };
  const inward = r => { const P = ci.E * (r * r + a * a) - a * ci.L, D = r * r - 2 * r + a * a; return -Math.sqrt(Math.max(P * P - D * (r * r + K), 0)) / (r * r) - 2e-3; };
  for (let i = DISK - 1; i >= 0; i--) {
    const v = i / (DISK - 1), r = Math.max(rp + (R_OUT * 1.15 - rp) * v * v, rp * 1.0002); let u;
    if (r >= ri) u = vel(r, circular(r, a), 0); else { const m = 24; for (let k = 1; k <= m && last > r; k++) { const x = last + (r - last) * (k - .5) / m, w = vel(x, ci, inward(x)), d = (r - last) / m; t += d * w[0] / w[1]; f += d * w[2] / w[1]; } last = Math.min(last, r); u = vel(r, ci, inward(r)); }
    const glow = .5 * Math.exp(-Math.max(0, r - ri) / (.12 * ri)), T = (flux(r, a) / pk.f + glow ** 4) ** .25;              // the standard disk is dark at and inside the innermost stable orbit; the falling gas is given half the peak temperature so it can be seen
    out.set([T, r < ri ? f : 0, r < ri ? t : 0, r < ri ? 1 : 0], i * 4); out.set(u, (DISK + i) * 4); out[(DISK + i) * 4 + 3] = r < ri ? Math.max(.12, .012 / -inward(r)) : 1;
  }
  return { table: out, ri, rp, peak: pk.r };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => { const b = build(e.data.a), d = disk(e.data.a); self.postMessage({ ...b, disk: d, id: e.data.id }, [b.orbit.buffer, b.row.buffer, d.table.buffer]); };
