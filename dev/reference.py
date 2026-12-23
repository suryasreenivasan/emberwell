"""Double-precision reference for Kerr geodesics, independent of the web page's own code.

The page integrates separated equations in (1/r, direction on the sphere). This file instead integrates
Hamilton's equations in Cartesian Kerr-Schild coordinates, which share no formula with the page beyond the
metric itself. Units: G = M = c = 1. Spin axis along z, spin a >= 0."""
import numpy as np

def horizon(a): return 1 + np.sqrt(1 - a * a)
def isco(a, s=1):
    z1 = 1 + np.cbrt(1 - a * a) * (np.cbrt(1 + a) + np.cbrt(1 - a)); z2 = np.sqrt(3 * a * a + z1 * z1)
    return 3 + z2 - s * np.sqrt((3 - z1) * (3 + z1 + 2 * z2))
def photon_orbit(a, s=1): return 2 * (1 + np.cos(2 / 3 * np.arccos(-s * a)))

def metric(r, th, a):
    S = r * r + a * a * np.cos(th) ** 2; D = r * r - 2 * r + a * a; s2 = np.sin(th) ** 2
    A = (r * r + a * a) ** 2 - a * a * D * s2
    return dict(S=S, D=D, A=A, tt=-(1 - 2 * r / S), tp=-2 * a * r * s2 / S, pp=A * s2 / S, alpha=np.sqrt(S * D / A), omega=2 * a * r / A)

def circular(r, a):
    """energy, angular momentum and angular speed of a prograde circular orbit in the equatorial plane (Bardeen, Press & Teukolsky 1972)"""
    q = np.sqrt(1 - 3 / r + 2 * a / r ** 1.5)
    return (1 - 2 / r + a / r ** 1.5) / q, np.sqrt(r) * (1 - 2 * a / r ** 1.5 + a * a / r ** 2) / q, 1 / (r ** 1.5 + a)

# ---- Kerr-Schild ----
def ks_r(x, y, z, a):
    b = x * x + y * y + z * z - a * a
    return np.sqrt((b + np.sqrt(b * b + 4 * a * a * z * z)) / 2)
def hamiltonian(X, P, a):
    x, y, z = X; r = ks_r(x, y, z, a); f = 2 * r ** 3 / (r ** 4 + a * a * z * z); q = r * r + a * a
    l = -P[0] + (r * x + a * y) / q * P[1] + (r * y - a * x) / q * P[2] + z / r * P[3]        # l^mu p_mu with the ingoing principal null vector
    return .5 * (-P[0] ** 2 + P[1] ** 2 + P[2] ** 2 + P[3] ** 2 - f * l * l)
def velocity(X, P, a):
    x, y, z = X; r = ks_r(x, y, z, a); f = 2 * r ** 3 / (r ** 4 + a * a * z * z); q = r * r + a * a
    lx, ly, lz = (r * x + a * y) / q, (r * y - a * x) / q, z / r; k = f * (-P[0] + lx * P[1] + ly * P[2] + lz * P[3])
    return np.array([-P[0] + k, P[1] - k * lx, P[2] - k * ly, P[3] - k * lz])
def force(X, P, a):
    """-dH/dx by hand: H = (p.p - f k^2) / 2 with k = l.p"""
    x, y, z = X; E, px, py, pz = -P[0], P[1], P[2], P[3]; r = ks_r(x, y, z, a); a2 = a * a; q = r * r + a2; z2 = z * z; w = r ** 4 + a2 * z2; f = 2 * r ** 3 / w
    n, m = r * x + a * y, r * y - a * x; k = E + (n * px + m * py) / q + z * pz / r
    rx, ry, rz = x * r ** 3 / w, y * r ** 3 / w, z * r * q / w                               # gradient of r
    fr = 6 * r * r / w - 8 * r ** 6 / w ** 2; kr = (x * px + y * py) / q - 2 * r * (n * px + m * py) / q ** 2 - z * pz / r ** 2
    g = k * k * fr / 2 + f * k * kr; fk = f * k
    return np.array([g * rx + fk * (r * px - a * py) / q, g * ry + fk * (a * px + r * py) / q, g * rz + fk * pz / r - k * k * 2 * r ** 3 * a2 * z / w ** 2])
