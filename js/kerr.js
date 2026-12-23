// Kerr black hole physics in double precision. Units: G = M = c = 1, distances in GM/c², spin a from 0 to 0.998.
// Everything the page shows starts from the functions in this file. dev/reference.py checks them with different equations.
export const horizon = a => 1 + Math.sqrt(1 - a * a);
export const ergosphere = (a, th = Math.PI / 2) => 1 + Math.sqrt(1 - (a * Math.cos(th)) ** 2);
export function isco(a, s = 1) {                                          // innermost stable circular orbit, s = 1 with the spin, -1 against (Bardeen, Press & Teukolsky 1972)
  const z1 = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a)), z2 = Math.sqrt(3 * a * a + z1 * z1);
  return 3 + z2 - s * Math.sqrt((3 - z1) * (3 + z1 + 2 * z2));
}
export const photonOrbit = (a, s = 1) => 2 * (1 + Math.cos(2 / 3 * Math.acos(-s * a)));
export function circular(r, a) {                                          // energy, angular momentum and angular speed of a circular orbit in the disk
  const k = r ** 1.5, q = Math.sqrt(1 - 3 / r + 2 * a / k);
  return { E: (1 - 2 / r + a / k) / q, L: Math.sqrt(r) * (1 - 2 * a / k + a * a / (r * r)) / q, W: 1 / (k + a) };
}
export function frame(r, c, a) {                                          // the local non-rotating observer (ZAMO) at radius r and cos(theta) = c
  const s2 = 1 - c * c, S = r * r + a * a * c * c, D = r * r - 2 * r + a * a, A = (r * r + a * a) ** 2 - a * a * D * s2;
  return { S, D, A, alpha: Math.sqrt(S * D / A), omega: 2 * a * r / A, w: Math.sqrt(A * s2 / S) };   // clock rate, dragging speed, circumference / 2 pi
}
export function flux(r, a) {                                              // light given off per area by a thin disk, up to a constant (Page & Thorne 1974, eq. 15n)
  a = Math.max(a, 1e-5); const ri = isco(a); if (r <= ri) return 0;
  const x = Math.sqrt(r), x0 = Math.sqrt(ri), A = Math.acos(a), x1 = 2 * Math.cos((A - Math.PI) / 3), x2 = 2 * Math.cos((A + Math.PI) / 3), x3 = -2 * Math.cos(A / 3);
  const f = (p, q, s) => 3 * (p - a) ** 2 / (p * (p - q) * (p - s)) * Math.log((x - p) / (x0 - p));
  return 1.5 / (x ** 4 * (x ** 3 - 3 * x + 2 * a)) * (x - x0 - 1.5 * a * Math.log(x / x0) - f(x1, x2, x3) - f(x2, x1, x3) - f(x3, x1, x2));
}
export function fluxPeak(a) { let b = 0, br = 0; const ri = isco(a); for (let i = 1; i < 800; i++) { const r = ri * (1 + i * .004), f = flux(r, a); if (f > b) b = f, br = r; } return { f: b, r: br }; }

