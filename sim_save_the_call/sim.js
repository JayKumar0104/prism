// Draws the network and the call. Everything shown is read from the model.
const M = CallModel, C = { call: '#1D6FD8', game: '#E07A10', bad: '#D5301C', ink: '#1B1D21', soft: '#4C5660' };
const FONT = "'Atkinson Hyperlegible',system-ui,sans-serif";
let m = M.create(), setupAt = m.t, skip = 0, worst = null, staleSum = 0, staleN = 0, tries = [], troubleAt = null, badFor = 0, sayAt = -9;
const pic = src => { const i = new Image(); i.src = src; return i; };
const gpu = pic('../shared/photos/gpu_face.webp'), routerPic = pic('../shared/photos/router.jpg');

/* ---------- The friend's camera: a real moving picture, drawn for any moment t ---------- */
const VW = 720, VH = 420, room = document.createElement('canvas');
room.width = VW * 1.2; room.height = VH * 1.2;
(() => {
  const g = room.getContext('2d'), W = room.width, H = room.height, box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  let gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#F2DFC0'); gr.addColorStop(1, '#D9A878'); box(0, 0, W, H, gr);
  // window with late sun
  box(60, 40, 210, 215, '#fff'); gr = g.createLinearGradient(0, 50, 0, 245); gr.addColorStop(0, '#7FB9E6'); gr.addColorStop(1, '#FBE3B5'); box(70, 50, 190, 195, gr);
  g.fillStyle = '#6E9B72'; g.beginPath(); g.ellipse(120, 262, 90, 50, 0, Math.PI, 0); g.ellipse(215, 262, 80, 34, 0, Math.PI, 0); g.fill();
  box(160, 50, 9, 195, '#fff'); box(70, 140, 190, 9, '#fff'); box(48, 250, 234, 14, '#FBF3E4');
  // shelf
  box(560, 150, 270, 12, '#8A5A3A');
  [['#C8452F', 18, 78], ['#2F6E8E', 24, 92], ['#E4B23C', 16, 70], ['#3E7D55', 26, 86], ['#EFE6D6', 18, 80], ['#6A4C93', 22, 94]].reduce((x, [c, w, h]) => (box(x, 150 - h, w, h, c), box(x, 150 - h + 12, w, 5, 'rgba(255,255,255,.4)'), x + w + 2), 580);
  box(760, 116, 42, 34, '#F7F3EA'); g.fillStyle = '#3F8A54';
  for (let i = -3; i <= 3; i++) { g.beginPath(); g.ellipse(781 + i * 9, 92 - Math.abs(i) * -5, 6, 32, i * .3, 0, 7); g.fill(); }
  // poster
  box(345, 48, 150, 110, '#1E3A5C'); g.fillStyle = '#F4C04E'; g.beginPath(); g.arc(420, 108, 30, 0, 7); g.fill(); g.fillStyle = '#E2673F'; g.beginPath(); g.moveTo(345, 158); g.lineTo(400, 105); g.lineTo(440, 140); g.lineTo(465, 118); g.lineTo(495, 158); g.fill();
  // desk
  gr = g.createLinearGradient(0, 400, 0, H); gr.addColorStop(0, '#9B6A45'); gr.addColorStop(1, '#6D452B'); box(0, 400, W, H, gr); box(0, 400, W, 5, '#C08F66');
  box(90, 352, 58, 62, '#E8EEF0'); g.strokeStyle = '#E8EEF0'; g.lineWidth = 9; g.beginPath(); g.arc(150, 381, 17, -1.4, 1.4); g.stroke();
})();
function camera(g, w, t) {
  const k = w / VW, a = calm ? .5 : 1, s = Math.sin;
  g.save(); g.scale(k, k);
  g.drawImage(room, -72 + 34 * a * s(t * 1.1), -42 + 16 * a * s(t * 1.7 + 1));
  g.translate(360 + 92 * a * s(t * 1.55), 222 + 42 * a * s(t * 2.3 + .6)); g.rotate(.27 * a * s(t * 1.25 + 2));
  g.transform(.84 + .16 * Math.cos(t * 1.9), .09 * s(t * 1.9), 0, 1, 0, 0);
  if (gpu.complete && gpu.naturalWidth) {
    g.globalAlpha = .22; g.fillStyle = '#000'; g.beginPath(); g.ellipse(14, 26, 240, 106, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    g.drawImage(gpu, -236, -106, 472, 472 * gpu.naturalHeight / gpu.naturalWidth);
  }
  g.restore();
}
/* The call screen: each tile is drawn from the last moment that really reached it. */
let vsize = [0, 0];
const video = $('#video'), vg = crisp(video, (w, h) => { vsize = [w, h]; drawVideo(); });
function drawVideo() {
  const [w, h] = vsize; if (!w) return;
  const times = new Map(), tw = w / M.COLS, th = h / M.ROWS;
  m.shown.forEach((t, i) => { let r = times.get(t); if (!r) times.set(t, r = []); r.push(i); });
  for (const [t, list] of times) {
    vg.save();
    if (list.length < M.TILES) { vg.beginPath(); for (const i of list) { const x = Math.floor(i % M.COLS * tw), y = Math.floor(Math.floor(i / M.COLS) * th); vg.rect(x, y, Math.ceil(tw) + 1, Math.ceil(th) + 1); } vg.clip(); }
    camera(vg, w, t); vg.restore();
  }
}

/* ---------- The network map ---------- */
const POS = { fl: [.10, .115], fr: [.35, .115], a: [.15, .335], b: [.52, .335], gs: [.86, .10], p: [.35, .5], hr: [.35, .885], yl: [.10, .885], yc: [.72, .885] };
const BOX = [.02, .455, .96, .165]; // the provider: label at left, 28 spaces to the right
let W = 0, H = 0, P = {}, ends = {}, cell = 0, slotY = 0, small = false, sub = null;
const net = $('#net'), ng = crisp(net, (w, h) => { W = w; H = h; small = w < 480; place(); drawMap(0); });
const headX = () => (small ? .37 : .335) * W;
function place() {
  for (const k in POS) P[k] = [POS[k][0] * W, POS[k][1] * H];
  if (small) { P.fl[1] = P.fr[1] = H * .1; P.hr[1] = P.yl[1] = P.yc[1] = H * .848; }
  P.p[0] = P.hr[0] = P.fr[0] = headX();
  cell = (W * .97 - headX() + 6) / M.SPACES; slotY = (BOX[1] + BOX[3]) * H - 22;
  const top = BOX[1] * H, bot = (BOX[1] + BOX[3]) * H, r = small ? 26 : 40;
  ends = {
    friend: [[P.fl[0] + r, P.fl[1]], [P.fr[0] - r, P.fr[1]]], a1: [[P.fr[0] - 8, P.fr[1] + 24], [P.a[0], P.a[1] - 15]], a2: [[P.a[0], P.a[1] + 15], [headX() - 12, top]],
    b1: [[P.fr[0] + 8, P.fr[1] + 24], [P.b[0], P.b[1] - 15]], b2: [[P.b[0], P.b[1] + 15], [headX() + 26, top]],
    game: [[P.gs[0], P.gs[1] + 26], [P.gs[0], top]], home: [[P.p[0], bot], [P.hr[0], P.hr[1] - (small ? 18 : 26)]],
    laptop: [[P.hr[0] - r, P.hr[1]], [P.yl[0] + r, P.yl[1]]], console: [[P.hr[0] + r, P.hr[1]], [P.yc[0] - r - 6, P.yc[1]]]
  };
  for (const id in ends) {
    const [[x, y], [u, v]] = ends[id], b = $('#c-' + id); if (!b) continue;
    const extra = 6; b.style.cssText = `left:${x}px;top:${y}px;width:${Math.hypot(u - x, v - y) + extra}px;transform:rotate(${Math.atan2(v - y, u - x)}rad)`;
  }
}
const NAMES = { friend: "cable at your friend's home", a1: 'left cable, top', a2: 'left cable, bottom', b1: 'right cable, top', b2: 'right cable, bottom', game: 'game server cable', home: 'cable to your home', laptop: 'cable to your laptop', console: 'cable to your console' };
let hover = null;
for (const id in NAMES) {
  const b = document.createElement('button'); b.className = 'cable'; b.id = 'c-' + id; b.type = 'button';
  b.onclick = () => { change(() => { m.toggle(id); }, true); names(); };
  b.onpointerenter = b.onfocus = () => hover = id; b.onpointerleave = b.onblur = () => { if (hover === id) hover = null; };
  $('#cables').append(b);
}
function names() { for (const id in NAMES) $('#c-' + id).setAttribute('aria-label', (m.links[id].up ? 'Cut the ' : 'Mend the ') + NAMES[id]); }

const text = (s, x, y, o = {}) => { ng.font = `${o.b ? 700 : 400} ${o.s || (small ? 14 : W > 900 ? 18 : 15)}px ${FONT}`; ng.textAlign = o.a || 'center'; ng.textBaseline = 'middle'; if (o.halo) { ng.strokeStyle = o.halo; ng.lineWidth = 5; ng.lineJoin = 'round'; ng.strokeText(s, x, y); } ng.fillStyle = o.c || C.ink; ng.fillText(s, x, y); };
const rr = (x, y, w, h, r, fill, line, lw = 1) => { ng.beginPath(); ng.roundRect(x, y, w, h, r); if (fill) { ng.fillStyle = fill; ng.fill(); } if (line) { ng.strokeStyle = line; ng.lineWidth = lw; ng.stroke(); } };
function dot(p, x, y, s, dead) {
  ng.fillStyle = p.call ? C.call : C.game; ng.strokeStyle = '#fff'; ng.lineWidth = 1.5; ng.beginPath();
  if (p.call) ng.roundRect(x - s / 2, y - s / 2, s, s, 2); else ng.arc(x, y, s / 2, 0, 7);
  ng.fill(); if (s > 8) ng.stroke();
  if (dead) { ng.strokeStyle = C.bad; ng.lineWidth = 2.5; const r = s * .75; ng.beginPath(); ng.moveTo(x - r, y - r); ng.lineTo(x + r, y + r); ng.moveTo(x + r, y - r); ng.lineTo(x - r, y + r); ng.stroke(); }
}
function laptop([x, y], src, lag) {
  const w = small ? 48 : 70, h = w * 7 / 12;
  rr(x - w / 2 - 3, y - h / 2 - 8, w + 6, h + 6, 4, '#2A3036');
  ng.save(); ng.beginPath(); ng.rect(x - w / 2, y - h / 2 - 5, w, h); ng.clip(); ng.translate(x - w / 2, y - h / 2 - 5);
  if (src) camera(ng, w, lag); else if (video.width) ng.drawImage(video, 0, 0, w, h);
  ng.restore();
  ng.fillStyle = '#9AA5AD'; ng.beginPath(); ng.moveTo(x - w / 2 - 3, y + h / 2 - 1); ng.lineTo(x + w / 2 + 3, y + h / 2 - 1); ng.lineTo(x + w / 2 + 10, y + h / 2 + 6); ng.lineTo(x - w / 2 - 10, y + h / 2 + 6); ng.fill();
}
function router([x, y]) {
  const w = small ? 42 : Math.min(72, H * .125), h = w * 1071 / 1250; rr(x - w / 2 - 4, y - h / 2 - 3, w + 8, h + 6, 9, '#fff', '#B9C5CB');
  if (routerPic.complete && routerPic.naturalWidth) ng.drawImage(routerPic, x - w / 2, y - h / 2, w, h);
}
function drawMap(dt) {
  if (!W) return; const g = ng; g.clearRect(0, 0, W, H);
  const s = small ? 8 : 12;
  // homes
  const home = (y, h, w) => rr(W * .005, y, w, h, 14, 'rgba(255,255,255,.72)', '#A9BAC3');
  home(1, H * .235, headX() + (small ? 38 : 62)); home(H * .755, H * .245 - 1, W * .985);
  // cables
  for (const id in ends) {
    const [[x, y], [u, v]] = ends[id], up = m.links[id].up, home = id === 'home', wide = home ? (m.big ? 26 : 14) : 14;
    const seg = (a, b) => { g.beginPath(); g.moveTo(x + (u - x) * a, y + (v - y) * a); g.lineTo(x + (u - x) * b, y + (v - y) * b); g.stroke(); };
    g.lineCap = 'butt';
    if (hover === id) { g.strokeStyle = 'rgba(29,111,216,.35)'; g.lineWidth = wide + 12; seg(0, 1); }
    for (const [c, w] of [['#6F808B', wide + 3], [up ? '#F4F7F8' : '#D3DADE', wide]]) { g.strokeStyle = c; g.lineWidth = w; const e = 12 / Math.hypot(u - x, v - y); if (up) seg(-e, 1 + e); else { seg(-e, .36); seg(.64, 1 + e); } }
  }
  // provider box with its line of spaces
  const bx = BOX[0] * W, by = BOX[1] * H, bh = BOX[3] * H; rr(bx, by, BOX[2] * W, bh, 12, '#fff', '#8FA1AB', 1.5);
  if (small) ['Your internet', 'provider'].forEach((q, i) => text(q, bx + 8, by + bh / 2 + (i ? 9 : -9), { a: 'left', b: 1 }));
  else ['Your internet', 'provider'].forEach((q, i) => text(q, bx + 16, by + bh / 2 + (i ? 10 : -10), { a: 'left', b: 1, s: 17 }));
  const full = m.line.length >= M.SPACES - 1;
  for (let i = 0; i < M.SPACES; i++) rr(headX() - cell / 2 + i * cell + 1, slotY - cell / 2 - 1, cell - 2, cell + 2, 2, '#EDF1F3', full ? C.bad : '#B4C1C8');
  text(small ? 'Waiting line' : 'The line for the cable to your home', headX() + (small ? 10 : 18), by + 16, { a: 'left', c: C.soft });
  // internet routers
  for (const k of ['a', 'b']) { rr(P[k][0] - 36, P[k][1] - 15, 72, 30, 15, '#fff', '#6F808B', 1.5); text('Router', ...P[k], { b: 1 }); }
  // devices
  laptop(P.fl, true, m.t); router(P.fr); laptop(P.yl); router(P.hr);
  const [cx, cy] = P.yc, cw = small ? 58 : 84; rr(cx - cw / 2, cy - 17, cw, 34, 6, '#23292F'); rr(cx - cw / 2 + 7, cy + 3, cw - 14, 7, 3, '#4B555E');
  const got = Math.min(1, m.saved / 1500); if (got > .01) rr(cx - cw / 2 + 7, cy + 3, Math.max(5, (cw - 14) * got), 7, 3, C.game); g.fillStyle = '#D9E2E7'; g.fillRect(cx - cw / 2 + 8, cy - 8, cw * .45, 3);
  const [sx, sy] = P.gs; for (let i = 0; i < 3; i++) { rr(sx - 30, sy - 26 + i * 17, 60, 15, 3, '#3A444D'); g.fillStyle = m.download ? C.game : '#8896A0'; g.fillRect(sx - 24, sy - 21 + i * 17, 5, 5); g.fillStyle = '#6E7C86'; g.fillRect(sx - 8, sy - 20 + i * 17, 30, 3); }
  // labels
  const ly = H - (small ? 13 : 15);
  text("Friend's laptop", P.fl[0] + (small ? 16 : 0), H * .235 - 13, small ? { s: 14 } : {}); if (!small) text('Router', P.fr[0], H * .235 - 13);
  text('Your laptop', P.yl[0] + (small ? 8 : 0), ly, { b: 1 }); text(small ? 'Router' : 'Your router', P.hr[0], ly); text('Your console', cx, ly); const beside = small || sy < 46; text('Game server', beside ? sx - (small ? 34 : 40) : sx, beside ? sy - 10 : sy - 36, { a: beside ? 'right' : 'center' });
  // packets on cables
  for (const w of m.wires) {
    const f = Math.min(1, (m.t - w.t0) / w.l.delay), [[x, y], [u, v]] = ends[w.l.id];
    // on a bigger cable packets spread over two lanes
    const off = w.l.id === 'home' && m.big ? (w.p.id % 2 ? 6 : -6) : 0;
    w.p.x = x + (u - x) * f + off; w.p.y = y + (v - y) * f; dot(w.p, w.p.x, w.p.y, s);
  }
  // packets waiting
  const k = calm ? 1 : Math.min(1, dt * 14);
  m.line.forEach((p, i) => { const tx = headX() + i * cell, ty = slotY; if (p.x === undefined) { p.x = tx; p.y = ty; } p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; dot(p, p.x, p.y, Math.min(s, cell - 1.5)); });
  // lost packets fall away
  let named = false;
  for (let i = m.drops.length - 1; i >= 0; i--) {
    const d = m.drops[i], age = m.t - d.t; if (age > 1.1) break;
    if (!d.sx) {
      if (d.why === 'no space') { d.sx = Math.min(W - 14, headX() + M.SPACES * cell + 2); d.sy = slotY; }
      else if (d.link) { const [[x, y], [u, v]] = ends[d.link], f = d.f || .3; d.sx = x + (u - x) * f; d.sy = y + (v - y) * f; }
      else { d.sx = d.p.x || P[d.p.node][0]; d.sy = (d.p.y || P[d.p.node][1]); }
      d.dx = d.why === 'no space' ? -(10 + d.p.id * 37 % 90) : (d.p.id * 37 % 40) - 20;
    }
    const x = d.sx + (calm ? 0 : d.dx * age), y = d.sy + (calm ? 0 : 20 * age + 60 * age * age);
    g.globalAlpha = Math.max(0, 1 - Math.max(0, age - .6) * 2); dot(d.p, x, y, s, true); g.globalAlpha = 1;
    if (d.why === 'no space') named = true;
  }
  if (named) text('No space, so dropped', W * .97, small ? by + 16 : H * .69, { a: 'right', b: 1, c: C.bad, halo: small ? '#fff' : '#D3DFE5' });
  // cut marks, hint and key
  for (const id in ends) if (!m.links[id].up) { const [[x, y], [u, v]] = ends[id]; const q = small ? 23 : 25, mx = (x + u) / 2, my = (y + v) / 2; rr(mx - q, my - 12, q * 2, 24, 12, C.bad); text('Cut', mx, my, { b: 1, c: '#fff', s: 14 }); }
  const kx = headX() + (small ? 38 : 34), ky = H * .69; { dot({ call: 1 }, kx, ky, 12); text('Call', kx + 12, ky, { a: 'left' }); dot({}, kx + (W > 900 ? 70 : 60), ky, 12); text('Download', kx + (W > 900 ? 82 : 72), ky, { a: 'left' }); }
  if (hintOn && !(document.documentElement.classList.contains('guided') && window.PrismGuide && PrismGuide.at < 2)) (small ? ['Tap a', 'cable to', 'cut it'] : ['Tap a cable', 'to cut it']).forEach((q, i) => text(q, small ? P.b[0] + 42 : W * .69, H * .3 + (i - .5) * (W > 900 ? 22 : 17), { b: 1, c: C.soft, a: 'left' }));
}
let hintOn = true;

/* ---------- Delay over the last 20 seconds ---------- */
let L = [0, 0], marks = [];
const lg = crisp($('#line'), (w, h) => { L = [w, h]; drawLine(); });
function drawLine() {
  const [w, h] = L; if (!w) return; const g = lg, X = t => w - (m.t - t) / 20 * w, top = 350, Y = d => h - 3 - d / top * (h - 6); g.clearRect(0, 0, w, h);
  const allow = Y(M.ALLOW * M.MS); g.fillStyle = 'rgba(226,69,47,.30)'; g.fillRect(0, 0, w, allow); g.font = `14px ${FONT}`; g.textBaseline = 'middle'; g.fillStyle = '#FFCFC7'; g.textAlign = 'left'; g.fillText('Too late to show', 6, 9);
  for (const k of marks) { const x = X(k.t); if (x < 0) continue; g.fillStyle = 'rgba(255,255,255,.55)'; for (let y = 0; y < h; y += 7) g.fillRect(x, y, 1.5, 4); }
  g.strokeStyle = '#6FB0FF'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); let last = null;
  for (const a of m.arrivals) { const x = X(a.t), y = Y(a.trip * M.MS); if (last === null || a.t - last > .9) g.moveTo(x, y); else g.lineTo(x, y); last = a.t; } g.stroke();
  g.strokeStyle = '#FF7A66'; g.lineWidth = 2.5; for (const d of m.drops) if (d.p.call) { const x = X(d.t); if (x < 3) continue; g.beginPath(); g.moveTo(x - 4, h - 12); g.lineTo(x + 4, h - 4); g.moveTo(x + 4, h - 12); g.lineTo(x - 4, h - 4); g.stroke(); }
}

