// Shape the Heatsink: drawing, painting and the run. The physics lives in model.js.
const { W, H, N, L, at, METAL, AIR } = HS, m = HS.make();
const view = $('#view'), touch = matchMedia('(pointer:coarse)').matches, small = innerWidth < 641;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const reg = i => i * W; // row start

/* ---------- colour: a thermal camera palette ---------- */
const stops = [[0, 26, 30, 92], [.18, 62, 24, 128], [.36, 146, 24, 138], [.52, 216, 52, 88], [.68, 246, 112, 34], [.84, 255, 184, 34], [.97, 255, 238, 120], [1.1, 255, 255, 246]];
const PAL = new Uint8Array(256 * 3);
for (let i = 0; i < 256; i++) { const t = i / 255 * 1.1; let k = 0; while (k < stops.length - 2 && t > stops[k + 1][0]) k++; const a = stops[k], b = stops[k + 1], f = Math.min(1, (t - a[0]) / (b[0] - a[0])); for (let c = 0; c < 3; c++) PAL[i * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * f; }
const pal = t => Math.max(0, Math.min(255, t / 1.1 * 255 | 0)) * 3;
const css = (t, a = 1) => { const p = pal(t); return `rgba(${PAL[p]},${PAL[p + 1]},${PAL[p + 2]},${a})`; };
const ease = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

/* ---------- the big picture ---------- */
let cw = 0, ch = 0, Z = 8, g, dirtyShape = true, looseAt = null;
let alu, mask, edge, hot; // full-size layers, rebuilt only when the metal changes
const airS = mk(W, H), airG = airS.getContext('2d'), airI = airG.createImageData(W, H);
const hotS = mk(W, H), hotG = hotS.getContext('2d'), hotI = hotG.createImageData(W, H);
const flash = new Float32Array(N);
const grain = Float32Array.from({ length: 1200 }, () => Math.random());

function layers() {
  Z = Math.max(4, Math.round(view.width / W));
  alu = mk(W * Z, H * Z); mask = mk(W * Z, H * Z); edge = mk(W * Z, H * Z); hot = mk(W * Z, H * Z); dirtyShape = true;
}
function rebuild() {
  dirtyShape = false;
  const k = m.kind, a = alu.getContext('2d'), s = mask.getContext('2d'), e = edge.getContext('2d'), same = (i, j) => (k[i] === METAL || k[i] === HS.BASE) ? (k[j] === METAL || k[j] === HS.BASE) : k[i] === k[j];
  for (const c of [a, s, e]) { c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W * Z, H * Z); }
  s.fillStyle = '#fff'; s.beginPath();
  const R = Math.round(Z * .5);
  for (let y = 0; y < L.board; y++) for (let x = 0; x < W; x++) {
    const i = at(x, y); if (k[i] === AIR) continue;
    const l = k[i - 1] !== AIR, r = k[i + 1] !== AIR, u = y > 0 && k[i - W] !== AIR, d = k[i + W] !== AIR;
    s.roundRect(x * Z, y * Z, Z, Z, [l || u ? 0 : R, r || u ? 0 : R, r || d ? 0 : R, l || d ? 0 : R]);
  }
  s.fill();
  // cold materials
  let gr = a.createLinearGradient(0, L.top * Z, 0, L.paste * Z); gr.addColorStop(0, '#E9EEF2'); gr.addColorStop(.6, '#C6CFD7'); gr.addColorStop(1, '#A9B4BE');
  a.fillStyle = gr; a.fillRect(0, 0, W * Z, L.paste * Z);
  for (let x = 0; x < W * Z; x += 1) { const v = grain[x % 1200]; a.fillStyle = v > .5 ? `rgba(255,255,255,${(v - .5) * .3})` : `rgba(40,55,70,${(.5 - v) * .26})`; a.fillRect(x, 0, 1, L.base * Z); }
  a.fillStyle = 'rgba(50,64,78,.22)'; a.fillRect(0, L.base * Z, W * Z, 3 * Z);
  gr = a.createLinearGradient(0, L.lid * Z, 0, L.chip * Z); gr.addColorStop(0, '#D9DCD8'); gr.addColorStop(1, '#9CA3A3'); a.fillStyle = gr; a.fillRect(0, L.lid * Z, W * Z, 2 * Z);
  a.fillStyle = '#39465A'; a.fillRect(0, L.chip * Z, W * Z, 3 * Z);
  // paste, or the few places two bare plates touch
  for (let x = L.lx0; x < L.lx1; x++) { a.fillStyle = m.paste ? '#8E979E' : HS.touches(x) ? '#C2CBD2' : '#060911'; a.fillRect(x * Z, L.paste * Z, Z, Z); }
  a.globalCompositeOperation = 'destination-in'; a.drawImage(mask, 0, 0);
  // edges keep shapes readable whatever colour they glow
  const t = Math.max(1, Math.round(Z * .16));
  for (let y = 0; y < L.board; y++) for (let x = 0; x < W; x++) {
    const i = at(x, y); if (k[i] === AIR || k[i] === HS.PASTE) continue; const X = x * Z, Y = y * Z;
    if (!same(i, i - 1)) { e.fillStyle = 'rgba(255,255,255,.55)'; e.fillRect(X, Y, t, Z); }
    if (y && !same(i, i - W)) { e.fillStyle = 'rgba(255,255,255,.75)'; e.fillRect(X, Y, Z, t); }
    if (!same(i, i + 1)) { e.fillStyle = 'rgba(8,12,24,.5)'; e.fillRect(X + Z - t, Y, t, Z); }
    if (!same(i, i + W)) { e.fillStyle = 'rgba(8,12,24,.45)'; e.fillRect(X, Y + Z - t, Z, t); }
  }
  if (!m.paste) { e.fillStyle = 'rgba(6,9,17,.88)'; for (let x = L.lx0; x < L.lx1; x++) if (!HS.touches(x)) e.fillRect(x * Z, L.paste * Z, Z, Z); } // the air gap
  if (m.dirty) HS.prepare(m);
  // metal that isn't joined on: dimmed and striped
  looseAt = null; let lx = 0, ly = H, n = 0;
  e.save(); e.beginPath();
  for (let i = 0; i < N; i++) if (k[i] === METAL && !m.linked[i]) { const x = i % W, y = i / W | 0; e.rect(x * Z, y * Z, Z, Z); lx += x; ly = Math.min(ly, y); n++; }
  if (n) { e.clip(); e.fillStyle = 'rgba(12,18,32,.5)'; e.fillRect(0, 0, W * Z, H * Z); e.strokeStyle = 'rgba(255,255,255,.75)'; e.lineWidth = Math.max(1.5, Z * .22); e.beginPath(); for (let d = -H * Z; d < W * Z; d += Z * 1.5) { e.moveTo(d, H * Z); e.lineTo(d + H * Z, 0); } e.stroke(); looseAt = [lx / n, ly]; }
  e.restore();
  if (n) { e.globalCompositeOperation = 'destination-in'; e.drawImage(mask, 0, 0); }
}

