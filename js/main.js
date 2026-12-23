import { View, LEVELS, FULL } from './render.js';
import { isco, horizon, circular, photonOrbit } from './kerr.js';
import { launch, toScreen, ribbon, drawMap, at } from './path.js';
import { STOPS, ABOUT } from './tour.js';
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(max-width: 760px), (pointer: coarse)').matches, num = n => n.toLocaleString('en-GB');
let view; const fail = m => { $('load').textContent = m; document.body.classList.add('loading'); };
try { view = new View($('view')); } catch (e) { fail(e.message); throw e; }
const P = view.p; let playing = true, speed = 6, clock = 0, auto = true, paths = [], side = false, moved = -1e9, last = performance.now(), frames = [], still = null, fence = null, saveWhenDone = false, stop = -1, ease = null, wanted = P.a, busy = false, blocked = 9, mapOn = false, lastLines = '';
view.level = phone ? 0 : 1; const E = window.EMBER = { view, ready: false, LEVELS, get paths() { return paths; }, get playing() { return playing; }, errors: [], times: { script: Math.round(performance.now()) } };

// ---- the orbit library is rebuilt in the background whenever the spin changes ----
const worker = new Worker(new URL('./orbits.js', import.meta.url), { type: 'module' });
worker.onerror = e => fail('The orbits could not be worked out: ' + (e.message || 'the worker did not start') + '.');
worker.onmessage = e => { busy = false; E.times.orbits ??= Math.round(performance.now()); P.a = e.data.a; view.setLibrary(e.data); if (wanted !== P.a) ask(); solveAgain(); touch(); if (E.onlib) E.onlib(); };
function ask() { if (!busy) { busy = true; worker.postMessage({ a: wanted }); } }
function setSpin(a) { wanted = Math.min(.998, Math.max(0, a)); ask(); }
ask(); view.warm();

function touch(move) { const t = performance.now(); if (move) moved = t; view.dirty = true; endStill(); }
function endStill() { if (still) { still.return(); still = null; } if (!/saved/.test($('still').textContent)) $('still').textContent = ''; fence = null; E.sharp = 0; idle = performance.now(); }
let idle = performance.now();

// ---- controls ----
const sliders = {
  spin: { t: 'Spin', min: 0, max: .998, step: .002, get: () => wanted, set: setSpin, f: v => v.toFixed(3) + (v >= .997 ? ' (near the limit)' : '') },
  incl: { t: 'Viewing angle', min: 3, max: 87, step: .5, get: () => P.incl, set: v => { P.incl = v; touch(true); }, f: v => v < 20 ? v.toFixed(0) + '° from above' : v.toFixed(0) + '°' },
  temp: { t: 'Disk temperature', min: Math.log(2500), max: Math.log(40000), step: .01, get: () => Math.log(P.temp), set: v => { P.temp = Math.exp(v); touch(); }, f: v => num(Math.round(Math.exp(v) / 100) * 100) + ' K' },
  dist: { t: 'Distance', min: Math.log(9), max: Math.log(140), step: .01, get: () => Math.log(P.dist), set: v => { P.dist = Math.exp(v); touch(true); }, f: v => Math.exp(v).toFixed(0) + ' GM/c²' },
  speed: { t: 'Time speed', min: 0, max: 30, step: .5, get: () => speed, set: v => { speed = v; }, f: v => v ? '×' + v : 'stopped' },
  exp: { t: 'Exposure', min: -3, max: 3, step: .1, get: () => Math.log2(P.exposure), set: v => { P.exposure = 2 ** v; touch(); }, f: v => (v > 0 ? '+' : '') + v.toFixed(1) } };
const outs = []; function slider(box, id, s) { const l = document.createElement('label'), o = document.createElement('output'), i = document.createElement('input'); l.append(s.t, o, i); Object.assign(i, { type: 'range', min: s.min, max: s.max, step: s.step, id: 's-' + id }); const show = () => { if (document.activeElement !== i || +i.value !== s.get()) i.value = s.get(); o.textContent = s.f(+s.get()); }; i.oninput = () => { ease = null; s.set(+i.value); o.textContent = s.f(+i.value); }; show(); outs.push(show); $(box).append(l); }
for (const k in sliders) slider('sliders', k, sliders[k]);
const DUST = .42, GAS = .72; P.gas = GAS; P.dust = DUST; P.turb = 4.2; let trueC = false;
const switches = {
  lensing: ['Light bending', v => { P.lensing = v; solveAgain(); }], doppler: ['Beaming and Doppler colour', v => { P.doppler = v; }], gravity: ['Reddening by gravity', v => { P.gravity = v; }], particles: ['Particles', v => { P.dust = v ? DUST : 0; }], gas: ['Smooth gas', v => { P.gas = v ? GAS : 0; P.opaque = v ? 1.5 : 0; }], stars: ['Stars', v => { P.sky = v; }], rings: ['Marker lines', v => { P.rings = v ? .7 : 0; }, 0], trueC: ['True contrast', v => { P.ease = v ? 1 : .42; trueC = !!v; }, 0] };
