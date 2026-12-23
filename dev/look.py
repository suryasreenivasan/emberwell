"""python dev/look.py '[["name", {"js": "code to run first", "wait": 2, "size": [1366, 768], "mobile": false}], ...]' : opens the real page and saves pictures in dev/out"""
import json, sys, time
from edge import Page
def ready(p, n=80): p.wait("window.EMBER&&EMBER.ready", n)
if __name__ == "__main__":
    jobs = json.loads(sys.argv[1]); o = jobs[0][1]; t = time.time()
    with Page("index.html" + o.get("hash", ""), size=o.get("size", [1366, 768]), mobile=o.get("mobile", False), limit=o.get("limit", 105)) as p:
        ready(p); print("ready after", round(time.time() - t, 1), flush=True)
        for name, o in jobs:
            p.js(o.get("js", "1"))
            if o.get("until"): p.wait(o["until"], o.get("limit", 60))
            time.sleep(o.get("wait", 2)); p.shot(f"dev/out/{name}.jpg"); print(name, p.js("document.getElementById('stats').textContent"), "|", p.js("document.getElementById('still').textContent"), round(time.time() - t, 1), flush=True)
        print(p.js("JSON.stringify([EMBER.errors,EMBER.view.gl.getError(),EMBER.view.lib.worst])"), p.logs)
