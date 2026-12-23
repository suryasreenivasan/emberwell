// The trailer, one frame at a time, drawn by the page's own code with all 5.2 million particles in every frame.
// Evaluated in the page by film.py. FILM.frame(i) returns frame i as a JPEG. FILM.need(i) names the spin that must be loaded first.
(async () => {
  const { launch, toScreen, ribbon } = await import('/js/path.js'), FPS = 30, W = 1920, H = 1080, v = EMBER.view, P = v.p, clamp = x => x < 0 ? 0 : x > 1 ? 1 : x, out = x => 1 - (1 - clamp(x)) ** 3, soft = x => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
  EMBER.go(-1); window.requestAnimationFrame = () => 0; await new Promise(r => setTimeout(r, 300)); v.level = 4; v.part = 1; v.resize(W, H); v.lines = [];
  // at: second it starts. time: seconds of hole time per second. cam: k from 0 to 1 through the shot.
  const base = { a: .9, incl: 80, dist: 48, temp: 5200, ease: .42, exposure: .85, dust: .42, gas: .72, lensing: 1, rings: 0, spin: 0 };
  const SHOTS = [
    { at: 0, time: 9, cam: k => ({ dist: mix(60, 38, soft(k)), incl: mix(81, 79, k) }), text: [.6, 3.8, 'Every ray of light here', 'follows Einstein’s equations'] },
    { at: 4, time: 9, cam: (k, t) => ({ dist: 44, incl: 82, lensing: t < 5.5 ? 0 : 1 }), text: [4.2, 5.4, 'If light went straight'], more: [5.6, 6.9, 'Now let gravity bend it'] },
    { at: 7, time: 9, cam: () => ({ dist: 40, incl: 60, dust: .3, gas: .5 }), rays: true, text: [7.2, 9.9, 'Launch light and watch it curve'] },
    { at: 10, time: 5, cam: k => ({ dist: mix(20, 15, soft(k)), incl: mix(70, 66, k), spin: mix(0, -.25, k), dust: .6, gas: .5, exposure: .62 }), text: [10.2, 12.9, '5.2 million particles,', 'each on a real orbit'] },
    { at: 13, time: 9, a: 0, cam: () => ({ incl: 78, dist: 44, exposure: .75 }), tag: 'No spin' }, { at: 14, time: 9, a: .9, cam: () => ({ incl: 78, dist: 44 }), tag: 'Fast spin' }, { at: 15, time: 9, a: .998, cam: () => ({ incl: 78, dist: 44 }), tag: 'Near the limit' },
    { at: 16, time: 7, cam: k => ({ dist: mix(46, 42, k), incl: 76 }), cards: true, text: [16.2, 18.9, 'A guided tour,', 'equations included'] },
    { at: 19, time: 5, cam: k => ({ dist: mix(56, 62, k), incl: 80 }), end: true }];
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), gl = v.canvas, serif = 'Georgia,"Iowan Old Style",serif', cards = [];
  const shotAt = i => { let k = SHOTS.length - 1; while (SHOTS[k].at * FPS > i) k--; return k; };
  const timeAt = i => { let s = 300; for (const [k, S] of SHOTS.entries()) { const e = k + 1 < SHOTS.length ? SHOTS[k + 1].at : 22; s += S.time * (Math.min(i / FPS, e) - S.at); if (i / FPS <= e) break; } return s; };
  let rays = null; const makeRays = () => {
    rays = [-9.5, -7, -4.6, -2.6, 3.4, 5.5, 7.4, 9.5].map(y => { const x = -20, r = Math.hypot(x, y), p = launch({ kind: 'photon', a: P.a, r, z: 0, phi: Math.atan2(y, x), aim: Math.asin(-y / r) * 180 / Math.PI, tilt: 0, far: 30 }); p.screen = []; let q = null; p.step = Math.max(1, Math.ceil(p.pts.length / 260)); for (let j = 0; j < p.pts.length; j += p.step) p.screen.push(q = toScreen(v.cam, p.pts[j], q, true)); return p; }); };
  const words = (lines, y, size, a, dy = 0, x = W / 2, align = 'center') => { g.save(); g.globalAlpha = a; g.textAlign = align; g.font = `${size}px ${serif}`; g.fillStyle = '#f8f0e4'; g.shadowColor = '#000'; g.shadowBlur = 28; lines.forEach((s, i) => { for (let q = 0; q < 2; q++) g.fillText(s, x, y + dy + i * size * 1.18); }); g.restore(); };
  window.FILM = { n: 22 * FPS, at: SHOTS.map(s => s.at), need: i => SHOTS[shotAt(i)].a ?? .9, card: async b => { const m = new Image(); m.src = 'data:image/png;base64,' + b; await m.decode(); cards.push(m); }, notes: [],
    frame(i, samples = i >= 300 && i < 390 ? 5 : 2) {
      const t = i / FPS, S = SHOTS[shotAt(i)], n = SHOTS[shotAt(i) + 1]?.at ?? 22; Object.assign(P, base, S.cam((t - S.at) / (n - S.at), t), { a: v.lib.a, time: timeAt(i), shutter: S.time / FPS * .5 }); v.lines = [];
      if (S.rays) { v.prepare(); if (!rays) makeRays(); const u = (t - S.at - .15) * 21; v.lines = rays.map(p => { let j = 0; while (j < p.screen.length - 1 && p.pts[j * p.step][3] < u) j++; return { color: [1.9, 1.5, .55], data: ribbon(p, v.tan, v.wh, j, 2.6) }; }); }
      for (const _ of v.still(samples)); v.lines.forEach(l => l.buf && v.gl.deleteBuffer(l.buf)); g.globalAlpha = 1; g.drawImage(gl, 0, 0, W, H);
      const age = i - S.at * FPS; if (age < 5 && (S.tag || S.at === 10)) { g.fillStyle = `rgba(255,205,150,${.3 * (1 - age / 5) ** 2})`; g.fillRect(0, 0, W, H); } if (t >= 5.5 && t < 5.7) { g.fillStyle = `rgba(255,225,190,${.4 * (1 - (t - 5.5) / .2) ** 2})`; g.fillRect(0, 0, W, H); }
      for (const T of [S.text, S.more]) if (T && t >= T[0] && t < T[1]) { const [a, b, ...L] = T, o = out((t - a) / .3) * clamp((b - t) / .2), x = S.cards ? 1330 : W / 2; const s = g.createLinearGradient(0, 380, 0, 0); s.addColorStop(0, '#0000'); s.addColorStop(1, '#000b'); g.globalAlpha = o; g.fillStyle = s; g.fillRect(0, 0, W, 380); g.globalAlpha = 1; words(L, S.cards ? 180 : L.length > 1 ? 130 : 165, 82, o, (1 - out((t - a) / .3)) * 16, x); }
      if (S.tag) { words(['Change the spin'], 165, 82, out((t - 13) / .25)); words([S.tag], 985, 66, out(age / 6)); }
      if (S.cards && cards.length) { const k = Math.min(cards.length - 1, Math.floor(t - S.at)), m = cards[k], q = out((t - S.at - k) / .3), h = Math.min(900, m.height), w = m.width * h / m.height; g.save(); g.globalAlpha = q; g.shadowColor = '#000'; g.shadowBlur = 40; g.drawImage(m, 90, (H - h) / 2 + (1 - q) * 50, w, h); g.restore(); }
      if (S.end) { const c = clamp((t - 19) / .5); g.fillStyle = `rgba(0,0,0,${.55 * c})`; g.fillRect(0, 0, W, H); words(['Emberwell'], 500, 190, out((t - 19.1) / .4), (1 - out((t - 19.1) / .4)) * 24); words(['Free in your browser'], 632, 62, out((t - 19.35) / .4)); g.save(); g.globalAlpha = out((t - 19.55) / .4); g.textAlign = 'center'; g.shadowColor = '#000'; g.shadowBlur = 20; g.fillStyle = '#ffb566'; g.font = '600 46px "Segoe UI",sans-serif'; g.fillText('suryasreenivasan.github.io/emberwell', W / 2, 736); g.restore(); if (t > 21.6) { g.fillStyle = `rgba(0,0,0,${clamp((t - 21.6) / .37)})`; g.fillRect(0, 0, W, H); } }
      return cv.toDataURL('image/jpeg', .94).split(',')[1];
    } };
  return 'film ready';
})()
