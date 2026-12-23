"""Uses the real page like a visitor.   python dev/play.py [desktop|phone] [tour|controls|save]"""
import sys, time; from checks import *; from edge import Page
def visit(phone, part):
    n = "phone" if phone else "desktop"; size = (390, 844) if phone else (1366, 768)
    with Page("index.html", size=size, mobile=phone, limit=180) as p:
        p.js("window.addEventListener('unhandledrejection',e=>console.error(e.reason))"); p.wait("window.EMBER&&EMBER.ready", 80); g = lambda i: p.js(f"document.getElementById('{i}').textContent"); click = lambda i: p.js(f"document.getElementById('{i}').click()"); p.js("EMBER.noauto=1;EMBER.samples=2;0")
        if part == "tour":
            C.check(f"{n}: opens with the tour", g("t-n") == "1 of 10", g("t-h")); C.check(f"{n}: nothing sticks out sideways", p.js("document.documentElement.scrollWidth<=innerWidth"))
            heads = []
            for _ in range(9): click("t-f"); p.wait("!EMBER.view.busy", 5); time.sleep(.5); heads.append(g("t-h")); [p.js(f"document.querySelectorAll('#t-a button')[{k}]?.click()") for k in ((0,) if len(heads) < 9 else ())]; time.sleep(.35)
            C.check(f"{n}: all ten stops open, with their buttons", len(set(heads)) == 9 and not p.logs, str(p.logs)[:200]); click("t-f"); C.check(f"{n}: the last stop closes the tour", p.js("document.getElementById('tour').hidden"))
        elif part == "controls":
            p.js("EMBER.go(-1)")
            a = p.js("EMBER.view.p.spin"); x, y = size[0] * .6, size[1] * .3
            for t, dx in (("mousePressed", 0), ("mouseMoved", 60), ("mouseReleased", 60)): p.cmd("Input.dispatchMouseEvent", type=t, x=x + dx, y=y + dx / 3, button="left", buttons=1, clickCount=1)
            b = p.js("EMBER.view.p.dist"); p.cmd("Input.dispatchMouseEvent", type="mouseWheel", x=x, y=y, deltaX=0, deltaY=-120); C.check(f"{n}: dragging turns the view and the wheel zooms", p.js("EMBER.view.p.spin") != a and p.js("EMBER.view.p.dist") < b)
            click("b-panel")
            for v in (0, .998, .6): p.js(f"(()=>{{const s=document.getElementById('s-spin');s.value={v};s.oninput()}})()"); p.wait(f"Math.abs(EMBER.view.p.a-{v})<.003", 30)
            C.check(f"{n}: the spin slider rebuilds the hole", "4.2" not in g("stats") and "last stable orbit 3.83" in g("stats") or p.js("new Promise(r=>setTimeout(()=>r(document.getElementById('stats').textContent),600))").count("3.83") == 1, g("stats").replace("\n", " "))
            for k in ("lensing", "doppler", "gravity", "particles", "gas", "stars", "rings", "trueC"): p.js(f"document.getElementById('w-{k}').click();EMBER.view.frame();document.getElementById('w-{k}').click()")
            ends = [p.js(f"(document.querySelectorAll('#tries button')[{k}].click(),document.getElementById('fate').textContent)") for k in range(4)]; C.check(f"{n}: launched light and matter report what happened", all("Closest" in e for e in ends) and "fell in" in ends[3], " / ".join(ends))
            lv = [p.js(f"(()=>{{const q=document.getElementById('quality');q.value={i};q.onchange();return EMBER.view.count()}})()") for i in range(5)]; time.sleep(1); C.check(f"{n}: each quality level draws the number it says", lv == [320000, 640000, 1300000, 2600000, 5200000], str(lv))
        else:
            p.js("EMBER.go(-1)")
            p.js("(()=>{const q=document.getElementById('quality');q.value=0;q.onchange();URL.createObjectURL=(o=>b=>{EMBER.png=b;return o(b)})(URL.createObjectURL.bind(URL));HTMLAnchorElement.prototype.click=function(){}})()"); click("b-save"); p.wait("!!EMBER.png", 60); C.check(f"{n}: a still sharpens with all 5.2 million particles and saves", p.js("EMBER.png.size") > 50000, f"{p.js('EMBER.png.size') // 1000} kB picture")
        errs = [l for l in p.logs if "favicon" not in l]; C.check(f"{n}: no console errors", not errs and p.js("EMBER.errors.length+EMBER.view.gl.getError()") == 0, str(errs)[:400])
D = [a for a in sys.argv[1:] if a in ("desktop", "phone")] or ["desktop", "phone"]; T = [a for a in sys.argv[1:] if a in ("tour", "controls", "save")] or ["tour", "controls", "save"]; C = Checks("play " + " ".join(D + T))
for d in D:
    for t in T: visit(d == "phone", t)
C.done()