for (const k in switches) { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.id = 'w-' + k; i.checked = switches[k][2] !== 0; i.onchange = () => { switches[k][1](+i.checked); touch(); }; l.append(i, switches[k][0]); $('switches').append(l); }
function flip(k, v) { const i = $('w-' + k); i.checked = v ?? !i.checked; i.onchange(); return i.checked; }
const aim = { kind: 'photon', r: 14, aim: 20, tilt: 0, speed: .5 }, aims = { r: { t: 'Start distance', min: 3, max: 30, step: .1, f: v => v.toFixed(1) }, aim: { t: 'Aim', min: -180, max: 180, step: .5, f: v => Math.abs(v) < 1 ? 'straight in' : Math.abs(v) > 179 ? 'straight out' : Math.abs(v).toFixed(1) + '° ' + (v > 0 ? 'with the spin' : 'against the spin') }, tilt: { t: 'Tilt out of the disk', min: 0, max: 90, step: 1, f: v => v + '°' }, speed: { t: 'Speed (matter only)', min: 0, max: .99, step: .005, f: v => Math.round(v * 100) + '% of light' } };
for (const k in aims) slider('aim', 'aim-' + k, { ...aims[k], get: () => aim[k], set: v => { aim[k] = v; } });
const setKind = k => { aim.kind = k; for (const b of $('kind').children) b.setAttribute('aria-pressed', b.dataset.k === k); }; for (const b of $('kind').children) b.onclick = () => setKind(b.dataset.k);
function say(p) { const n = Math.abs(p.turns), way = p.turns >= 0 ? 'with the spin' : 'against the spin', t = n < .1 ? 'barely turning' : `after going ${n.toFixed(1)} times round, ${way}`; $('fate').textContent = `${p.kind === 'photon' ? 'The light' : 'The particle'} ${p.end === 'fell in' ? 'fell in' : p.end === 'escaped' ? 'got away' : 'is still in orbit'}, ${t}. Closest: ${p.near.toFixed(2)} GM/c².`; }
function fire(o, keep) { if (!keep) paths = []; const p = launch({ a: P.a, phi: .9, ...o }); p.born = clock; paths.push(p); if (paths.length > 8) paths.shift(); showMap(true); endStill(); return p; }
function showMap(v) { mapOn = v; $('map').hidden = !v; }
$('launch').onclick = () => say(fire({ ...aim, phi: P.spin + 1.2 }, true)); $('clear').onclick = () => { paths = []; view.lines = []; $('fate').textContent = ''; showMap(false); touch(); };
const TRIES = [['Nearly trapped light', () => { setKind('photon'); aim.r = 14; aim.tilt = 0; aim.aim = grazing(P.a, 14); }], ['Loop-the-loop orbit', () => { setKind('matter'); aim.r = 14; aim.tilt = 0; aim.aim = 90; aim.speed = whirl(P.a, 14); }], ['Over the pole', () => { setKind('matter'); aim.r = 9; aim.tilt = 80; aim.aim = 90; aim.speed = .37; }], ['Drop straight in', () => { setKind('matter'); aim.r = 12; aim.tilt = 0; aim.aim = 0; aim.speed = 0; }]];
for (const [t, f] of TRIES) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { f(); outs.forEach(o => o()); $('launch').click(); }; $('tries').append(b); }
const halve = (lo, hi, inside) => { for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; inside(m) ? lo = m : hi = m; } return [lo, hi]; };
function grazing(a, r) { return halve(0, 89, m => launch({ kind: 'photon', a, r, aim: m, phi: 0 }).end === 'fell in')[1] + 2e-5; }
function whirl(a, r) { return halve(.02, .3, v => launch({ kind: 'matter', a, r, aim: 90, speed: v, phi: 0, tmax: 700 }).end === 'fell in')[1] + 3e-5; }
E.grazing = grazing; E.whirl = whirl; E.fire = fire;

