"""The double-precision reference against textbook results. Needs only numpy.   python dev/known.py [basics] [shadow]   (no argument runs both)"""
import sys; from checks import *; from reference import *
which = sys.argv[1:] or ['basics', 'shadow']; C = Checks(' '.join(which)); check, near = C.check, C.near
if 'basics' in which:
    spins = [0, .3, .5, .7, .9, .95, .998]
    g = lambda r, a: metric(r, np.pi / 2, a)
    for nm, f, want in [("horizon", horizon, [2, 1.43589, 1.06321]), ("innermost stable orbit", isco, [6, 2.32088, 1.23697]), ("light orbit, with the spin", photon_orbit, [3, 1.55785, 1.07391])]:
        print("    ", nm, " ".join(f"a={a}: {f(a):.4f}" for a in spins)); near(f"{nm}: closed form against textbook values at a = 0, 0.9, 0.998", [f(a) for a in (0, .9, .998)], want, 2e-5)
    # the same radii again, straight from the metric with no closed form
    def root(f, lo, hi):
        s = f(lo) > 0
        for _ in range(80): m = (lo + hi) / 2; lo, hi = (m, hi) if (f(m) > 0) == s else (lo, m)
        return lo
    def omega_metric(r, a, h=1e-4):
        d = {k: (g(r - 2 * h, a)[k] - 8 * g(r - h, a)[k] + 8 * g(r + h, a)[k] - g(r + 2 * h, a)[k]) / (12 * h) for k in ("tt", "tp", "pp")}; return (-d["tp"] + np.sqrt(d["tp"] ** 2 - d["tt"] * d["pp"])) / d["pp"]
    def norm(r, a): m, w = g(r, a), omega_metric(r, a); return -(m["tt"] + 2 * w * m["tp"] + w * w * m["pp"])
    def energy(r, a): m, w = g(r, a), omega_metric(r, a); return -(m["tt"] + w * m["tp"]) / np.sqrt(norm(r, a))
    near("ergosphere at the equator is where standing still becomes light-like (r = 2)", [root(lambda r: -g(r, a)["tt"], 1.5, 5) for a in spins], [2] * 7, 1e-9)
    near("light orbit found from the metric alone", [root(lambda r: norm(r, a), horizon(a) + .004 if a < .99 else 1.068, 6) for a in spins], [photon_orbit(a) for a in spins], 1e-7)
    near("innermost stable orbit found as the lowest-energy circle", [root(lambda r: energy(r + 1e-3, a) - energy(r - 1e-3, a), photon_orbit(a) * 1.05, 20) for a in spins], [isco(a) for a in spins], 1e-4)
    near("energy released by falling to the last orbit (5.72%, 15.58%, 32.1%)", [1 - circular(isco(a), a)[0] for a in (0, .9, .998)], [.05719, .1558, .3209], 2e-4)
    rng = np.random.default_rng(3); X = rng.normal(size=(3, 200)) * 5; K = rng.normal(size=(4, 200)); near("forces in the reference match complex-step derivatives of the Hamiltonian", force(X, K, .9), force_check(X, K, .9), 1e-12)
    # conservation along light paths
    q = rng.uniform(-.25, .25, (2, 40)); m = 1 / np.sqrt(1 + (q ** 2).sum(0)); d = np.array([-m, -q[1] * m, q[0] * m]); lam, eta, y = camera_ray(30., 1.2, d, .9); y0 = y.copy(); y1, f, _ = trace(y, .9, eps=.04, far=300.); k = f == 1
    near("light: stays light-like all the way (H = 0)", hamiltonian(y1[1:4, k], y1[4:8, k], .9), 0, 2e-7); near("light: angular momentum conserved", (y1[1] * y1[6] - y1[2] * y1[5])[k], lam[k], 1e-6); near("light: Carter constant conserved (values up to %.0f)" % eta.max(), carter(y1, .9)[k], eta[k], 5e-5)
    # weak-field bending, and no spin against the one-line Schwarzschild orbit equation
    def bend(b, a, s=1):
        r = 1e6; th = np.pi / 2; b = np.atleast_1d(np.asarray(b, float)); o = np.ones_like(b); D = r * r - 2 * r + a * a; R = (r * r + a * a - a * s * b) ** 2 - D * (s * b - a) ** 2
        y = to_ks(r * o, th * o, 0 * o, -np.sqrt(R) / D, 0 * o, o, s * b, a); v0 = velocity(y[1:4], y[4:8], a)[1:]; y1, _, _ = trace(y, a, eps=.03, far=1e6, steps=5000); v1 = velocity(y1[1:4], y1[4:8], a)[1:]
        return np.arccos(np.clip((v0 * v1).sum(0) / np.linalg.norm(v0, axis=0) / np.linalg.norm(v1, axis=0), -1, 1))
    b = np.array([100., 300., 1000.]); w = 4 / b + 15 * np.pi / 4 / b ** 2; e = bend(b, 0.); check("light bending far out follows 4/b + 15π/4b²", np.max(np.abs(e / w - 1)) < 1.5e-3, " ".join(f"b={x:.0f}: {y:.6f} rad, formula {z:.6f}" for x, y, z in zip(b, e, w)))
    def schw(b):
        u, v, p, h = 0., 1 / b, 0., 1e-3; F = lambda u, v: (v, 3 * u * u - u)
        while True:
            k1 = F(u, v); k2 = F(u + h / 2 * k1[0], v + h / 2 * k1[1]); k3 = F(u + h / 2 * k2[0], v + h / 2 * k2[1]); k4 = F(u + h * k3[0], v + h * k3[1]); U = u + h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); V = v + h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
            if U < 0: return p + h * u / (u - U) - np.pi
            u, v, p = U, V, p + h
    near("no spin: strong bending (up to 1.8 rad) equals the Schwarzschild orbit equation", bend([6., 7., 10., 20.], 0.), [schw(x) for x in (6., 7., 10., 20.)], 5e-5, " rad")
    s = bend([20.], .9, 1)[0], bend([20.], .9, -1)[0]; check("spin: light going against the spin bends more", s[1] > s[0], f"{s[0]:.4f} with, {s[1]:.4f} against")
if 'shadow' in which:
    # shadow outline: bisect for the capture edge with the reference and compare with Bardeen's curve
    for a, i in ((0., 80), (.9, 80), (.998, 60)):
        th = np.radians(i); R = 2000.; A, B = shadow_curve(a, th); ang = np.radians([0, 40, 90, 140, 180]); c = (A.min() + A.max()) / 2; P = np.arctan2(B, A - c); o = np.argsort(P); want = np.interp(ang, P[o], np.hypot(A - c, B)[o]); lo, hi = want * .97, want * 1.03
        for _ in range(9):
            r = (lo + hi) / 2; x, y = (c + r * np.cos(ang)) / R, r * np.sin(ang) / R; n = 1 / np.sqrt(1 + x * x + y * y); _, _, Y = camera_ray(R, th, np.array([-n, -y * n, x * n]), a); _, f, _ = trace(Y, a, eps=.05, far=2100., inner=photon_orbit(a) / horizon(a) * .99999); lo, hi = np.where(f <= 0, r, lo), np.where(f >= 0, r, hi)          # a ray still circling after 3,000 steps is sitting on the edge itself
        # light from outside that gets below the smallest circular light orbit can never turn back, so it counts as captured there
        near(f"shadow edge a={a}, seen from {i}°, against Bardeen's formula", (lo + hi) / 2 / want, 1, 2.5e-3, " of its radius")
C.done()