def force_check(X, P, a, e=1e-30):
    """the same by complex-step differentiation of the Hamiltonian, exact to rounding; the tests compare the two"""
    out = []
    for i in range(3): Y = X.astype(complex); Y[i] += 1j * e; out.append(-hamiltonian(Y, P, a).imag / e)
    return np.array(out)
def rhs(y, a):
    v = velocity(y[1:4], y[4:8], a); g = force(y[1:4], y[4:8], a)
    return np.concatenate([v, np.zeros_like(v[:1]), g])
def rk4(y, h, a):
    k1 = rhs(y, a); k2 = rhs(y + h / 2 * k1, a); k3 = rhs(y + h / 2 * k2, a); k4 = rhs(y + h * k3, a)
    return y + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4)

def dphi(r, a):   # phi_KS - phi_BL, as a function of radius
    if a == 0: return 0 * r
    p, m = 1 + np.sqrt(1 - a * a), 1 - np.sqrt(1 - a * a); return a / (p - m) * np.log((r - p) / (r - m))
def to_ks(r, th, ph, pr, pth, E, L, a):
    """Boyer-Lindquist position and momentum -> Kerr-Schild state (t, x, y, z, p_t, p_x, p_y, p_z)"""
    D = r * r - 2 * r + a * a; f = ph + dphi(r, a); s, c = np.sin(th), np.cos(th); cf, sf = np.cos(f), np.sin(f)
    x = s * (r * cf - a * sf); y = s * (r * sf + a * cf); z = r * c
    prk = pr + (2 * r * E - a * L) / D                                                      # p_r at fixed Kerr-Schild time and angle
    J = np.array([[s * cf, s * sf, c], [c * (r * cf - a * sf), c * (r * sf + a * cf), -r * s], [-y, x, 0 * x]])
    p = np.linalg.solve(np.moveaxis(J, -1, 0), np.stack([prk, pth, L], -1)[..., None])[..., 0].T
    return np.concatenate([np.stack([0 * r, x, y, z, -E]), p])
def bl(y, a):
    """radius, polar cosine and Boyer-Lindquist azimuth of a Kerr-Schild state"""
    r = ks_r(y[1], y[2], y[3], a); f = np.arctan2(y[2], y[1]) - np.arctan2(a, r); return r, y[3] / r, f - dphi(np.maximum(r, horizon(a) + 1e-12), a)
def carter(y, a, mu=0):
    r, c, _ = bl(y, a); s = np.sqrt(1 - c * c); x, yy = y[1], y[2]; f = np.arctan2(yy, x) - np.arctan2(a, r); E = -y[4]; L = x * y[6] - yy * y[5]
    pth = y[5] * c * (r * np.cos(f) - a * np.sin(f)) + y[6] * c * (r * np.sin(f) + a * np.cos(f)) - y[7] * r * s
    return pth ** 2 + c * c * (a * a * (mu - E * E) + L * L / s ** 2)

def camera_ray(rc, thc, d, a):
    """d = (radial, polar, azimuthal) unit look direction of a zero-angular-momentum observer. Returns impact parameters (lambda, eta) and a Kerr-Schild state.
    Kerr is unchanged by flipping t and phi together, so the ray is followed forwards with its radial and polar momentum reversed; azimuths of the real ray are minus those traced."""
    m = metric(rc, thc, a); n = -np.asarray(d); w = np.sqrt(m["pp"]); E = m["alpha"] + m["omega"] * w * n[2]; L = w * n[2]
    pr = np.sqrt(m["S"] / m["D"]) * n[0]; pth = np.sqrt(m["S"]) * n[1]; lam = L / E; c, s = np.cos(thc), np.sin(thc)
    eta = (pth / E) ** 2 - a * a * c * c + lam ** 2 * c * c / s ** 2; o = np.ones_like(lam)
    return lam, eta, to_ks(rc * o, thc * o, 0 * o, -pr / E, -pth / E, o, lam, a)
