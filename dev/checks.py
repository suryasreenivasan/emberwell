"""Shared by the tests: prints one line per check and exits with an error if any failed."""
import sys, numpy as np
sys.stdout.reconfigure(encoding="utf-8"); np.seterr(invalid="ignore", divide="ignore")
class Checks:
    def __init__(s, name): s.name, s.bad, s.n = name, 0, 0
    def check(s, name, ok, note=""): s.n += 1; s.bad += not ok; print("ok  " if ok else "FAIL", name, "|", note, flush=True)
    def near(s, name, x, y, tol, unit=""): e = float(np.max(np.abs(np.asarray(x) - np.asarray(y)))); s.check(name, e <= tol, f"largest difference {e:.1e}{unit}, allowed {tol:.0e}")
    def done(s): print(f"PART {s.name}: {s.n} checks, {s.bad} failed"); sys.exit(bool(s.bad))