for (const [i, l] of [['auto', 'Automatic'], ...LEVELS.map((l, i) => [i, `${l.name}: ${num(4000 * l.per)} particles`])]) { const o = document.createElement('option'); o.value = i; o.textContent = l; $('quality').append(o); }
$('quality').onchange = () => { const v = $('quality').value; auto = v === 'auto'; if (!auto) setLevel(+v); frames = []; blocked = 9; }; $('qnote').textContent = `Every particle counted is moved and drawn in every frame. When paused, the picture sharpens with all ${num(FULL)}.`;
function setLevel(l) { view.level = Math.max(0, Math.min(LEVELS.length - 1, l)); frames = []; fit(); touch(); }
function fit() { const c = $('view'), w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2), k = Math.min(d, Math.sqrt(LEVELS[view.level].px / (w * h))); view.resize(Math.max(16, Math.round(w * k)), Math.max(16, Math.round(h * k))); }
new ResizeObserver(() => { fit(); touch(); }).observe($('view'));

const canvas = $('view'), ptr = new Map(); let gap = 0;
canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; ease = null; };
canvas.onpointermove = e => { const q = ptr.get(e.pointerId); if (!q) return; if (ptr.size === 1) turn((e.clientX - q[0]) * .006, (e.clientY - q[1]) * -.22); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 2) { const [a, b] = [...ptr.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(gap / g); gap = g; } };
canvas.onpointerup = canvas.onpointercancel = e => { ptr.delete(e.pointerId); gap = 0; };
const turn = (x, y) => { P.spin = (P.spin - x) % (2 * Math.PI); P.incl = Math.min(87, Math.max(3, P.incl + y)); touch(true); }, zoom = k => { P.dist = Math.min(140, Math.max(9, P.dist * k)); touch(true); };
canvas.addEventListener('wheel', e => { e.preventDefault(); ease = null; zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0016)); }, { passive: false });
addEventListener('keydown', e => { if (e.target.closest?.('input,select,textarea,dialog,summary') || e.ctrlKey || e.metaKey || e.altKey) return; const k = { ArrowLeft: () => turn(-.08, 0), ArrowRight: () => turn(.08, 0), ArrowUp: () => turn(0, -2), ArrowDown: () => turn(0, 2), '+': () => zoom(.93), '=': () => zoom(.93), '-': () => zoom(1.07), Escape: () => stop >= 0 ? go(-1) : panel(false) }[e.key]; if (k) { ease = null; k(); e.preventDefault(); } else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { play(!playing); e.preventDefault(); } });
function play(v) { playing = v; $('b-play').textContent = v ? 'Pause' : 'Play'; $('b-play').setAttribute('aria-label', $('b-play').textContent); endStill(); if (!v) touch(); }
function panel(v) { if (v) go(-1, true); $('panel').hidden = !v; document.body.classList.toggle('panel', v); outs.forEach(o => o()); }
$('b-play').onclick = () => play(!playing); $('b-panel').onclick = () => panel($('panel').hidden); $('p-x').onclick = () => panel(false); $('b-tour').onclick = () => stop < 0 ? go(0) : go(-1); $('t-x').onclick = () => go(-1); $('t-f').onclick = () => go(stop + 1 >= STOPS.length ? -1 : stop + 1); $('t-p').onclick = () => go(stop - 1);
$('mapv').onclick = () => { side = !side; $('mapv').textContent = side ? 'From the side' : 'From above'; };
const about = v => { $('a-b').innerHTML || ($('a-b').innerHTML = ABOUT); v ? $('about').showModal() : $('about').close(); }; $('open-about').onclick = e => { e.preventDefault(); about(true); }; $('a-x').onclick = () => about(false);
$('b-save').onclick = () => { if (E.sharp >= 24) return save(); saveWhenDone = playing ? 'resume' : 'yes'; if (playing) play(false); idle = -1e9; moved = -1e9; };
function save() { view.finish(view.fbo.sumA.t[0], null, 1); canvas.toBlob(b => { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = `emberwell-spin-${P.a.toFixed(3)}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); E.saved = b.size; $('still').textContent = 'Picture saved'; }); }

// ---- the tour ----
function lines(k) {
  const a = P.a; if (k === 'fan') { paths = []; const R = 26; for (const [i, b] of [-9, -7.4, -6.6, 0, 3.2, 4.4, 7].entries()) { const y = b, x = -Math.sqrt(R * R - y * y), phi = Math.atan2(y, x); fire({ kind: 'photon', r: R, phi, aim: -Math.asin(b / R) * 180 / Math.PI, far: 34, color: [1.5, 1.1 + i * .05, .4] }, true); } }
  if (k === 'ring') fire({ kind: 'photon', r: 14, aim: grazing(a, 14), phi: 2.2, far: 24 }); if (k === 'drop' || k === 'drop0') fire({ kind: 'matter', r: 9, aim: 0, speed: 0, phi: .7 }); if (k === 'isco') fire({ kind: 'matter', r: isco(a) * 1.0005, aim: 90, speed: (() => { const r = isco(a), c = circular(r, a), D = r * r - 2 * r + a * a, A = (r * r + a * a) ** 2 - a * a * D, w = Math.sqrt(A) / r, g = (c.E - 2 * a * r / A * c.L) / (r * Math.sqrt(D / A)); return c.L / w / g * .9985; })(), phi: .4, steps: 12000 });
}
const ACT = { again: () => lines(STOPS[stop].lines), lensing: () => flip('lensing'), doppler: () => flip('doppler'), gravity: () => flip('gravity'), spin: () => setSpin(wanted > .1 ? 0 : .9), panel: () => panel(true), about: () => about(true), drop0: () => { const z = wanted > .1 ? 0 : .95; then(z, () => lines('drop')); const b = [...$('t-a').children].at(-1); b.textContent = z ? 'Drop it with no spin' : 'Drop it with spin'; }, a0: () => then(0, () => lines('isco')), a998: () => then(.998, () => lines('isco')) };
function then(a, f) { if (P.a === a && !busy) return f(); setSpin(a); E.onlib = () => { if (P.a === a) { E.onlib = null; f(); } }; }
function go(i, quiet) {
  const was = stop; stop = i; $('tour').hidden = i < 0; document.body.classList.toggle('tour', i >= 0); E.onlib = null; if (i < 0 && was < 0) return;
  for (const k of ['lensing', 'doppler', 'gravity', 'particles', 'gas', 'stars']) if (!$('w-' + k).checked) flip(k, true); P.dust = DUST; P.gas = GAS; if (paths.length) { paths = []; view.lines = []; } showMap(false); flip('rings', false);
  if (i < 0) { if (!quiet) $('b-tour').focus(); return touch(); } if (!$('panel').hidden) { $('panel').hidden = true; document.body.classList.remove('panel'); }
  const s = STOPS[i]; $('t-n').textContent = `${i + 1} of ${STOPS.length}`; $('t-h').textContent = s.t; $('t-b').innerHTML = s.b; $('t-e').innerHTML = s.e; $('t-d').open = false; $('t-p').disabled = !i; $('t-f').textContent = i === STOPS.length - 1 ? 'Finish' : 'Next'; $('t-a').innerHTML = s.clocks ? '<div class="clocks"><div>Far away<b id="c1">0.0</b></div><div>Inner edge of the disk<b id="c2">0.0</b></div></div>' : ''; $('tour').scrollTop = 0; tick0 = clock;
  for (const [t, k] of s.act || []) { const b = document.createElement('button'); b.textContent = t; b.onclick = ACT[k]; $('t-a').append(b); }
  if (s.rings) { $('w-rings').checked = true; P.rings = s.rings; } P.temp = s.set.temp || 5200; speed = s.speed; if (!playing) play(true); then(s.set.a, () => s.lines && stop === i && lines(s.lines));
  ease = { from: { incl: P.incl, dist: P.dist, dust: P.dust, gas: P.gas }, to: { incl: s.set.incl, dist: s.set.dist, dust: s.set.dust ?? DUST, gas: s.set.gas ?? GAS }, t: 0 };
}
let tick0 = 0; E.go = go;

// ---- launched paths on the bent screen: solved a few points at a time ----
function solveAgain() { for (const p of paths) { p.next = 0; p.screen = []; } }
function solve(ms) {
  if (!view.cam || !paths.length) return; const key = [P.a, P.incl, P.dist, P.spin, P.lensing].join(); if (key !== lastLines) { lastLines = key; solveAgain(); } const end = performance.now() + ms, c = Math.cos(-P.spin), s = Math.sin(-P.spin);
  for (const p of paths) { const step = p.step || (p.step = Math.max(1, Math.ceil(p.pts.length / 260))); while (p.next * step < p.pts.length) { if (performance.now() > end) return; const q = p.pts[p.next * step], g = p.screen[p.next - 1]; p.screen.push(toScreen(view.cam, [q[0] * c - q[1] * s, q[0] * s + q[1] * c, q[2]], g, !!P.lensing)); p.next++; } }
}
function layLines() { view.lines.forEach(l => l.buf && view.gl.deleteBuffer(l.buf)); view.lines = []; if (!view.wh) return; for (const p of paths) { const i = at(p, clock - p.born)[0]; view.lines.push({ color: p.color, data: ribbon(p, view.tan, view.wh, Math.floor(i / p.step), Math.max(.8, view.wh[1] / 620)) }); } }

// ---- every frame ----
function smooth(t) { return t * t * (3 - 2 * t); }
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000), raw = now - last; last = now;
  if (!view.lib || !view.warm()) return; if (!E.ready) { E.ready = true; E.times.ready = Math.round(performance.now()); document.body.classList.remove('loading'); fit(); if (!location.hash.includes('quiet') && !E.quiet) go(0); }
  if (ease) { ease.t = Math.min(1, ease.t + (calm ? 1 : dt / 1.6)); const k = smooth(ease.t); for (const n in ease.to) P[n] = ease.from[n] + (ease.to[n] - ease.from[n]) * k; if (ease.from.incl !== ease.to.incl || ease.from.dist !== ease.to.dist) touch(ease.t < 1); else endStill(); if (ease.t >= 1) ease = null; }
  if (playing && !E.hold) { P.time += dt * speed; clock += dt * speed; if (P.time > 16000) P.time -= 15800; }
  const moving = now - moved < 220; solve(moving ? 5 : 12);
  if (!playing && !moving && !ease && now - idle > 350 && !busy && paths.every(p => p.next * p.step >= p.pts.length)) { layLines(); refine(); overlay(now); return; }
  view.setPart(moving ? .62 : 1); layLines(); try { view.frame(); } catch (e) { E.errors.push(e.message); fail(e.message); throw e; }
  if (raw < 900) frames.push(raw); if (frames.length > 40) frames.shift(); if (auto && !E.noauto) adapt(now); overlay(now);
}
let changed = 0; const mean = () => { const s = [...frames].sort((a, b) => a - b); return s[s.length >> 1] || 0; };
function adapt(now) { if (frames.length < 24 || now - changed < 1500) return; const m = mean(), l = view.level; if (m > 44 && l > 0) { blocked = l; changed = now; setLevel(l - 1); } else if (m < 19 && l + 1 < blocked && l < LEVELS.length - 1) { changed = now; setLevel(l + 1); } }
function refine() {                                                             // hand the graphics chip one small job at a time and wait for it, so the page never freezes
  const gl = view.gl; if (fence) { const s = gl.clientWaitSync(fence, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(fence); fence = null; }
  if (!still && !E.sharp) { still = view.still(E.samples || 48); } if (!still) return; const t = performance.now(); let r; do r = still.next(); while (!r.done && performance.now() - t < 2 && Math.random() < .5);
  if (r.done) { still = null; E.sharp = E.samples || 48; $('still').textContent = 'Sharp: all 5,200,000 particles'; if (saveWhenDone) { save(); if (saveWhenDone === 'resume') play(true); saveWhenDone = false; } return; } E.sharp = 0; $('still').textContent = `Sharpening ${Math.round(100 * r.value / (E.samples || 48))}%`; fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
}
let shown = 0; function overlay(now) {
  if (mapOn && (now - shown > 90 || !playing)) drawMap($('mapc'), P.a, paths, clock, side, side ? 10 : Math.max(6, Math.min(17, Math.max(...paths.map(p => p.pts[0][5] * 1.06), 0))));
  if (now - shown < 250) return; shown = now; outs.forEach(o => o()); const n = playing || !still && !E.sharp ? view.count() : FULL, m = mean(); $('stats').textContent = `${num(n)} particles${playing && m ? ` · ${Math.round(1000 / m)} frames a second` : ''}\nHorizon ${horizon(P.a).toFixed(2)} · last stable orbit ${isco(P.a).toFixed(2)} GM/c²`; $('mapk').textContent = side ? 'Pink: ergosphere' : 'Pink: ergosphere. Blue: last stable orbit. Yellow: light orbit.';
  if ($('c1')) { const t = clock - tick0, r = isco(P.a), k = Math.sqrt(1 - 3 / r + 2 * P.a / r ** 1.5) / (1 + P.a / r ** 1.5); $('c1').textContent = t.toFixed(1); $('c2').textContent = (t * k).toFixed(1); }
}
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics chip stopped responding. Reload the page to start again.'); }); requestAnimationFrame(loop);