def trace(y, a, eps=.02, far=1e5, steps=3000, inner=1.0005, want=3):
    """RK4 with a step tied to the distance from the hole. Returns final state, fate (1 escaped, -1 captured) and the first equatorial crossings [(r, phi)]."""
    n = y.shape[1]; fate = np.zeros(n, int); hits = np.full((want, 2, n), np.nan); count = np.zeros(n, int); rp = horizon(a)
    for _ in range(steps):
        live = np.flatnonzero(fate == 0)
        if not len(live): break
        q = y[:, live]; r = ks_r(*q[1:4], a); v = np.abs(q[4:8]).max(0); h = eps * (r - .5 * rp) / np.maximum(v, .7)
        w = rk4(q, h, a); cross = np.flatnonzero((q[3] * w[3] < 0))
        if len(cross):
            c = live[cross]; ok = count[c] < want; c = c[ok]; k = cross[ok]; f = q[3, k] / (q[3, k] - w[3, k])
            for _ in range(5): m = rk4(q[:, k], f * h[k], a); f = f - m[3] / (velocity(m[1:4], m[4:8], a)[3] * h[k])      # Newton on the step length: the crossing is itself an integrated state
            R, _, F = bl(m, a); good = R > rp * 1.0001; hits[count[c[good]], 0, c[good]] = R[good]; hits[count[c[good]], 1, c[good]] = F[good]; count[c] += 1
        y[:, live] = w; R = ks_r(*w[1:4], a); fate[live] = np.where(R > far, 1, np.where(R < rp * inner, -1, 0))
    return y, fate, hits

# ---- known results ----
def shadow_curve(a, thc, n=400):
    """Bardeen's analytic shadow outline for a far observer: (alpha, beta)"""
    if a < 1e-6: t = np.linspace(0, np.pi, n); return np.sqrt(27) * np.cos(t), np.sqrt(27) * np.sin(t)
    b2 = lambda r: (lambda l, e: e + a * a * np.cos(thc) ** 2 - l ** 2 / np.tan(thc) ** 2)(*critical(r, a)); g = np.linspace(photon_orbit(a, 1), photon_orbit(a, -1), 2001); mid = g[np.argmax(b2(g))]; ends = []
    for o in (g[0], g[-1]):
        i = mid
        for _ in range(60): m = (o + i) / 2; o, i = (m, i) if b2(m) < 0 else (o, m)
        ends.append(i)
    r = ends[0] + (ends[1] - ends[0]) * (1 - np.cos(np.linspace(0, np.pi, 20001))) / 2; return -critical(r, a)[0] / np.sin(thc), np.sqrt(np.maximum(b2(r), 0) * (np.arange(20001) % 20000 > 0))
def critical(r, a):
    D = r * r - 2 * r + a * a; lam = a + r / a * (r - 2 * D / (r - 1)); eta = r ** 3 / a ** 2 * (4 * D / (r - 1) ** 2 - r); return lam, eta

def page_thorne(r, a):
    """Disc flux shape of Page & Thorne (1974), by direct numerical integration of their equation 12 (the page uses the closed form)."""
    r = np.atleast_1d(np.asarray(r, float)); ri = isco(a); out = []
    for R in r:
        if R <= ri: out.append(0.); continue
        s = np.linspace(np.sqrt(ri), np.sqrt(R), 20001); x = s * s; E, L, W = circular(x, a); dL = np.gradient(L, s, edge_order=2)
        y = (E - W * L) * dL; I = np.sum((y[1:] + y[:-1]) / 2 * np.diff(s)); e, l, w = circular(R, a); dW = -1.5 * np.sqrt(R) * w * w
        out.append(-dW / (e - w * l) ** 2 * I / R)
    return np.array(out)
