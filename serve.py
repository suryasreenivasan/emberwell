"""Run Emberwell on this computer: python serve.py, then open http://127.0.0.1:8870"""
import sys, time; sys.path.insert(0, "dev")
from edge import serve
s = serve(int(sys.argv[1]) if len(sys.argv) > 1 else 8870); print(f"Emberwell is at http://127.0.0.1:{s.server_address[1]}  (Ctrl+C stops it)", flush=True)
try:
    while True: time.sleep(1)
except KeyboardInterrupt: pass