// ---- motion ----
// Along any geodesic the energy E, angular momentum L and Carter constant Q stay fixed (mu = 1 for matter, 0 for light).
// The path is followed in Mino time with u = 1/r and a unit vector n on the sphere. Neither has trouble at the poles or at turning points:
//   u'' = polynomial in u        n'' = -(Q + L² - 2 b z²) n - b z z^      with b = a² (mu - E²), z = n.z
// and the leftover azimuth, clock and own time are plain integrals.
export function polyU({ E, L, Q, mu, a, M = 1 }) {                         // (du/dMino)² = p0 + p1 u + p2 u² + p3 u³ + p4 u⁴
  const K = Q + (L - a * E) ** 2; return [E * E - mu, 2 * M * mu, a * a * (E * E - mu) - L * L - Q, 2 * M * K, -a * a * Q];
}
export function start(r, c, phi, dir, speed, a) {                          // dir = [out, down (+theta), round (+phi)] unit vector, speed 0..1 seen by the local observer (1 = light)
  const f = frame(r, c, a), s = Math.sqrt(1 - c * c), light = speed >= 1, g = light ? 1 : 1 / Math.sqrt(1 - speed * speed), p = dir.map(d => d * g * (light ? 1 : speed));
  let L = f.w * p[2], E = f.alpha * g + f.omega * L; const mu = light ? 0 : 1, k = light ? 1 / E : 1;
  const pth = Math.sqrt(f.S) * p[1], Q = pth * pth + c * c * (a * a * (mu - E * E) + (s > 1e-9 ? L * L / (s * s) : 0));
  const o = { E: E * k, L: L * k, Q: Q * k * k, mu, a }, cp = Math.cos(phi), sp = Math.sin(phi), e = pth * k, lz = s > 1e-9 ? o.L / s : 0;
  o.y = [1 / r, -Math.sqrt(f.S * f.D) * p[0] * k / (r * r), s * cp, s * sp, c, e * c * cp - lz * sp, e * c * sp + lz * cp, -e * s, 0, 0, 0]; return o;   // u, u', n, n', extra azimuth, t, tau
}
export function rhs(y, o, d) {
  const { a, E, L, Q, mu } = o, p = o.p || (o.p = polyU(o)), b = a * a * (mu - E * E), u = y[0], z = y[4], D = 1 - 2 * u + a * a * u * u, P = E * (1 + a * a * u * u) - a * L * u * u, k = Q + L * L - 2 * b * z * z;
  d[0] = y[1]; d[1] = p[1] / 2 + u * (p[2] + u * (1.5 * p[3] + 2 * u * p[4])); d[2] = y[5]; d[3] = y[6]; d[4] = y[7]; d[5] = -k * y[2]; d[6] = -k * y[3]; d[7] = -k * z - b * z;
  d[8] = a * P / D - a * E; d[9] = a * (L - a * E * (1 - z * z)) + (1 / (u * u) + a * a) * P / D; d[10] = mu * (1 / (u * u) + a * a * z * z); return d;
}
export const rate = (y, o) => { const u = y[0], D = Math.max(1 - 2 * u + o.a * o.a * u * u, 1e-9); return Math.sqrt(Math.abs(o.Q) + o.L * o.L + o.a * o.a + 1) * (1 + .12 / D) + (o.mu ? .5 * Math.sqrt(1 / u) : 0); };
const N = 11, k1 = Array(N), k2 = Array(N), k3 = Array(N), k4 = Array(N), q = Array(N);
export function step(y, h, o, out = y) {
  rhs(y, o, k1); for (let i = 0; i < N; i++) q[i] = y[i] + h / 2 * k1[i]; rhs(q, o, k2); for (let i = 0; i < N; i++) q[i] = y[i] + h / 2 * k2[i];
  rhs(q, o, k3); for (let i = 0; i < N; i++) q[i] = y[i] + h * k3[i]; rhs(q, o, k4); for (let i = 0; i < N; i++) out[i] = y[i] + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); return out;
}
export const phiOf = y => Math.atan2(y[3], y[2]) + y[8];
export function errors(o) {                                                // how far the path has drifted from its first integrals: 0 for a perfect geodesic
  const y = o.y, p = o.p || (o.p = polyU(o)), u = y[0], z = y[4], b = o.a * o.a * (o.mu - o.E * o.E), U = p[0] + u * (p[1] + u * (p[2] + u * (p[3] + u * p[4]))), W = o.Q + o.L * o.L - b * z * z, v = y[5] ** 2 + y[6] ** 2 + y[7] ** 2;
  return { radial: Math.abs(y[1] ** 2 - U) / (Math.abs(p[0]) + Math.abs(p[1] * u) + Math.abs(p[2] * u * u) + 1e-9), carter: Math.abs(v - W) / (W + 1), L: Math.abs(y[2] * y[6] - y[3] * y[5] - o.L) / Math.sqrt(W + 1), length: Math.abs(Math.hypot(y[2], y[3], z) - 1) };
}
export function follow(o, { h = .02, far = 200, steps = 60000, tmax = 1e9, every = 1 } = {}) {      // a whole path: list of [x, y, z, t, tau, r], and how it ended
  const pts = [], rp = horizon(o.a), y = o.y, put = () => { const r = 1 / y[0], f = o.a ? y[8] : 0, c = Math.cos(f), s = Math.sin(f); pts.push([r * (y[2] * c - y[3] * s), r * (y[2] * s + y[3] * c), r * y[4], y[9], y[10], r]); };
  let end = 'still going'; put();
  for (let i = 1; i <= steps; i++) {
    step(y, h / rate(y, o), o); const r = 1 / y[0], out = y[0] <= 1 / far, fell = y[0] > 1 / (rp * 1.0008) || !(y[0] === y[0]);
    if (out) { if (y[0] > 1e-4) put(); end = 'escaped'; break; } if (fell) { end = 'fell in'; break; }
    if (i % every === 0) put(); if (y[9] > tmax) break;
  }
  return { pts, end, E: o.E, L: o.L, Q: o.Q, mu: o.mu, err: errors(o) };
}

