"""python dev/test.py        every check: known results, the page's physics, the graphics chip, and the page used like a visitor (about ten minutes on a small laptop)
   python dev/test.py quick  only the physics checks that need no graphics chip"""
import os, subprocess, sys, time
sys.stdout.reconfigure(encoding="utf-8"); here = os.path.dirname(os.path.abspath(__file__)); todo = [["known.py", "basics"], ["page.py", "launch"], ["known.py", "shadow"], ["page.py", "light"], ["page.py", "matter", "0", "0.9"], ["page.py", "matter", "0.998"]] + ([] if "quick" in sys.argv else [["gpu.py", "0"], ["gpu.py", "0.9"], ["gpu.py", "0.998"], ["play.py", "desktop", "tour"], ["play.py", "phone", "tour"], ["play.py", "desktop", "controls"], ["play.py", "phone", "controls"], ["play.py", "desktop", "save"], ["play.py", "phone", "save"]])
live, bad, n = [], [], 0; t = time.time(); env = {**os.environ, "PYTHONUTF8": "1", "OPENBLAS_NUM_THREADS": "1", "OMP_NUM_THREADS": "1"}
while todo or live:                                                            # two at a time, so a small laptop keeps up
    while todo and len(live) < 2: a = todo.pop(0); live.append((a, subprocess.Popen([sys.executable, os.path.join(here, a[0]), *a[1:]], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", env=env)))
    for a, q in list(live):
        try: out, _ = q.communicate(timeout=.3)
        except subprocess.TimeoutExpired: continue
        live.remove((a, q)); print(f"--- {' '.join(a)} ({time.time() - t:.0f} s)\n{out}", flush=True); n += out.count("\nok ") + out.startswith("ok ") + out.count("FAIL"); bad += [l for l in out.splitlines() if l.startswith("FAIL")] + ([f"{' '.join(a)} did not finish"] if q.returncode and "FAIL" not in out else [])
print("\n".join(bad)); print(f"{n} checks in {time.time() - t:.0f} s: " + ("EVERYTHING PASSES" if not bad else f"{len(bad)} FAILED")); sys.exit(bool(bad))