function paintHeat() {
  const { kind, T } = m, A = airI.data, B = hotI.data;
  for (let y = 0; y < L.board; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = i * 4; let t = T[i];
    if (kind[i] === AIR) {
      const p = pal(Math.min(1, t * 1.15)); A[o] = PAL[p]; A[o + 1] = PAL[p + 1]; A[o + 2] = PAL[p + 2]; A[o + 3] = 185 * ease(.015, .55, t);
      // carry the metal's own colour one square outward so its edge doesn't pick up the air's
      let s = 0, n = 0; if (x && kind[i - 1]) { s += T[i - 1]; n++; } if (x < W - 1 && kind[i + 1]) { s += T[i + 1]; n++; } if (y && kind[i - W]) { s += T[i - W]; n++; } if (kind[i + W] && y < L.board - 1) { s += T[i + W]; n++; }
      if (!n) { B[o + 3] = 0; continue; } t = s / n;
    } else { const p = pal(t); A[o] = PAL[p]; A[o + 1] = PAL[p + 1]; A[o + 2] = PAL[p + 2]; A[o + 3] = 235 * ease(.05, .5, t); }
    const p = pal(t); B[o] = PAL[p]; B[o + 1] = PAL[p + 1]; B[o + 2] = PAL[p + 2]; B[o + 3] = 250 * ease(.03, .3, t);
  }
  airG.putImageData(airI, 0, 0); hotG.putImageData(hotI, 0, 0);
}

/* specks of dust that ride the modelled air */
const SP = small ? 230 : 460, FLOW = .3, px = new Float32Array(SP), py = new Float32Array(SP), life = new Float32Array(SP);
function seed(i) { for (let k = 0; k < 20; k++) { const x = Math.random() * W, y = 1 + Math.random() * (L.board - 1); if (m.kind[at(x | 0, y | 0)] === AIR) { px[i] = x; py[i] = y; life[i] = .5 + Math.random() * 2.5; return; } } life[i] = .2; }
for (let i = 0; i < SP; i++) { seed(i); life[i] *= Math.random(); }
function specks(c, s, dt) {
  c.lineCap = 'round';
  for (let i = 0; i < SP; i++) {
    const x = px[i] | 0, y = py[i] | 0; life[i] -= dt;
    if (life[i] < 0 || py[i] < .4 || x < 0 || x >= W || y >= L.board || m.kind[at(x, y)] !== AIR) { seed(i); continue; }
    const k = at(x, y), fx = px[i] - x, fy = py[i] - y;
    const vx = ((x ? m.u[k - 1] : m.u[k]) * (1 - fx) + m.u[k] * fx) * FLOW, vy = ((y ? m.v[k - W] : m.v[k]) * (1 - fy) + m.v[k] * fy) * FLOW, sp = Math.hypot(vx, vy);
    if (!calm) { px[i] += vx * dt; py[i] += vy * dt; }
    const f = Math.min(1, life[i] * 3), t = m.T[k], q = Math.min(1, .05 + 12 / (sp + 12) * .06), X = px[i] * s, Y = py[i] * s;
    c.strokeStyle = t > .1 ? css(Math.min(1.1, t + .42), f * .9) : `rgba(150,196,232,${f * .5})`; c.lineWidth = Math.max(1, s * .2);
    c.beginPath(); c.moveTo(X, Y); c.lineTo(X - vx * q * s, Y - vy * q * s - .01); c.stroke();
  }
}