/* ---------- Earlier tries ---------- */
function setupName() {
  const n = [m.download ? 'Download' : 'No download'], cut = Object.values(m.links).some(l => !l.up);
  if (m.big && m.priority) n.push('both on'); else if (m.big) n.push('bigger'); else if (m.priority) n.push('call first');
  if (cut) return m.download ? 'Cable cut, with download' : 'Cable cut'; return n.join(', ');
}
function watch(dt) {
  if (m.t < setupAt + skip) return;
  staleSum += m.stale * dt; staleN += dt;
  // The worst moment is the one with the most different pieces of old picture on screen.
  const score = m.stale * (1.05 - m.stale) + m.stale * .1;
  if (!worst || score > worst.score + .001) {
    const c = worst ? worst.c : Object.assign(document.createElement('canvas'), { width: 240, height: 140 });
    if (video.width) c.getContext('2d').drawImage(video, 0, 0, 240, 140); worst = { c, score };
  }
}
function keep() {
  if (staleN < 3 || !worst) return;
  const name = setupName();
  const old = tries.findIndex(t => t.name === name), now = { name, c: worst.c, stuck: skip ? Math.round(staleSum / staleN * 100) + '% stuck' : `Stuck ${staleSum.toFixed(1)} s` };
  if (staleSum < .05) now.stuck = '0% stuck';
  if (old < 0) tries.push(now); else tries[old] = now;
  tries = tries.slice(-3); drawTries();
}
function drawTries() {
  const o = $('#tries'); o.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const t = tries[i], li = document.createElement('li'); if (!t) { li.className = 'none'; o.append(li); continue; }
    const d = document.createElement('div'), b = document.createElement('b'); b.textContent = t.name; d.append(b, t.stuck); li.append(t.c, d); o.append(li);
  }
}

