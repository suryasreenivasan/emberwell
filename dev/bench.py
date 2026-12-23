"""python dev/bench.py [levels, e.g. 0 1 2] : real frame times of the live page at 1366x768 for each quality level, standing still and while turning. Run it with nothing else busy."""
import sys; from edge import Page
sys.stdout.reconfigure(encoding="utf-8")
with Page("index.html", size=(1366, 768), limit=90) as p:
    p.wait("window.EMBER&&EMBER.ready", 80); print(p.js("(()=>{const g=EMBER.view.gl;return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})()")); p.js("EMBER.noauto=1;EMBER.go(-1)")
    for lv in [int(x) for x in sys.argv[1:]] or range(5):
        print(p.js(f"""(async()=>{{const q=document.getElementById('quality'),V=EMBER.view,c=document.getElementById('view');q.value={lv};q.onchange();await new Promise(r=>setTimeout(r,900));
          const run=turn=>new Promise(done=>{{const f=[];let l=0,e=0;const g=t=>{{const n=performance.now();if(l)f.push(n-l);else e=n+4500;l=n;if(turn)c.dispatchEvent(new WheelEvent('wheel',{{deltaY:f.length%2?3:-3,cancelable:true}}));if(n<e)requestAnimationFrame(g);else{{f.sort((a,b)=>a-b);done(`${{f[f.length>>1].toFixed(0)}} ms (slowest 5%: ${{f[f.length*.95|0].toFixed(0)}} ms, ${{f.length}} frames)`)}}}};requestAnimationFrame(g)}});
          const still=await run(false),turn=await run(true);return `${{EMBER.LEVELS[{lv}].name}} | ${{V.count().toLocaleString('en-GB')}} particles | ${{V.size.join(' x ')}} | still camera ${{still}} | moving camera ${{turn}}`}})()"""), flush=True)
    print("\n".join(p.logs) or "no console messages")