let spin = 0;
function fan(c, s, dt) {
  spin += calm ? 0 : dt * 9 * m.fanP;
  const cx = 48 * s, y0 = .9 * s, h = 4.6 * s, r = 40 * s;
  c.fillStyle = 'rgba(6,9,17,.72)'; c.fillRect(cx - r - 2 * s, y0, 2 * r + 4 * s, h);
  const bl = []; for (let i = 0; i < 7; i++) { const a = spin + i * Math.PI * 2 / 7; bl.push([Math.sin(a), Math.cos(a)]); }
  bl.sort((a, b) => a[0] - b[0]);
  for (const [z, x] of bl) { const w = x * r, li = 38 + (z + 1) * 24, tip = h * .14 * (1 + z); // blades seen from the side, tilted
    c.fillStyle = `rgb(${li},${li + 8},${li + 18})`; c.beginPath(); c.moveTo(cx, y0 + h * .3); c.lineTo(cx + w, y0 + h * .14 + tip * .3); c.lineTo(cx + w * .985 + s * 2.6 * z, y0 + h * .86 - tip * .2); c.lineTo(cx, y0 + h * .74); c.fill(); }
  c.fillStyle = '#4A5566'; c.beginPath(); c.roundRect(cx - 7 * s, y0 + h * .06, 14 * s, h * .88, s * .8); c.fill(); c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(cx - 6.4 * s, y0 + h * .12, 12.8 * s, s * .5);
  for (const x of [cx - r - 3 * s, cx + r]) { c.fillStyle = '#39424F'; c.beginPath(); c.roundRect(x, y0 - .4 * s, 3 * s, h + .8 * s, s * .6); c.fill(); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x + s * .35, y0, s * .4, h); }
}
function text(c, t, x, y, al, size) { c.font = `700 ${size}px 'Atkinson Hyperlegible',system-ui,sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = 'rgba(10,15,28,.8)'; c.lineJoin = 'round'; c.strokeText(t, x, y); c.fillStyle = '#EDF2F5'; c.fillText(t, x, y); }

function draw(dt) {
  if (!cw) return; if (dirtyShape) rebuild();
  const s = cw / W; paintHeat();
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#0C1220'; g.fillRect(0, 0, cw, ch);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium';
  g.drawImage(airS, 0, 0, cw, ch);
  specks(g, s, dt);
  // the board under the chip
  g.fillStyle = '#17513A'; g.fillRect(0, L.board * s, cw, ch); g.fillStyle = '#23704F'; g.fillRect(0, L.board * s, cw, s * .7);
  g.fillStyle = 'rgba(214,170,84,.8)'; for (let x = L.cx0 + 1; x < L.cx1; x += 2) g.fillRect(x * s, (L.board + .1) * s, s * .9, s * 1.1);
  g.fillStyle = 'rgba(214,170,84,.28)'; for (let r = 0; r < 2; r++) g.fillRect(0, (L.board + 2.6 + r * 1.7) * s, cw, s * .35);
  g.drawImage(alu, 0, 0, cw, ch);
  const h = hot.getContext('2d'); h.globalCompositeOperation = 'copy'; h.imageSmoothingQuality = 'medium'; h.drawImage(hotS, 0, 0, W * Z, H * Z); h.globalCompositeOperation = 'destination-in'; h.drawImage(mask, 0, 0);
  g.drawImage(hot, 0, 0, cw, ch);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = .2; g.drawImage(airS, -s, -s, cw + 2 * s, ch + 2 * s); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.drawImage(edge, 0, 0, cw, ch);
  for (let i = 0; i < N; i++) if (flash[i] > 0) { g.fillStyle = `rgba(255,255,255,${flash[i]})`; g.fillRect((i % W) * s, (i / W | 0) * s, s + .5, s + .5); flash[i] -= dt * 3.2; }
  fan(g, s, dt);
  const fs = small ? 16 : 22, ly = (L.paste + 3.2) * s;
  g.strokeStyle = 'rgba(237,242,245,.6)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo((L.lx1 + .3) * s, (L.paste + .5) * s); g.lineTo((L.lx1 + 2.6) * s, ly); g.moveTo((L.cx0 - .4) * s, (L.chip + 1) * s); g.lineTo((L.cx0 - 8) * s, ly); g.stroke();
  g.font = `700 ${fs}px 'Atkinson Hyperlegible',system-ui,sans-serif`; const pt = m.paste ? 'Thermal paste' : 'No paste'; text(g, pt, Math.min((L.lx1 + 3.2) * s, cw - g.measureText(pt).width - 6), ly + 1, 'left', fs); text(g, 'Chip', (L.cx0 - 8.6) * s, ly + 1, 'right', fs);
  if (looseAt) text(g, 'Not touching the base', Math.max(84, Math.min(cw - 84, (looseAt[0] + .5) * s)), Math.max(8 * s, (looseAt[1] - 2) * s), 'center', fs);
  ghost(g, s);
}

/* ---------- painting ---------- */
let tool = 'draw', pen = null, penOn = false, stroke = null;
const PENW = 2;
const pc = (x, y) => [Math.max(L.x0, Math.min(L.x1 - PENW, Math.round(x - PENW / 2))), Math.max(L.top, Math.min(L.base - PENW, Math.round(y - PENW / 2)))];
// The cells a tap would change. Draw: a fin from the metal below, up to the tap. Erase: the whole upright run under the tap.
function tapCells([x, y]) {
  const out = [];
  if (tool === 'erase') { for (let c = x; c < x + PENW; c++) { if (m.kind[at(c, y)] !== METAL && m.kind[at(c, y + 1)] !== METAL) continue; let a = m.kind[at(c, y)] === METAL ? y : y + 1, b = a; while (a > L.top && m.kind[at(c, a - 1)] === METAL) a--; while (b < L.base - 1 && m.kind[at(c, b + 1)] === METAL) b++; for (let r = a; r <= b; r++) out.push([c, r]); } return out; }
  let onto = false, foot = 0;
  for (let c = x; c < x + PENW; c++) { let r = y; while (r < L.base && m.kind[at(c, r)] === AIR) r++; if (m.kind[at(c, r)] !== AIR) onto = true; foot = Math.max(foot, r); }
  if (!onto) foot = y + PENW;
  for (let r = foot - 1; r >= y; r--) for (let c = x; c < x + PENW; c++) if (m.kind[at(c, r)] === AIR) out.push([c, r]);
  return out;
}
function apply(cells) {
  let n = 0; const on = tool === 'draw';
  for (const [x, y] of cells) if (HS.put(m, x, y, on)) { n++; if (on) flash[at(x, y)] = .9; }
  if (on && !n && m.used >= HS.BUDGET && cells.length) { say('That\u2019s all your metal.', 'Erase some, then use it somewhere else.'); const b = $('#metalBar'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); }
  if (n) changed(); return n;
}
const stamp = ([x, y]) => { const o = []; for (let r = y + PENW - 1; r >= y; r--) for (let c = x; c < x + PENW; c++) if ((m.kind[at(c, r)] === METAL) !== (tool === 'draw')) o.push([c, r]); return o; };
function tap(p) { const c = tapCells(p); if (c.length) apply(c); else say(tool === 'draw' ? 'That\u2019s already metal.' : 'There\u2019s no metal there.', tool === 'draw' ? 'Pick Erase to cut into it, or tap higher up.' : 'Tap a fin to take it off, or drag to rub out a bit.'); }
const spot = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
view.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); view.focus({ preventScroll: true }); try { view.setPointerCapture(e.pointerId); } catch (_) { } const f = spot(e); pen = pc(...f); penOn = true; stroke = { from: f, at: pen, first: pen, id: e.pointerId, moved: false, lock: null }; });
view.addEventListener('pointermove', e => {
  const evs = e.getCoalescedEvents && stroke ? e.getCoalescedEvents() : []; for (const q of evs.length ? evs : [e]) move(q); penOn = true;
});
function move(e) {
  const f = spot(e); let p = pc(...f); if (!stroke) { pen = p; return; } if (e.pointerId !== stroke.id) return;
  const dx = f[0] - stroke.from[0], dy = f[1] - stroke.from[1];
  if (!stroke.moved) { if (Math.hypot(dx, dy) < (touch ? 2.2 : 1.4)) return; stroke.moved = true; stroke.lock = Math.abs(dy) > 1.6 * Math.abs(dx) ? 'v' : Math.abs(dx) > 1.6 * Math.abs(dy) ? 'h' : null; apply(stamp(stroke.at)); }
  // a steadying hand: mostly straight strokes stay straight until you clearly turn
  if (stroke.lock === 'v') { if (Math.abs(p[0] - stroke.at[0]) <= 2) p = [stroke.at[0], p[1]]; else stroke.lock = null; }
  if (stroke.lock === 'h') { if (Math.abs(p[1] - stroke.at[1]) <= 2) p = [p[0], stroke.at[1]]; else stroke.lock = null; }
  line(stroke.at, p); stroke.at = p; pen = p;
}
// A stroke that stops a hair above other metal gets joined to it.
function join([x, y]) { HS.prepare(m); if (m.linked[at(x, y)] || m.linked[at(x, y + 1)]) return; for (let d = 1; d <= 3; d++) if (m.linked[at(x, y + 1 + d)] || m.linked[at(x + 1, y + 1 + d)]) { const o = []; for (let r = d - 1; r > 0; r--) o.push([x, y + 1 + r], [x + 1, y + 1 + r]); if (o.length) apply(o); return; } }
function line(a, b) { const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])), o = [], seen = new Set(); for (let i = 1; i <= n; i++) for (const c of stamp([Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n)])) { const k = at(...c); if (!seen.has(k)) { seen.add(k); o.push(c); } } if (o.length) apply(o); }
view.addEventListener('pointerup', e => { if (!stroke || e.pointerId !== stroke.id) return; const s = stroke; stroke = null; if (!s.moved) tap(s.at); else { if (tool === 'draw') { join(s.first); join(s.at); } if (m.on) changed(); } if (e.pointerType !== 'mouse') penOn = false; });
view.addEventListener('pointercancel', () => { stroke = null; penOn = false; });
view.addEventListener('pointerleave', () => { if (!stroke) penOn = false; });
let keys = false;
view.addEventListener('keydown', e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!d && e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); keys = penOn = true; pen = pen || [47, 24];
  if (!d) return tap(pen);
  if (e.shiftKey) apply(stamp(pen));
  pen = [Math.max(L.x0, Math.min(L.x1 - PENW, pen[0] + d[0])), Math.max(L.top, Math.min(L.base - PENW, pen[1] + d[1]))];
  if (e.shiftKey) apply(stamp(pen));
});
view.addEventListener('focus', () => { if (view.matches(':focus-visible') && !stroke) { pen = pen || [47, 24]; penOn = true; } });
view.addEventListener('blur', () => penOn = false);
function ghost(c, s) {
  if (!penOn || !pen) return; const full = tool === 'draw' && m.used >= HS.BUDGET;
  if (!stroke) { const cells = tapCells(pen); c.fillStyle = tool === 'erase' ? 'rgba(255,110,90,.5)' : full ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.3)'; for (const [x, y] of cells) c.fillRect(x * s, y * s, s, s); }
  c.lineWidth = 2; c.strokeStyle = 'rgba(8,12,24,.8)'; c.strokeRect(pen[0] * s - 2, pen[1] * s - 2, PENW * s + 4, PENW * s + 4); c.strokeStyle = tool === 'erase' ? '#FF9C8C' : '#fff'; c.strokeRect(pen[0] * s - .5, pen[1] * s - .5, PENW * s + 1, PENW * s + 1);
}

/* ---------- the chip's job: work out a picture, tile by tile ---------- */
const JX = 10, JY = 6, TP = 24, job = $('#job'); job.width = JX * TP; job.height = JY * TP; const jg = job.getContext('2d');
const SEEDS = [[-.8, .156, 0], [.285, .01, 120], [-.7269, .1889, 200], [-.4, .6, 300], [-.70176, -.3842, 40]];
let tile = 0, pic = 0, wait = 0;
function blank() { jg.fillStyle = '#0C1220'; jg.fillRect(0, 0, job.width, job.height); jg.strokeStyle = '#25324A'; jg.lineWidth = 1; for (let x = 1; x < JX; x++) { jg.beginPath(); jg.moveTo(x * TP + .5, 0); jg.lineTo(x * TP + .5, job.height); jg.stroke(); } for (let y = 1; y < JY; y++) { jg.beginPath(); jg.moveTo(0, y * TP + .5); jg.lineTo(job.width, y * TP + .5); jg.stroke(); } }
const tI = jg.createImageData(TP, TP);
function doTile(n) {
  const tx = n % JX, ty = n / JX | 0, [cx, cy, hue] = SEEDS[pic % SEEDS.length], d = tI.data;
  for (let y = 0; y < TP; y++) for (let x = 0; x < TP; x++) {
    let zx = ((tx * TP + x) / job.width - .5) * 3, zy = ((ty * TP + y) / job.height - .5) * 1.8, i = 0;
    while (zx * zx + zy * zy < 40 && i < 130) { const t = zx * zx - zy * zy + cx; zy = 2 * zx * zy + cy; zx = t; i++; }
    const f = i >= 130 ? 1 : Math.min(1, Math.max(0, i + 1 - Math.log2(Math.log(zx * zx + zy * zy) / 2)) / 60), v = Math.sqrt(f), h = (hue + v * 200) / 57.3, o = (y * TP + x) * 4;
    for (let c = 0; c < 3; c++) d[o + c] = 255 * Math.min(1, v * 1.5) * (.6 + .4 * Math.cos(h - c * 2.1)); d[o + 3] = 255;
  }
  jg.putImageData(tI, tx * TP, ty * TP);
}
function work(dt) {
  if (!m.on) return; if (wait > 0) { wait -= dt; if (wait <= 0) { pic++; tile = 0; blank(); } return; }
  const a = tile | 0; tile = Math.min(JX * JY, tile + dt * 16 * m.speed); for (let n = a; n < (tile | 0); n++) doTile(n);
  if (tile >= JX * JY) { wait = .7; return; }
  const n = tile | 0; jg.fillStyle = '#EDF2F5'; jg.fillRect(n % JX * TP + 2, (n / JX | 0) * TP + 2, TP - 3, TP - 3);
}

/* ---------- running, settling, remembering ---------- */
let since = 0, settled = false, slowed = false, hist = [], tries = [], tryNo = 0;
function changed() { dirtyShape = true; since = 0; hist = []; settled = false; slowed = m.speed < .97; if (m.on && !stroke) say('Changed. Watch what the heat does.', 'The chip keeps working while it settles.'); meter(); }
function meter() { const f = 1 - m.used / HS.BUDGET; $('#metalBar i').style.transform = `scaleX(${f})`; $('#metalText').textContent = f < .008 ? 'No metal left' : `Metal left: ${Math.round(f * 100)}%`; }
function start() {
  if (m.on) { m.on = false; $('#go').textContent = 'Start the work'; say('Stopped. The metal is cooling down.', 'Change the shape and try again.'); return; }
  m.on = true; m.speed = 1; since = 0; hist = []; settled = slowed = false; if (m.dirty) HS.prepare(m); $('#go').textContent = 'Stop the work'; say('The chip is working flat out.', 'Watch where the heat goes.'); if (!tile) blank();
}
function why(r) {
  if (r.loose > m.used * .2) return 'Some metal isn\u2019t joined on, so heat can\u2019t get into it.';
  // What is holding the heat back? Read from the temperatures and air speeds, not from the settings.
  if (r.joint > .22) return 'Heat struggles to cross from the chip into the metal above it.';
  if (r.base - r.metal > .48) return 'Heat can\u2019t get far along thin metal, so most of your shape stays cool.';
  if (r.wind < 45) return r.air > .5 ? 'The air around the metal barely moves, so it stays hot and can\u2019t take more heat.' : 'The air is only drifting, so it carries heat away slowly.';
  if (r.faces < 250) return 'Only a little of the metal touches moving air, so heat piles up inside.';
  if (r.air > .36) return 'The air slows down and warms up in the gaps, so it takes less heat away.';
  if (r.faces < 600) return 'The air is moving well, but not enough metal touches it.';
  return 'Lots of metal touches moving air, but not quite enough to carry off full-speed heat.';
}
function finish() {
  settled = true; const r = HS.read(m), p = Math.round(r.speed * 100);
  if (p >= 100) say('The chip is holding full speed.', 'Moving air takes the heat away as fast as the chip makes it.');
  else say(`The chip slowed itself down to ${p}%.`, why(r));
  remember(p);
  const n = countOf(); if (n && m.paste) { (m.fan ? counts : still)[n] = p; graph(); }
}
function thumb(c, sh, T, z = 2, y0 = 6, x0 = 0) { // small picture of a shape, with its heat if there was any
  c.width = (W - 2 * x0) * z; c.height = (L.board - y0) * z; const t = c.getContext('2d'); t.fillStyle = '#0C1220'; t.fillRect(0, 0, c.width, c.height);
  for (let y = y0; y < L.board; y++) for (let x = x0; x < W - x0; x++) { const i = at(x, y), k = m.kind[i], on = k === AIR || k === METAL ? sh[i] : 1; if (!on && !(T && T[i] > .06)) continue;
    t.fillStyle = on ? (T && T[i] > .05 ? css(T[i]) : k > 1 ? '#8794A0' : '#D5DCE2') : css(T[i], .45 * ease(.05, .6, T[i])); t.fillRect((x - x0) * z, (y - y0) * z, z, z); }
}
function remember(p) {
  const s = HS.shape(m), key = s.join('') + m.paste + m.fan; tries = tries.filter(t => t.key !== key);
  tries.unshift({ key, s, p, paste: m.paste, fan: m.fan, T: m.T.slice(), n: ++tryNo }); tries.length = Math.min(4, tries.length);
  const box = $('#tries'); box.textContent = ''; $('.tries').hidden = false;
  for (const t of tries) { const b = document.createElement('button'), c = document.createElement('canvas'), note = [t.paste ? '' : 'no paste', t.fan ? '' : 'no fan'].filter(Boolean).join(' or ').replace('or no', 'or'); b.className = 'try'; thumb(c, t.s, t.T);
    b.append(c); b.insertAdjacentHTML('beforeend', `<b>${t.p}%</b> <span>${note}</span>`); b.setAttribute('aria-label', `${t.p}% speed${note ? ', ' + note : ''}. Load this shape again.`);
    b.onclick = () => { HS.load(m, t.s); set('paste', t.paste); set('fan', t.fan); changed(); if (!m.on) say('That shape is back.', 'Change it, or start the work again.'); }; box.append(b); }
}
function set(what, on) { m[what] = on; m.dirty = true; $(`#${what}-${on ? 'on' : 'off'}`).checked = true; }
seg('#tool', '<span class="vh">Pen</span>', 'pen', [['draw', 'Draw'], ['erase', 'Erase']], 'draw', v => { tool = v; });
seg('#paste', 'Thermal paste', 'paste', [['on', 'On'], ['off', 'Off']], 'on', v => { set('paste', v === 'on'); changed(); });
seg('#fan', 'Fan', 'fan', [['on', 'On'], ['off', 'Off']], 'on', v => { set('fan', v === 'on'); changed(); });
for (const [k, name] of [['block', 'Solid block'], ['few', 'A few fins'], ['many', 'Many thin fins'], ['', 'Clear']]) {
  const b = document.createElement('button'), c = document.createElement('canvas'), s = k ? HS.presets[k]() : new Uint8Array(N); b.className = 'shape'; b.append(c, name); thumb(c, s, null, 2, 14, 18); $('#shapes').append(b);
  b.onclick = () => { HS.load(m, s); if (k) for (let i = 0; i < N; i++) if (s[i]) flash[i] = .6; changed(); if (!m.on) say(k ? 'Will this shape keep up?' : 'A bare plate, and all your metal to spend.', k ? 'Take a guess, then start the work.' : 'Tap to raise a fin. Drag to draw.'); if (!k) { tool = 'draw'; $('#pen-draw').checked = true; } };
}
$('#go').onclick = start;

/* ---------- how many fins? One dot for every number tested ---------- */
const FINS = [3, 24], counts = {}, still = {}, nIn = $('#n'), finSig = {};
for (let n = FINS[0]; n <= FINS[1]; n++) finSig[HS.fins(n, 2).join('')] = n;
const countOf = () => finSig[HS.shape(m).join('')] || 0;
const bestCount = () => Object.keys(counts).map(Number).reduce((a, b) => !a || counts[b] > counts[a] ? b : a, 0);
const loadFins = n => { HS.load(m, HS.fins(n, 2)); changed(); if (!m.on) say(`${n} fins.`, 'Press Start the work to test them.'); };
nIn.oninput = () => { $('#nText').textContent = nIn.value; loadFins(+nIn.value); graph(); };
const best = document.createElement('button'); best.className = 'shape'; best.id = 'best'; best.hidden = true; best.append(document.createElement('canvas'), 'My best fins'); $('#shapes').prepend(best);
best.onclick = () => loadFins(bestCount());
let gg, gw = 0, gh = 0;
function graph() {
  if (bestCount()) { best.hidden = false; thumb(best.firstChild, HS.fins(bestCount(), 2), null, 2, 14, 18); }
  if (m.dirty) HS.prepare(m); $('#sides').textContent = `Metal touching air: ${HS.read(m).faces} squares`;
  if (!gw) return; const c = gg, l = 44, b = gh - 34, t = 12, X = n => l + 8 + (n - FINS[0]) / (FINS[1] - FINS[0]) * (gw - l - 18), Y = p => b - p / 100 * (b - t), F = (s, w = 400) => `${w} ${s}px 'Atkinson Hyperlegible',system-ui,sans-serif`;
  c.clearRect(0, 0, gw, gh); c.font = F(14); c.fillStyle = '#4C5660'; c.textBaseline = 'middle'; c.textAlign = 'right'; c.strokeStyle = '#DDE3E6'; c.lineWidth = 1;
  for (const p of [0, 50, 100]) { c.fillText(p + '%', l - 2, Y(p)); c.beginPath(); c.moveTo(l + 4, Y(p)); c.lineTo(gw - 4, Y(p)); c.stroke(); }
  c.textAlign = 'center'; for (const n of [4, 8, 12, 16, 20, 24]) c.fillText(n, X(n), b + 10); c.fillText('Number of fins', (l + gw) / 2, gh - 8);
  const now = +nIn.value, shown = countOf(); $('#nText').textContent = shown || '\u2013'; if (shown) { c.setLineDash([4, 4]); c.strokeStyle = '#7C8892'; c.beginPath(); c.moveTo(X(now), t); c.lineTo(X(now), b); c.stroke(); c.setLineDash([]); }
  for (const n in counts) { c.fillStyle = '#1D6FD8'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(X(+n), Y(counts[n]), 5, 0, 7); c.fill(); c.stroke(); }
  // Tests with the fan off get their own color.
  for (const n in still) { c.fillStyle = '#D9570B'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(X(+n), Y(still[n]), 5, 0, 7); c.fill(); c.stroke(); }
  if (Object.keys(still).length) { c.font = F(13, 700); c.textAlign = 'right'; c.fillStyle = '#B34507'; c.fillText('fan off', gw - 6, t + 8); c.fillStyle = '#1D6FD8'; c.fillText('fan on', gw - 56, t + 8); }
}
crisp($('#graph'), (w, h, c) => { gw = w; gh = h; gg = $('#graph').getContext('2d'); graph(); });

/* ---------- close-up of the joint. Dots cross in the proportions the model uses ---------- */
let zg, zw = 0, zh = 0; const ZN = 27, dots = [];
crisp($('#zoom'), (w, h) => { zw = w; zh = h; zg = $('#zoom').getContext('2d'); });
// Bumpy edges. Every ninth column is a peak that really touches, the same as HS.touches.
const bump = (x, k) => .1 + .3 * Math.abs(Math.sin(x * 1.9 + k * 2.3)) + .12 * Math.abs(Math.sin(x * 4.7 + k)), peak = x => Math.max(0, 1 - Math.abs((x % 9) - 4.5) / 1.3);
function closeup(dt) {
  if (!zw || !document.body.classList.contains('closeup')) return; const c = zg, mid = zh / 2, room = zh * .3, at1 = (x, k) => mid + (k ? 1 : -1) * room * bump(x, k) * (1 - peak(x)), px = zw / ZN;
  c.fillStyle = m.paste ? '#8E979E' : '#0C1220'; c.fillRect(0, 0, zw, zh);
  for (const k of [0, 1]) { c.fillStyle = k ? '#B9BFBE' : '#DCE3E8'; c.beginPath(); c.moveTo(0, k ? zh : 0); for (let i = 0; i <= ZN * 6; i++) c.lineTo(i / 6 * px, at1(i / 6, k)); c.lineTo(zw, k ? zh : 0); c.fill(); }
  // heat: starts in the chip's lid and crosses only where something carries it
  if (m.on && !calm) for (let i = 0; i < 2; i++) if (Math.random() < dt * 26) dots.push({ x: Math.random() * ZN, y: zh, t: 0 });
  for (let i = dots.length - 1; i >= 0; i--) { const d = dots[i], edge1 = at1(d.x, 1); d.t += dt; const was = d.y;
    if (d.y > edge1 || d.go) d.y -= dt * zh * .45; if (was > edge1 && d.y <= edge1 && !d.go) { d.go = Math.random() < (m.paste ? 1 : peak(d.x) > .3 ? 1 : HS.K.gapAir / HS.K.paste); d.y = Math.max(d.y, edge1); }
    if (d.y < 0 || d.t > 4.5 || dots.length > 160) { dots.splice(i, 1); continue; } c.fillStyle = `rgba(226,69,47,${Math.min(1, 4.5 - d.t)})`; c.beginPath(); c.arc(d.x * px, d.y + 3, 3.2, 0, 7); c.fill(); }
  c.font = `700 14px 'Atkinson Hyperlegible',system-ui,sans-serif`; c.fillStyle = '#1B1D21'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('Heatsink', 7, 12); c.fillText('Chip lid', 7, zh - 11);
  const w = m.paste ? 'Zoomed in: paste in the gaps' : 'Zoomed in: air in the gaps'; if ($('#zoomText').textContent !== w) $('#zoomText').textContent = w;
}

/* ---------- main loop: fixed steps of model time, whatever the screen's refresh rate ---------- */
g = crisp(view, (w, h) => { cw = w; ch = h; layers(); draw(0); });
HS.load(m, HS.presets.block()); HS.prepare(m); for (let i = 0; i < 30; i++) HS.flow(m, 5); blank(); meter();
say('Will this block keep up?', 'Take a guess, then start the work.');
let last = 0, owe = 0, shown = '', heatNow = -1;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; owe += dt;
  while (owe >= 1 / 60) { owe -= 1 / 60; HS.step(m, 1 / 60); if (m.on) tick(1 / 60); }
  work(dt); draw(dt); closeup(dt);
  const s = m.on ? Math.round(m.speed * 100) + '%' : 'off'; if (s !== shown) $('#speed').textContent = shown = s;
  const t = Math.round(Math.min(1.24, HS.chipT(m)) * 400) / 400; if (t !== heatNow) { heatNow = t; const b = $('#heat'); b.style.clipPath = `inset(0 ${100 - Math.max(3, t * 80)}% 0 0 round 6px)`; b.style.background = css(t); }
}
function tick(dt) {
  since += dt; hist.push([m.speed, HS.chipT(m)]); if (hist.length > 75) hist.shift();
  if (!slowed && !settled && m.speed < .97) { slowed = true; say('Too hot. The chip is slowing itself down.', 'It makes less heat when it works slower.'); }
  if (settled || stroke || since < 3 || hist.length < 75) return;
  let a = 9, b = 0, c = 9, d = 0; for (const [s, t] of hist) { a = Math.min(a, s); b = Math.max(b, s); c = Math.min(c, t); d = Math.max(d, t); }
  // .001 is tight enough that the saved number matches where the speed ends up, to the nearest percent.
  if ((b - a < .001 && d - c < .001) || since > 16) finish();
}
requestAnimationFrame(frame);
