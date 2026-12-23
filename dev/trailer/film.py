"""Makes the trailer from the real page, one frame at a time. Needs ffmpeg and Pillow; run music.py first (it needs numpy).
   python dev/trailer/film.py stills 0,2.5,11   those moments on one sheet, in dev/out
   python dev/trailer/film.py full              every frame straight into ffmpeg, writes docs/trailer.mp4 and docs/trailer.jpg"""
import base64, io, pathlib, subprocess, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent)); from edge import Page
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT / "dev/out"; OUT.mkdir(exist_ok=True); mode = sys.argv[1]; t0 = time.time()
with Page("index.html", size=(1366, 768), limit=2400 if mode == "full" else 170) as p:
    p.wait("window.EMBER&&EMBER.ready", 80); p.js("EMBER.noauto=1;document.head.insertAdjacentHTML('beforeend','<style>.shoot #view,.shoot #top,.shoot #dock,.shoot #map{visibility:hidden}.shoot,html:has(.shoot){background:transparent!important}</style>');0"); shots = []
    want = [round(float(x) * 30) for x in sys.argv[2].split(",")] if mode == "stills" else None
    if not want or any(480 <= i < 570 for i in want):
        for stop in (1, 5, 8):                                                 # the tour's own cards, photographed from the page
            p.js(f"EMBER.go({stop});document.body.classList.add('shoot');0"); time.sleep(.5); r = p.js("(()=>{const r=document.getElementById('tour').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()"); p.cmd("Emulation.setDefaultBackgroundColorOverride", color=dict(r=0, g=0, b=0, a=0))
            q = p.cmd("Page.captureScreenshot", format="png", clip=dict(x=r[0], y=r[1], width=r[2], height=r[3], scale=2)); shots.append(q.get("result", q)["data"])
        p.js("document.body.classList.remove('shoot');0"); p.cmd("Emulation.setDefaultBackgroundColorOverride")
    print(p.js((ROOT / "dev/trailer/film.js").read_text("utf8")), f"{time.time()-t0:.0f}s", flush=True)
    for s in shots: p.js(f"FILM.card('{s}')")
    def spin(i):
        a = p.js(f"FILM.need({i})")
        if abs(p.js("EMBER.view.lib.a") - a) > .001: p.js(f"(()=>{{const s=document.getElementById('s-spin');s.value={a};s.oninput()}})()"); p.wait(f"Math.abs(EMBER.view.lib.a-{a})<.001", 60)
    def frame(i): spin(i); return base64.b64decode(p.js(f"FILM.frame({i})"))
    if want:
        ims = [Image.open(io.BytesIO(frame(i))) for i in want]; cols = min(3, len(ims)); w = 1860 // cols; h = w * 9 // 16; S = Image.new("RGB", (cols * w, -(-len(ims) // cols) * h))
        for k, im in enumerate(ims): S.paste(im.resize((w - 4, h - 4), Image.LANCZOS), (k % cols * w, k // cols * h))
        S.save(OUT / "sheet.jpg", quality=88)
    else:
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", "30", "-i", "-", "-i", str(OUT / "mix.wav"), "-c:v", "libx264", "-preset", "slow", "-threads", "3", "-crf", "23", "-aq-mode", "3", "-maxrate", "4600k", "-bufsize", "9000k",
            "-vf", "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(ROOT / "docs/trailer.mp4")], stdin=subprocess.PIPE)
        for i in range(p.js("FILM.n")):
            b = frame(i); ff.stdin.write(b)
            if i == 0: Image.open(io.BytesIO(b)).save(ROOT / "docs/trailer.jpg", quality=88)
            if i % 30 == 0: print(i, f"{time.time()-t0:.0f}s", flush=True)
        ff.stdin.close(); print("ffmpeg", ff.wait())
    print("context lost" if p.js("EMBER.view.gl.isContextLost()") else "ok", p.js("EMBER.view.gl.getError()"), [l[:300] for l in p.logs][:6], f"{time.time()-t0:.0f}s")
