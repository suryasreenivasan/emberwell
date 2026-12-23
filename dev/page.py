"""The page's own double-precision code (js/kerr.js, js/orbits.js) against the independent reference.   python dev/page.py [light] [launch] [matter] [spins for matter]"""
import json, sys; from checks import *; from edge import Page; from reference import *
wrap = lambda x: abs((np.asarray(x) + np.pi) % (2 * np.pi) - np.pi); W = sys.argv[1:] or ["light", "launch", "matter"]; C = Checks("page " + " ".join(W))
with Page("dev/blank.html", gpu=False, limit=240) as p:
    p.wait("window.ready", 60)
    if "light" in W:
        for f, ref in (("horizon", horizon), ("isco", isco), ("photonOrbit", photon_orbit)): sp = [0, .2, .5, .9, .998]; C.near(f"{f} for five spins", p.js(f"{sp}.map(a=>K.{f}(a))"), [ref(a) for a in sp], 1e-12)
        for a in (.0, .9, .998):
            r = isco(a) * np.array([1.05, 1.4, 3, 10]); x = np.array(p.js(f"{r.tolist()}.map(r=>K.flux(r,{a}))")) / page_thorne(r, a); C.near(f"disk heat (closed form) follows the Page-Thorne integral, a={a}", x / x[1], 1, 3e-4)
        rng = np.random.default_rng(7)
        for a, inc, rc in ((.0, 80, 30.), (.9, 80, 48.), (.998, 60, 20.)):
            s = 7.5 / rc; q = rng.uniform(-s, s, (2, 30)); th = np.radians(inc); m = 1 / np.sqrt(1 + (q ** 2).sum(0)); _, _, y = camera_ray(rc, th, np.array([-m, -q[1] * m, q[0] * m]), a); y, f, h = trace(y, a, eps=.04)
            j = p.js(f"(()=>{{const c=K.lookFrom({rc},{th},{a});return {json.dumps(q.T.tolist())}.map(v=>{{const t=K.traceRay(c,...v);return [t.fate,t.hits,t.dir]}})}})()"); C.check(f"a={a}: the same rays escape and fall in", all(f == [v[0] for v in j]), f"{(f > 0).sum()} escape, {(f < 0).sum()} fall in")
            e = [[abs(v[1][n][0] - h[n, 0, i]), wrap(v[1][n][1] + h[n, 1, i])] for i, v in enumerate(j) for n in range(2) if len(v[1]) > n and 1.01 * horizon(a) < h[n, 0, i] < 60]; C.near(f"a={a}: {len(e)} disk crossings land in the same place (radius, azimuth)", np.max(e, 0), 0, 5e-3)
            r, c, F = bl(y, a); z = np.sqrt(1 - c * c); V = np.array([z * np.cos(-F), z * np.sin(-F), c]).T; k = f > 0; C.near(f"a={a}: escaping rays point at the same stars", np.array([v[2] for v in j])[k], V[k], 5e-4)
    if "launch" in W or "matter" in W:
        # launched paths and disk particles: matter
        o = p.js("""(()=>{const out=[];for(const [a,r,c,d,v] of [[.9,10,.3,[-.3,.2,.9],.35],[.998,6,0,[-.5,.4,.75],.45],[.5,14,-.2,[.2,-.6,.7],.25],[0,9,.1,[0,.3,.9],.36],[.95,9,0,[-1,0,0],0]]){const n=Math.hypot(...d),s=K.start(r,c,0,d.map(x=>x/n),v,a),s0={a,r,c,E:s.E,L:s.L,Q:s.Q,pr:-s.y[1]/(1-2/r+a*a/(r*r)),pth:-s.y[7]/Math.sqrt(1-c*c)};let i=0;while(i++<400&&s.y[0]<.9/K.horizon(a)&&s.y[9]<300)K.step(s.y,.02/K.rate(s.y,s),s);out.push([s0,1/s.y[0],s.y[4],K.phiOf(s.y),s.y[9],s.y[10],K.errors(s)])}return out})()""")
        def fly(s, tend, a, eps=.02):       # reference integration of many massive particles at once, each until its own Boyer-Lindquist time tend
            g = lambda k: np.array([float(v[k]) for v in s]); y = to_ks(g("r"), np.arccos(g("c")), 0 * g("r"), g("pr"), g("pth"), g("E"), g("L"), a); rp = horizon(a); rm = 2 - rp; tend = np.asarray(tend, float); r0 = g("r")
            lag = lambda r: 2 * (rp * np.log(abs(r - rp)) - rm * np.log(abs(r - rm))) / (rp - rm); T = lambda y, k: y[0] - lag(ks_r(*y[1:4], a)) + lag(r0[k]); live = np.arange(len(r0)); hs = np.zeros(len(r0))
            for _ in range(8000):
                if not len(live): break
                q = y[:, live]; R = ks_r(*q[1:4], a); h = eps * np.minimum(R, 6 * np.maximum(R - rp, .01));      # small steps by the horizon, where Boyer-Lindquist time runs away
                w = rk4(q, h, a); over = ~(T(w, live) < tend[live]); hs[live[over]] = h[over]; y[:, live[~over]] = w[:, ~over]; live = live[~over]
            k = np.arange(len(r0)); lo = 0 * hs; hi = hs.copy()
            for _ in range(30): m = (lo + hi) / 2; over = ~(T(rk4(y, m, a), k) < tend); lo, hi = np.where(over, lo, m), np.where(over, m, hi)
            y = rk4(y, lo, a); r, c, f = bl(y, a); return r, c, f, hamiltonian(y[1:4], y[4:8], a)
        for s, r, c, f, t, tau, e in (o if "launch" in W else []):
            R, Z, F, H = [v[0] for v in fly([s], [t], s["a"], .04)]; d = max(abs(R - r), abs(Z - c), float(wrap(F - f - (0)))); C.check(f"a={s['a']}: launched particle after t={t:.0f} is where the reference puts it", d < 1e-4, f"r={r:.4f}, off by {d:.1e}; energy, L and Q drift {max(e.values()):.1e}; time-like: H={H:.9f} (exact -0.5)")
        for a in [float(x) for x in W if x[0].isdigit()] or (0, .9, .998):
            if "matter" not in W: break
            o = p.js(f"""(()=>{{const b=O.build({a},true),S=O.SAMPLES,out=[],r0=i=>O.isco;window.B=b;for(const i of [3,40,200,900,2000,3500,3850,3990]){{const k=127,w=b.row.slice(i*8,i*8+8),q=j=>Array.from(b.orbit.slice((i*S+j)*4,(i*S+j)*4+4));out.push([Array.from(w),q(0),q(k),b.starts[i]])}}return [out,b.worst,b.orbit.every(Number.isFinite)&&b.row.every(Number.isFinite),b.strays]}})()"""); C.check(f"a={a}: all 4,000 disk orbits are finite and keep their constants", o[2] and o[1] < 1e-5 and o[3] == 0, f"worst drift {o[1]:.1e}, {o[3]} disk orbits fell in"); worst = 0
            S = [v[3] for v in o[0]]
            R, Z, F, _ = fly(S, [v['T'] for v in S], a, .01 if a > .99 else .03)     # orbits by the horizon of a fast hole magnify small errors, so the reference needs finer steps there
            for i, (w, q0, q1, _) in enumerate(o[0]): e = [abs(R[i] - q1[0]) / R[i], abs(Z[i] - q1[1]), float(wrap(F[i] - (q1[2] + w[1] * w[3] * 127)))]; worst = max(worst, *(e[:2] if w[7] > .5 else e))
            C.check(f"a={a}: six disk orbits and two plunges, whole life, against the reference", worst < 2e-3, f"largest relative miss {worst:.1e}" + ("" if worst < 2e-3 else f" r: {(R - [v[2][0] for v in o[0]]).round(5).tolist()} azimuth: {[round(float(wrap(F[i] - (v[2][2] + v[0][1] * v[0][3] * 127))), 5) for i, v in enumerate(o[0])]}"))
    C.check("no console errors", not [l for l in p.logs if l.startswith("error")], str(p.logs)[:200])
C.done()