/* ---------- Controls ---------- */
function change(fn, cable) {
  keep(); fn(); marks.push({ t: m.t }); marks = marks.slice(-12); setupAt = m.t; skip = cable ? 0 : 4; worst = null; staleSum = staleN = 0; sayAt = -9; hintOn = hintOn && !cable; sync();
}
function sync() {
  $('#dl').textContent = m.download ? 'Stop the download' : 'Start a big download';
  $('#big').setAttribute('aria-pressed', m.big); $('#first').setAttribute('aria-pressed', m.priority); names();
}
$('#dl').onclick = () => change(() => { m.setDownload(!m.download); m.saved = 0; });
$('#big').onclick = () => change(() => m.setBig(!m.big));
$('#first').onclick = () => change(() => m.setPriority(!m.priority));
$('#reset').onclick = () => { m = M.create(); m.saved = 0; setupAt = m.t; skip = 0; worst = null; staleSum = staleN = 0; tries = []; marks = []; troubleAt = null; badFor = 0; sayAt = -9; hintOn = true; sync(); drawTries(); };

/* The message is read from what the packets did in the last few seconds. */
const SPAN = 5; // seconds
function talk() {
  // After a button press, count only packets since the press.
  const s = m.since(Math.max(m.t - SPAN, skip ? setupAt + 1 : 0)), sent = s.arrived + s.full + s.cut, bad = m.stale > .15; let a, b;
  if (!sent) return;
  const age = m.t - setupAt, path = m.routeUp();
  if (bad && troubleAt === null && badFor > .4) troubleAt = m.t;
  const anyCut = Object.values(m.links).some(l => !l.up);
  if (!path) { a = 'Nothing can get through.'; b = 'There is no working path between the two laptops, so the picture is stuck. Mend a cable.'; }
  else if (troubleAt !== null && m.t - troubleAt < 9 && bad) { a = 'The internet still works. So why did the call freeze?'; b = 'Follow the blue packets to find out.'; }
  else if (s.cut && !anyCut) { a = 'The cable works again.'; b = 'The routers have a path to your laptop, so new packets can get through.'; }
  else if (s.cut) { a = age < 2 ? 'Packets are getting lost at the cut.' : 'The packets found another way.'; b = `${s.cut} call packet${s.cut === 1 ? ' was' : 's were'} lost before the routers changed the path.`; }
  else if (m.download && !(m.links.game.up && m.links.console.up) && !s.late && !s.full && !bad) { a = "The download can't get through."; b = 'So no line forms, and the call has the cable to your home to itself.'; }
  else if (s.full + s.late > 0) {
    a = s.late > s.full ? 'Call packets are stuck in the long line.' : 'The line is full, so packets get dropped.';
    b = `Of the last ${sent} call packets, ${[s.late && s.late + ' came too late', s.full && s.full + (s.full === 1 ? ' was' : ' were') + ' dropped'].filter(Boolean).join(' and ')}. Their tiles stay old.`;
  } else if (m.stale > .05) return;
  else if (m.download && age > 4) {
    if (m.priority && m.line.length > 5) { a = 'The call skips the line.'; b = `Every call packet got through. The download still got ${Math.round(s.game / (s.game + s.arrived) * 100)}% of the space on the cable to your home.`; }
    else if (m.line.length > 5) { a = 'The line is long, but the call is getting through.'; b = `Call packets now take ${Math.round(s.delay)} ms. They were on time, but keep watching the line.`; }
    else { a = 'The download is speeding up.'; b = 'Watch the line at your internet provider.'; }
  } else if (m.download) { a = 'The download has started.'; b = 'Watch the line at your internet provider.'; }
  else if (age < 6 && marks.length) { a = 'The call is getting through.'; b = `Call packets take about ${Math.round(s.delay || 0)} ms to reach you.`; }
  else if (anyCut) { a = 'One cable is cut, but the call gets through.'; b = `Call packets take about ${Math.round(s.delay || 0)} ms on the path they use now.`; }
  else { a = 'Keep the call going.'; b = marks.length ? `Call packets take about ${Math.round(s.delay || 0)} ms. Every piece of the picture is arriving in time.` : "Each blue packet carries some tiles of your friend's picture."; }
  if ($('.say strong').textContent !== a || $('.say span').textContent !== b) say(a, b);
}
m.saved = 0;
let prev = 0, msAt = 0;
function tick(now) {
  const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now;
  m.advance(dt); badFor = m.stale > .15 ? badFor + dt : 0;
  m.saved += m.gotGame.filter(t => t > m.t - dt).length;
  drawVideo(); watch(dt); drawMap(dt); drawLine();
  if (now - msAt > 250) { msAt = now; const a = m.arrivals[m.arrivals.length - 1]; $('#ms').textContent = a && m.t - a.t < 1 ? Math.round(a.trip * M.MS) + ' ms' : 'No packets'; $('#ms').style.fontSize = a && m.t - a.t < 1 ? '' : '17px'; }
  if (m.t - sayAt > 1.8) { sayAt = m.t; talk(); }
  requestAnimationFrame(tick);
}
place(); sync(); drawTries(); requestAnimationFrame(tick);