// ---- the camera ----
export function lookFrom(rc, thc, a) { const f = frame(rc, Math.cos(thc), a); return { ...f, rc, thc, c: Math.cos(thc), s: Math.sin(thc), a }; }
export function ray(cam, px, py) {                                         // screen point (tangent of the angle from the middle) -> constants of the light ray that arrives there
  const m = 1 / Math.hypot(1, px, py), d = [-m, -py * m, px * m], n = d.map(v => -v), E = cam.alpha + cam.omega * cam.w * n[2], lam = cam.w * n[2] / E, kt = Math.sqrt(cam.S) * n[1] / E;
  return { lam, eta: kt * kt - cam.a ** 2 * cam.c ** 2 + (lam * cam.c / cam.s) ** 2, d, E };
}
export function edge(cam, n = 256) {                                       // the outline of the shadow, from the unstable light orbits: exact for a camera at any distance. centre + radius for n equal angles
  const { a, alpha, omega, w, S, c, s } = cam, P = [], put = (lam, b2) => { const e = (1 - omega * lam) / alpha, x = lam / (w * e), y = Math.sqrt(Math.max(b2, 0)) / (Math.sqrt(S) * e), z = Math.sqrt(Math.max(1 - x * x - y * y, 1e-9)); P.push([-x / z, y / z]); };
  if (a < 2e-3) for (let i = 0; i <= 2000; i++) { const t = Math.PI * i / 2000, b = Math.sqrt(27); put(-b * s * Math.cos(t), (b * Math.sin(t)) ** 2); }
  else {
    const f = r => { const D = r * r - 2 * r + a * a, lam = a + r / a * (r - 2 * D / (r - 1)), eta = r ** 3 / (a * a) * (4 * D / (r - 1) ** 2 - r); return [lam, eta + a * a * c * c - (lam * c / s) ** 2]; };
    let lo = photonOrbit(a, 1), hi = photonOrbit(a, -1), mid = lo; for (let i = 0; i <= 400; i++) { const r = lo + (hi - lo) * i / 400; if (f(r)[1] > f(mid)[1]) mid = r; }
    const root = (o, i) => { if (f(o)[1] >= 0) return o; for (let k = 0; k < 60; k++) { const m = (o + i) / 2; f(m)[1] < 0 ? o = m : i = m; } return i; }, A = root(lo, mid), B = root(hi, mid);
    for (let i = 0; i <= 2000; i++) { const [l, b2] = f(A + (B - A) * (1 - Math.cos(Math.PI * i / 2000)) / 2); put(l, i % 2000 ? b2 : 0); }
  }
  const cx = (P[0][0] + P.at(-1)[0]) / 2, R = new Float32Array(n), up = P.map(p => [Math.atan2(p[1], p[0] - cx), Math.hypot(p[0] - cx, p[1])]).sort((x, y) => x[0] - y[0]);
  for (let i = 0, j = 0; i <= n / 2; i++) { const t = 2 * Math.PI * i / n; while (j < up.length - 2 && up[j + 1][0] < t) j++; const k = Math.min(Math.max((t - up[j][0]) / Math.max(up[j + 1][0] - up[j][0], 1e-12), 0), 1); R[i] = up[j][1] + k * (up[j + 1][1] - up[j][1]); if (i) R[n - i === n ? 0 : n - i] = R[i]; }
  return { cx, R, P };
}
export function traceRay(cam, px, py, { h = .04, M = 1, onStep, steps = 4000 } = {}) {      // double-precision twin of the light shader: follow one ray back from the camera
  const { lam, eta, d, E } = ray(cam, px, py), { a, c, s, rc } = cam, o = { E: 1, L: lam, Q: eta, mu: 0, a }, th = Math.sqrt(cam.S) * d[1] / E;
  const y = o.y = [1 / rc, -Math.sqrt(cam.S * cam.D) * d[0] / E / (rc * rc), s, 0, c, th * c, -lam / s, -th * s, 0, 0, 0], hits = [], b = Array(N), rp = horizon(a);
  const dir = { ...o, L: lam }; let fate = 0;                              // walking backwards: only the sign of the extra azimuth flips
  for (let i = 0; i < steps; i++) {
    const k = h / rate(y, dir); step(y, k, dir, b); if (b[0] > .9995 / rp) { fate = -1; }
    if (y[4] * b[4] < 0) { let f = y[4] / (y[4] - b[4]); const m = Array(N); for (let j = 0; j < 5; j++) { step(y, k * f, dir, m); f -= m[4] / (m[7] * k); } if (m[0] > 0 && m[0] < 1 / rp) hits.push([1 / m[0], Math.atan2(m[3], m[2]) - m[8], -m[1] / m[0] ** 2 / m[7]]); }
    if (fate) break; if (b[0] <= 0) { let f = y[0] / (y[0] - b[0]); const m = Array(N); for (let j = 0; j < 4; j++) { step(y, k * f, dir, m); f -= m[0] / (m[1] * k); } b.splice(0, N, ...m); fate = 1; y.splice(0, N, ...b); break; }
    for (let j = 0; j < N; j++) y[j] = b[j]; if (onStep && onStep(y)) break;
  }
  const f = Math.atan2(y[3], y[2]) - y[8], q = Math.hypot(y[2], y[3]); return { fate, hits, dir: [q * Math.cos(f), q * Math.sin(f), y[4]], y, lam, eta };
}

// ---- blackbody colour ----
export function blackbody(n = 512, lo = 300, hi = 200000) {                 // eye-response sums of Planck's law -> linear sRGB with brightness 1, and ln(brightness). CIE 1931 fit: Wyman, Sloan & Shirley 2013
  const g = (x, m, a, b) => Math.exp(-.5 * ((x - m) / (x < m ? a : b)) ** 2), out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const T = lo * (hi / lo) ** (i / (n - 1)); let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 780; l += 5) { const B = 1e15 / (l ** 5 * Math.expm1(Math.min(1.438777e7 / (l * T), 600))); X += B * (1.056 * g(l, 599.8, 37.9, 31) + .362 * g(l, 442, 16, 26.7) - .065 * g(l, 501.1, 20.4, 26.2)); Y += B * (.821 * g(l, 568.8, 46.9, 40.5) + .286 * g(l, 530.9, 16.3, 31.1)); Z += B * (1.217 * g(l, 437, 11.8, 36) + .681 * g(l, 459, 26, 13.8)); }
    let c = [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z].map(v => Math.max(v / Y, 0)); const l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
    out.set([c[0] / l, c[1] / l, c[2] / l, Math.log(Y)], i * 4);
  }
  return out;
}
