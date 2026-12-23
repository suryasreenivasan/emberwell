import * as S from './shaders.js';
import { lookFrom, edge, horizon, isco, photonOrbit, blackbody, flux, fluxPeak } from './kerr.js';
import { ROWS, SAMPLES, FALLING, R_OUT, T0, DISK } from './orbits.js';
// Quality levels. "per" is the number of particles on each of the 4,000 orbits; every one of them is moved and drawn on every frame.
export const LEVELS = [
  { name: 'Phone', per: 80, px: 4.5e5, grid: [256, 160], step: .2 }, { name: 'Low', per: 160, px: 7e5, grid: [512, 256], step: .2 }, { name: 'Medium', per: 325, px: 1.05e6, grid: [512, 256], step: .16 },
  { name: 'High', per: 650, px: 1.3e6, grid: [512, 256], step: .16 }, { name: 'Full', per: 1300, px: 1.3e6, grid: [512, 256], step: .16 }];
export const FULL = ROWS * 1300;                                               // 5,200,000
const INV = [1024, 384];

// The camera's iris. The heat slider sets the hottest place, and a faster hole has its hottest place closer in, so the rest of the disk would go dark. Exposure follows the light at r = 12, so it stays about as bright as at a = 0.9.
let last = [-1, 1]; const glow = a => flux(12, a) / fluxPeak(a).f; export function iris(a) { if (Math.abs(a - last[0]) > .001) last = [a, Math.min(3, (glow(.9) / glow(a)) ** .42)]; return last[1]; }
export class View {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); this.canvas = canvas;
    if (!gl) throw new Error('This page needs WebGL 2, which this browser does not offer.');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This page needs floating-point drawing, which this graphics chip does not offer.');
    this.linear = !!gl.getExtension('OES_texture_float_linear'); this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.progs = {}; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); this.fbo = {}; this.size = [0, 0];
    this.p = { a: .9, incl: 80, dist: 48, fov: 30, spin: 0, temp: 5200, ease: .42, exposure: .85, bloom: .07, lensing: 1, doppler: 1, gravity: 1, gas: .55, dust: .55, opaque: 1.5, turb: 3.2, sky: 1, rings: 0, time: 200, shutter: 0 };
    this.level = 2; this.part = 1; this.dirty = true; this.lines = [];
    const bb = blackbody(); this.bb = bb; this.tBB = this.tex(512, 1, gl.RGBA32F, bb); this.tEdge = this.tex(256, 1, gl.RGBA32F, null);
    this.tOrbit = this.tex(SAMPLES, ROWS, gl.RGBA32F, null); this.tRow = this.tex(2, ROWS, gl.RGBA32F, null); this.tDisk = this.tex(DISK, 2, gl.RGBA32F, null);
    const n = this.target(512, 512, [gl.RGBA8]); this.draw('noise', n, {}); this.tNoise = n.t[0]; gl.bindTexture(gl.TEXTURE_2D, this.tNoise); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    const m = this.target(1024, 512, [gl.RGBA8], true); this.milky = m;
    this.inv = [0, 1].map(() => this.target(...INV, [this.linear ? gl.RGBA32F : gl.RGBA16F, gl.RGBA16F], true)); for (const i of this.inv) for (const t of i.t) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); }
  }
  // ---- small WebGL helpers ----
  tex(w, h, f, data, smooth) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, f === gl.RGBA8 ? 10 : 1, f, w, h); const m = smooth ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (data) this.put(t, w, h, data); return t;
  }
  put(t, w, h, data) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, data); }
  target(w, h, formats, smooth) {
    const gl = this.gl, f = gl.createFramebuffer(), t = formats.map(k => this.tex(w, h, k, null, smooth)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.map((x, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('This graphics chip cannot draw to the texture formats this page needs.'); return { f, t, w, h };
  }
  drop(o) { if (o) { o.t.forEach(t => this.gl.deleteTexture(t)); this.gl.deleteFramebuffer(o.f); } }
  compile(name) {
    const gl = this.gl, [v, f] = { dust: [S.dustV, S.dustF], inverse: [S.inverseV, S.inverseF], line: [S.lineV, S.lineF] }[name] || [S.full, S[name]], p = gl.createProgram();
    for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p['s' + k] = h; }
    gl.linkProgram(p); return p;
  }
  prog(name) {
    if (this.progs[name]) return this.progs[name]; const gl = this.gl, p = this.pre?.[name] || this.compile(name); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + (gl.getShaderInfoLog(p['s' + gl.VERTEX_SHADER]) || gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) || gl.getProgramInfoLog(p)));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } return this.progs[name] = { p, u };
  }
  use(name, target, uni) {
    const gl = this.gl, { p, u } = this.prog(name); gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); const w = target ? target.vw || target.w : this.canvas.width, h = target ? target.vh || target.h : this.canvas.height; gl.viewport(0, 0, w, h); let n = 0;
    for (const k in u) { const [l, t] = u[k], v = uni[k] ?? this.base?.[k]; if (v === undefined) throw new Error(`${name} needs ${k}`); if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, n++); } else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.INT) gl.uniform1i(l, v); else if (t === gl.INT_VEC2) gl.uniform2iv(l, v); }
  }
  draw(name, target, uni) { this.use(name, target, uni); this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }

  setLibrary(d) { this.lib = { a: d.a, worst: d.worst, disk: d.disk }; this.put(this.tOrbit, SAMPLES, ROWS, d.orbit); this.put(this.tRow, 2, ROWS, d.row); this.put(this.tDisk, DISK, 2, d.disk.table); this.dirty = true; }
  // start compiling every program at once, so the browser can do them side by side; true when all are ready
  warm() {
    const gl = this.gl, x = gl.getExtension('KHR_parallel_shader_compile'), all = ['milky', 'lightMap', 'gridMap', 'inverse', 'stars', 'gas', 'dust', 'down', 'up', 'finish'];
    if (!this.pre) { this.pre = {}; for (const n of all) if (!this.progs[n]) this.pre[n] = this.compile(n); }
    return !x || all.every(n => this.progs[n] || gl.getProgramParameter(this.pre[n], x.COMPLETION_STATUS_KHR));
  }
  resize(w, h) {
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    if (this.size[0] === w && this.size[1] === h) return; const gl = this.gl; this.size = [w, h]; for (const k of ['map', 'sky', 'scene', 'sumA', 'sumB']) { this.drop(this.fbo[k]); this.fbo[k] = null; } (this.blooms || []).forEach(b => this.drop(b));
    this.fbo.map = this.target(w, h, [gl.RGBA32F, gl.RGBA32F, gl.RGBA32F]); this.fbo.sky = this.target(w, h, [gl.RGBA16F]); this.fbo.scene = this.target(w, h, [gl.RGBA16F], true);
    this.blooms = []; for (let i = 0, a = w >> 1, b = h >> 1; i < 7 && Math.min(a, b) > 3; i++, a >>= 1, b >>= 1) this.blooms.push(this.target(a, b, [gl.RGBA16F], true)); this.dirty = true;
  }
  setPart(k) { if (this.part === k) return; this.part = k; this.dirty = true; }
  // with fewer particles each one stands for more light and looks coarser, so the smooth gas carries more of it
  get share() { return this.full ? 1 : (LEVELS[this.level].per / 1300) ** .4; }
  // numbers every shader needs
  prepare(jit = [0, 0], step) {
    const p = this.p, a = p.lensing ? p.a : 0, M = p.lensing ? 1 : 0, th = p.incl * Math.PI / 180, L = LEVELS[this.level], [W, H] = this.size, w = Math.max(8, Math.round(W * this.part)), h = Math.max(8, Math.round(H * this.part)); let cam = lookFrom(p.dist, th, a);
    if (!M) cam = { ...cam, S: p.dist ** 2, D: p.dist ** 2, alpha: 1, omega: 0, w: p.dist * cam.s }; this.cam = cam; const rp = horizon(p.a), narrow = Math.min(1, W / H / 1.15), ty = Math.tan(p.fov * Math.PI / 360) / narrow, tx = ty * W / H; this.tan = [tx, ty]; this.wh = [w, h];
    for (const k of ['map', 'sky', 'scene']) { this.fbo[k].vw = w; this.fbo[k].vh = h; }
    const lnY = T => { const x = Math.min(Math.max(Math.log(T / 300) / 6.50229, 0), 1) * 511, i = Math.min(x | 0, 510); return this.bb[i * 4 + 3] + (x - i) * (this.bb[i * 4 + 7] - this.bb[i * 4 + 3]); };
    this.base = { uA: a, uM: M, uRc: p.dist, uC: cam.c, uS: cam.s, uAlpha: cam.alpha, uOmega: cam.omega, uW: cam.w, uSig: cam.S, uDel: cam.D, uRp: rp, uR: R_OUT * 1.15, uTan: [tx, ty], uJit: jit, uSize: [w, h], uStep: step || L.step, uIsco: isco(p.a), uPh: photonOrbit(p.a),
      tEdge: this.tEdge, tDisk: this.tDisk, tBB: this.tBB, tNoise: this.tNoise, tOrbit: this.tOrbit, tRow: this.tRow, uTime: p.time, uTemp: p.temp, uEase: p.ease, uPeakY: lnY(p.temp), uDoppler: p.doppler, uGravity: p.gravity, uT0: T0, uTurb: p.turb, uFlat: M ? 0 : 1, uGas: p.gas + (p.gas ? p.dust * (1 - this.share) : 0), uDust: p.dust * (p.gas ? this.share : 1), uOpaque: p.opaque, uRings: p.rings, uFall: FALLING,
      m0: this.fbo.map.t[0], m1: this.fbo.map.t[1], m2: this.fbo.map.t[2], tStars: this.fbo.sky.t[0], uSpin: p.spin, uSky: p.sky, uPart: [this.part, this.part] };
    this.camA = p.a;                                                           // matter always moves in the real hole's gravity, even when the light is drawn straight
  }
  // light paths: only needed when the camera, the hole or the picture size changes
  lightPart(y0, y1) { const gl = this.gl, [w, h] = this.wh; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, w, y1 - y0); this.draw('lightMap', this.fbo.map, {}); gl.disable(gl.SCISSOR_TEST); }
  invert(size) {
    const gl = this.gl, [nx, ny] = size, e = this.p.lensing ? edge(this.cam) : { cx: 0, R: new Float32Array(256).fill(Math.tan(Math.asin(this.base.uRp / this.p.dist))) }, d = new Float32Array(1024); for (let i = 0; i < 256; i++) d[i * 4] = e.R[i]; this.put(this.tEdge, 256, 1, d); this.shadow = e;
    if (!this.grids || this.grids[0].w !== nx || this.grids[0].h !== ny) { (this.grids || []).forEach(g => this.drop(g)); this.grids = [0, 1].map(() => this.target(nx, ny, [gl.RGBA32F])); }
    const far = Math.hypot(...this.tan) * 1.05 + .02 + Math.abs(e.cx); for (let k = 0; k < 2; k++) {
      const u = { uCx: e.cx, uMax: far, uGrid: [nx, ny], uOrder: k, uStep: Math.min(this.base.uStep, .16) }; this.draw('gridMap', this.grids[k], u); this.use('inverse', this.inv[k], { ...u, tGrid: this.grids[k].t[0], uInv: INV }); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, nx * (ny - 1) * 12);
    }
  }
  sky() {
    const gl = this.gl; if (this.milky.t) { const t = this.milky.t[0]; if (!this.tMilky) { this.draw('milky', this.milky, {}); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); this.tMilky = t; } }
    const px = 4 * this.tan[0] * this.tan[1] / this.wh[0] / this.wh[1]; this.draw('stars', this.fbo.sky, { uPixA: [px, 1], tMilky: this.tMilky }); }
  gasPass() { this.draw('gas', this.fbo.scene, this.matterU()); }
  matterU() { return { uA: this.p.a }; }
  dust(order, from, to, per, size = 1, shift = [0, 0], rel = 1) {
    const gl = this.gl; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const [w, h] = this.wh; this.use('dust', this.fbo.scene, { ...this.matterU(), uPer: per, uOrder: order, tInv: this.inv[order].t[0], tDir: this.inv[order].t[1], uPix: 4 * this.tan[0] * this.tan[1] / w / h, uSizePx: size, uCut: 1e-6, uShift: [2 / w, 2 / h] }); gl.drawArrays(gl.POINTS, from * per, (to - from) * per); gl.disable(gl.BLEND);
  }
  finish(tex, target = null, part = this.part) {
    const gl = this.gl; let src = tex; this.blooms.forEach((b, i) => { this.draw('down', b, { t: src, uFirst: i ? 0 : 1, uPart: i ? [1, 1] : [part, part] }); src = b.t[0]; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = this.blooms.length - 1; i > 0; i--) this.draw('up', this.blooms[i - 1], { t: this.blooms[i].t[0], uK: .85 }); gl.disable(gl.BLEND);
    this.draw('finish', target, { t: tex, tBloom: this.blooms[0].t[0], uExp: this.p.exposure * iris(this.p.a), uBloom: this.p.bloom, uPart: [part, part] });
  }
  drawLines() {
    const gl = this.gl; if (!this.lines.length) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (const l of this.lines) { if (l.data.length < 8) continue; if (!l.buf) { l.buf = gl.createBuffer(); l.stale = true; } gl.bindBuffer(gl.ARRAY_BUFFER, l.buf); if (l.stale) { gl.bufferData(gl.ARRAY_BUFFER, l.data, gl.DYNAMIC_DRAW); l.stale = false; } this.use('line', this.fbo.scene, { uCol: l.color }); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, l.data.length / 4); gl.disableVertexAttribArray(0); } gl.disable(gl.BLEND);
  }
  count() { return ROWS * LEVELS[this.level].per; }
  // one live frame
  frame() {
    if (!this.lib) return false; const L = LEVELS[this.level]; this.prepare(); if (this.dirty) { this.lightPart(0, this.wh[1]); this.invert(this.part < 1 ? [128, 96] : L.grid); this.sky(); this.dirty = false; }
    this.gasPass(); for (let o = 0; o < 2; o++) for (let r = 0; r < ROWS; r += 1000) { this.dust(o, r, r + 1000, L.per); if (L.per > 600) this.gl.flush(); }
    this.drawLines(); this.finish(this.fbo.scene.t[0]); return true;
  }
  // a still picture: many complete renders with all 5.2 million particles, each nudged by part of a pixel, averaged together. Yields after every small piece of work.
  *still(samples = 64) {
    this.full = true;
    const gl = this.gl, t = this.p.time, [W, H] = this.size; this.part = 1; for (const k of ['sumA', 'sumB']) if (!this.fbo[k]) this.fbo[k] = this.target(W, H, [gl.RGBA32F]);
    try {
      for (let n = 1; n <= samples; n++) {
        const j = [(n * .754877666) % 1 - .5, (n * .569840291) % 1 - .5]; this.p.time = t + (this.p.shutter * ((n * .618034) % 1 - .5)); this.prepare(j, .12); if (n === 1) this.invert([512, 256]);
        for (let y = 0; y < H; y += 192) { this.lightPart(y, Math.min(y + 192, H)); yield n; } this.sky(); this.gasPass(); yield n;
        for (let o = 0; o < 2; o++) for (let r = 0; r < ROWS; r += 1000) { this.dust(o, r, r + 1000, 1300, 1, [0, 0]); yield n; } this.drawLines();
        const s = this.fbo.sumA; this.draw('average', this.fbo.sumB, { t: this.fbo.scene.t[0], tOld: s.t[0], uN: n }); this.fbo.sumA = this.fbo.sumB; this.fbo.sumB = s; this.finish(this.fbo.sumA.t[0], null, 1); this.stillN = n; yield n;
      }
    } finally { this.full = false; this.p.time = t; this.dirty = true; }
  }
  read(target, i = 0) { const gl = this.gl, [w, h] = [target.vw || target.w, target.vh || target.h], o = new Float32Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, o); gl.readBuffer(gl.COLOR_ATTACHMENT0); return o; }
}
