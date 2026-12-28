// Runs the races: hands work out, times it with performance.now(), draws what comes back.
const base = $('#base'), g = base.getContext('2d'), over = $('#over'), go = $('#go');
const INK = ['#2F8FFF', '#FF9F1C', '#22B573', '#E0529C', '#8F6BFF', '#17B8C4', '#E5533D', '#B5A300'];
const GPU_INK = '#17B26A';
let who = '1', job = 'picture', P = null, C = null, gpu = null, gpuNote = '', run = null, runNo = 0, ready = false, crash = false;
const best = {};                       // latest finished race for each setup, e.g. best['picture/4']
const pages = { picture: document.createElement('canvas'), chain: document.createElement('canvas') };
const order = tileOrder();
const cores = navigator.hardwareConcurrency || 0;
const now = () => performance.now();

/* ---------- pictures ---------- */
function blankPicture(draft) { // the rough sample the page made while measuring this device
  const s = pages.sample || (pages.sample = document.createElement('canvas')), p = pages.picture;
  if (draft) { s.width = 160; s.height = 100; s.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(draft), 160, 100), 0, 0);
    const c = document.createElement('canvas'); c.width = 48; c.height = 30; c.getContext('2d').drawImage(s, 0, 0, 48, 30); pages.sample = c; }
  p.width = P.W; p.height = P.H; const c = p.getContext('2d');
  c.imageSmoothingEnabled = false; c.drawImage(pages.sample, 0, 0, P.W, P.H); c.fillStyle = 'rgba(12,18,27,.5)'; c.fillRect(0, 0, P.W, P.H);
}
const CW = 1200, CH = 750, S = 345, bxy = (x, y) => [CW / 2 + x * S, CH / 2 - y * S];
function blankChain() {
  const p = pages.chain; p.width = CW; p.height = CH; const c = p.getContext('2d');
  c.fillStyle = '#0E1621'; c.fillRect(0, 0, CW, CH);
  for (const [x, y, pull] of MAGNETS) {
    const [a, b] = bxy(x, y), r = 90 * pull + 10; let q = c.createRadialGradient(a, b, r * .5, a, b, r * 3.2);
    q.addColorStop(0, 'rgba(120,160,200,.22)'); q.addColorStop(1, 'rgba(120,160,200,0)'); c.fillStyle = q; c.beginPath(); c.arc(a, b, r * 3.2, 0, 7); c.fill();
    q = c.createLinearGradient(a - r, b - r, a + r, b + r); q.addColorStop(0, '#C9D3DC'); q.addColorStop(.5, '#7B8894'); q.addColorStop(1, '#46525E');
    c.fillStyle = q; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill();
    c.fillStyle = '#5D6974'; c.beginPath(); c.arc(a, b, r * .72, 0, 7); c.fill();
  }
}
function trail(c, pts, from, to, style, width) { c.beginPath(); for (let i = from; i <= to; i++) { const q = bxy(pts[2 * i], pts[2 * i + 1]); c.lineTo(q[0], q[1]); } c.strokeStyle = style; c.lineWidth = width; c.stroke(); }
function glow(pts, from, to) { // finished trail: bright where the ball was slow, like a long photograph
  const c = pages.chain.getContext('2d'); c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';
  for (let i = from; i < to; i += 4) {
    const j = Math.min(to, i + 4), v = Math.hypot(pts[2 * j] - pts[2 * i], pts[2 * j + 1] - pts[2 * i + 1]) / (j - i) * 50, h = Math.min(1, v / 1.5);
    trail(c, pts, i, j, `rgba(${255 - 175 * h | 0},${150 + 20 * h | 0},${60 + 195 * h | 0},.34)`, 1.7);
  }
  c.restore();
}
function show() { const p = pages[job]; if (base.width !== p.width || base.height !== p.height) { base.width = p.width; base.height = p.height; } g.drawImage(p, 0, 0); }

/* ---------- overlay: who is working on what ---------- */
let oW = 1, oH = 1; const o = crisp(over, (w, h) => { oW = w; oH = h; overlay(); });
function overlay() {
  o.clearRect(0, 0, oW, oH); if (!run) return;
  const t = now();
  if (run.job === 'picture') {
    const tw = oW / COLS, th = oH / ROWS;
    for (const f of run.flash) { const a = 1 - (t - f.at) / 380; if (a > 0) { o.globalAlpha = a * .55; o.fillStyle = f.ink; o.fillRect(f.x * tw, f.y * th, tw, th); } }
    run.flash = run.flash.filter(f => t - f.at < 380);
    for (const w of run.now) if (w) {
      const x = w.x * tw, y = w.y * th; o.globalAlpha = calm ? .5 : .5 + .14 * Math.sin((t - w.at) / 90); o.fillStyle = w.ink; o.fillRect(x, y, tw, th);
      o.globalAlpha = 1; o.strokeStyle = w.ink; o.lineWidth = 3; o.strokeRect(x + 1.5, y + 1.5, tw - 3, th - 3);
      if (w.n) { o.fillStyle = '#fff'; o.font = `700 ${Math.min(20, th * .55)}px "Atkinson Hyperlegible",sans-serif`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(w.n, x + tw / 2, y + th / 2 + 1); }
    }
  } else if (run.pts.length > 2) {
    o.save(); o.scale(oW / CW, oH / CH); o.lineJoin = o.lineCap = 'round';
    const n = run.pts.length / 2 - 1; trail(o, run.pts, Math.max(run.legFrom, n - 700), n, run.ink, 4);
    const [x, y] = bxy(run.pts[2 * n], run.pts[2 * n + 1]); o.fillStyle = '#fff'; o.strokeStyle = run.ink; o.lineWidth = 6; o.beginPath(); o.arc(x, y, 13, 0, 7); o.fill(); o.stroke(); o.restore();
  }
  o.globalAlpha = 1;
}

/* ---------- lanes: a strip of time for each worker ---------- */
let lW = 1, lH = 1; const lc = crisp($('#lanes'), (w, h) => { lW = w; lH = h; lanes(); });
let shown = null; // the race whose lanes are on show
function laneBox() { const n = shown && !shown.idle ? shown.lanes : who === 'gpu' ? 1 : +who, h = n > 4 ? 14 : 22; $('#lanes').style.height = n * h + 'px'; }
function lanes() {
  lc.clearRect(0, 0, lW, lH);
  const r = shown, isGpu = r ? r.who === 'gpu' : who === 'gpu', n = r ? r.lanes : isGpu ? 1 : +who, h = lH / n, x0 = isGpu ? 40 : 24, W = lW - x0;
  const span = Math.max(TARGET * 1.12, r ? r.t * 1.02 : 0), X = t => x0 + W * Math.min(1, t / span);
  lc.font = `700 ${h > 18 ? 15 : 14}px "Atkinson Hyperlegible",sans-serif`; lc.textBaseline = 'middle'; lc.textAlign = 'left';
  for (let i = 0; i < n; i++) {
    const y = i * h + 2, hh = h - 4, ink = isGpu ? GPU_INK : INK[i];
    lc.fillStyle = '#1B1D21'; lc.fillText(isGpu ? 'GPU' : i + 1, 4, y + hh / 2 + 1);
    lc.fillStyle = '#F1F4F4'; lc.fillRect(x0, y, W, hh);
    if (!r) continue;
    lc.fillStyle = '#CBD4D6'; lc.fillRect(x0, y, X(r.t) - x0, hh);
    lc.fillStyle = ink;
    for (const b of r.blocks) if (b[0] === i) { const a = X(b[1]), z = X(b[2]); lc.fillRect(a, y, Math.max(1, z - a - (z - a > 3 ? .8 : 0)), hh); }
    const w = r.now && r.now[i]; if (w) { const a = X((w.at - r.t0) / 1000); lc.fillRect(a, y, Math.max(1, X(r.t) - a), hh); }
  }
}

/* ---------- earlier races ---------- */
const label = w => w === 'gpu' ? 'GPU' : w === '1' ? '1 worker' : w + ' workers';
let newest = '';
function list() {
  const all = Object.values(best), top = Math.max(1, ...all.map(r => r.seconds));
  $('#runs').innerHTML = [['picture', 'One big picture (parallel)'], ['chain', 'A chain of steps (sequential)']].map(([j, name]) => {
    const rows = ['1', '2', '4', '8', 'gpu'].map(w => best[j + '/' + w]).filter(Boolean); if (!rows.length) return '';
    const b = best[j + '/1'];
    return `<h2>${name}</h2><ol>` + rows.map(r => `<li class="${j + '/' + r.who === newest ? 'new ' : ''}${r.done < 1 ? 'cut' : ''}"><span>${label(r.who)}</span><span class="bar"><i style="width:${(r.seconds / top * 46).toFixed(1)}%"></i>${secs(r.seconds)} s${r.done < 1 ? `, ${Math.floor(r.done * 100)}% done` : b && r !== b ? ` (${times(b.seconds / r.seconds)}×)` : ''}</span></li>`).join('') + '</ol>';
  }).join('') || '<p class="none">Finished races are listed here.</p>';
}

/* ---------- a race ---------- */
function begin() {
  const isGpu = who === 'gpu', n = isGpu ? 1 : +who;
  if (job === 'picture') blankPicture(); else blankChain();
  show(); newest = ''; list();
  shown = run = { id: ++runNo, job, who, lanes: n, blocks: [], now: Array(n).fill(null), flash: [], t: 0, next: 0, back: 0, pts: job === 'chain' ? BALL0.slice(0, 2) : [], legFrom: 0, ink: isGpu ? GPU_INK : INK[0], state: BALL0 };
  laneBox(); setBusy(true);
  say(job === 'picture' ? 'Drawing' : 'Following the ball', job === 'picture' ? (isGpu ? 'The GPU is working out every dot.' : 'Each worker takes a square, finishes it, then takes the next one.') : 'Each step starts where the last step stopped.');
  run.t0 = now();
  if (isGpu) (job === 'picture' ? gpuPicture : gpuChain)(run);
  else if (job === 'picture') for (let i = 0; i < n; i++) giveTile(i);
  else giveLeg();
  requestAnimationFrame(tick);
}
function tick() { if (!run) return; run.t = (now() - run.t0) / 1000; paint(); requestAnimationFrame(tick); }
function paint() {
  const r = run || shown; if (r) { $('#clock').textContent = run ? r.t.toFixed(1) : secs(r.t);
    const c = $('#count'); c.hidden = !run && r.job === 'picture'; c.textContent = r.job === 'picture' ? `${r.back} of ${order.length} squares` : `${million((r.pts.length / 2 - 1) * C.K)} steps`; }
  overlay(); lanes();
}
function giveTile(i) {
  if (run.next >= order.length) { run.now[i] = null; return; }
  const id = run.next++, [x, y] = order[id]; run.now[i] = { x, y, at: now(), ink: INK[i], n: i + 1 };
  pool[i].postMessage({ t: 'tile', run: run.id, id, x: x * P.k, y: y * P.k, w: P.k, h: P.k, W: P.W, H: P.H, rays: P.rays });
}
function giveLeg() { // only one worker can be told where the ball is, because only one spot is known
  const i = run.next++ % run.lanes; run.now[i] = { at: now() }; run.ink = INK[i];
  pool[i].postMessage({ t: 'leg', run: run.id, state: run.state, points: LEG_POINTS, K: C.K, dt: C.dt });
}
function endBlock(i) { const w = run.now[i]; run.blocks.push([i, (w.at - run.t0) / 1000, (now() - run.t0) / 1000]); run.now[i] = null; return w; }
function dropLeg() { const n = run.pts.length / 2 - 1; glow(run.pts, run.legFrom, n); run.legFrom = n; g.drawImage(pages.chain, 0, 0); }
function stamp(x, y) { g.drawImage(pages.picture, x * P.k, y * P.k, P.k, P.k, x * P.k, y * P.k, P.k, P.k); }
function onMessage(i, m) {
  if (m.t === 'measure') return measured(m);
  if (m.t === 'warm') return warmed();
  if (!run || m.run !== run.id) return;
  if (m.t === 'tile') {
    const [x, y] = order[m.id]; pages.picture.getContext('2d').putImageData(new ImageData(m.px, P.k, P.k), x * P.k, y * P.k); stamp(x, y);
    const w = endBlock(i); run.flash.push({ x, y, at: now(), ink: w.ink }); run.back++;
    if (run.back === order.length) finish(1); else giveTile(i);
  } else {
    run.pts.push(...m.part);
    if (m.t === 'leg') { run.state = m.state; endBlock(i); dropLeg(); if (++run.back === LEGS) finish(1); else giveLeg(); }
  }
}
// Let the page draw and take taps between GPU batches, without waiting for a screen refresh.
const later = (() => { const c = new MessageChannel(); let q = []; c.port1.onmessage = () => { const f = q.shift(); f && f(); }; return f => { q.push(f); c.port2.postMessage(0); }; })();
function gpuPicture(r) {
  let k = 1; const p = pages.picture.getContext('2d'); gpu.size(P.W, P.H);
  const step = () => {
    if (run !== r) return;
    const t = now(), list = order.slice(r.back, r.back + k);
    try { gpu.squares(list, P); } catch (e) { gpu.lost = true; } if (gpu.lost) return gpuGone();
    for (const [x, y] of list) { p.drawImage(gpu.cv, x * P.k, y * P.k, P.k, P.k, x * P.k, y * P.k, P.k, P.k); stamp(x, y); }
    const ms = now() - t; r.blocks.push([0, (t - r.t0) / 1000, (now() - r.t0) / 1000]); r.back += list.length;
    if (r.back === order.length) return finish(1);
    k = Math.max(1, Math.min(64, Math.round(k * Math.min(4, 24 / Math.max(.2, ms))))); later(step);
  };
  step();
}
function gpuChain(r) {
  let k = 1;
  const step = () => {
    if (run !== r) return;
    const t = now(), left = C.points - (r.pts.length / 2 - 1); let out;
    try { out = gpu.links(r.state, Math.min(k, left), C.K, C.dt); } catch (e) { gpu.lost = true; } if (gpu.lost) return gpuGone();
    for (const s of out) r.pts.push(s[0], s[1]); r.state = out[out.length - 1];
    const ms = now() - t, n = r.pts.length / 2 - 1; r.blocks.push([0, (t - r.t0) / 1000, (now() - r.t0) / 1000]);
    if (n - r.legFrom >= LEG_POINTS) dropLeg();
    if (n >= C.points) return finish(1);
    if (now() - r.t0 > TARGET * 3000) return finish(n / C.points);
    k = Math.max(1, Math.min(BATCH, Math.round(k * Math.min(4, 30 / Math.max(.2, ms))))); later(step);
  };
  step();
}
function gpuGone() { gpu = null; gpuNote = 'The GPU stopped answering, so that choice is switched off.'; run = shown = null; who = '1'; $('#who-1').checked = true; setBusy(false); say('The GPU stopped answering', 'Try the CPU workers.'); lanes(); overlay(); }
function finish(done) {
  const r = run; r.t = r.seconds = (now() - r.t0) / 1000; if (r.job === 'chain') dropLeg();
  Object.assign(r, measure(r.blocks, r.seconds), { done, total: r.job === 'picture' ? order.length : C.steps, now: null });
  run = null; const key = r.job + '/' + r.who; best[key] = r; newest = key; delete r.idle;
  setBusy(false); paint(); list();
  say(...explain(r, r.who === '1' ? null : best[r.job + '/1'], { cores, fakeGpu: gpu && gpu.fake }));
}
function stop() { run = shown = null; if (job === 'picture') blankPicture(); else blankChain(); show(); $('#count').hidden = true; $('#clock').textContent = '0.0'; setBusy(false); overlay(); lanes(); ask(); }

/* ---------- controls ---------- */
const pool = makeWorkers(8, onMessage, () => { crash = true; say('This browser blocked the workers', 'Try another browser, such as Chrome, Edge, Firefox or Safari.'); });
function ask() {
  if (!ready) return;
  const w = who === 'gpu' ? 'Can the GPU finish this' : 'Can more workers finish this';
  if (job === 'picture') say(`${w} picture sooner?`, who === 'gpu' ? 'Same picture, but the GPU works it out instead of the CPU.' : 'The CPU draws it square by square. Pick how many workers, then press Start.');
  else say(`${w} chain sooner?`, 'A ball swings over six magnets. Each tiny step starts where the last one stopped.');
}
function setBusy(on) {
  go.textContent = on ? 'Stop' : 'Start'; go.disabled = !ready;
  for (const i of document.querySelectorAll('.seg input')) i.disabled = on || (i.value === 'gpu' && (!gpu || (job === 'chain' && !gpu.chain)));
  let n = $('#note'); if (!n) { n = document.createElement('p'); n.id = 'note'; n.className = 'none'; $('#who').append(n); }
  const why = !ready ? '' : !gpu ? gpuNote : job === 'chain' && !gpu.chain ? 'This GPU can\'t pass exact answers from step to step here, so it sits this job out.' : '';
  $('.side').append(n); n.textContent = why; n.hidden = !why;
}
seg('#job', 'Job', 'job', [['picture', 'One big picture'], ['chain', 'A chain of steps']], job, v => {
  job = v; if (who === 'gpu' && v === 'chain' && gpu && !gpu.chain) { who = '1'; $('#who-1').checked = true; }
  shown = null; $('#count').hidden = true; $('#clock').textContent = '0.0'; laneBox(); setBusy(false); if (P) { show(); overlay(); lanes(); } ask();
});
seg('#who', 'Workers', 'who', [['1', '1'], ['2', '2'], ['4', '4'], ['8', '8'], ['gpu', 'GPU']], who, v => {
  who = v; shown = null; $('#count').hidden = true; $('#clock').textContent = '0.0'; laneBox(); lanes(); ask();
});
document.querySelectorAll('#who input').forEach(i => i.setAttribute('aria-label', label(i.value)));
go.addEventListener('click', () => run ? stop() : begin());

/* ---------- getting ready: measure, then warm everything up, all off the clock ---------- */
let warmLeft = 7;
function measured(m) {
  P = planPicture(m.usPerRay); C = planChain(m.nsPerStep); blankPicture(m.draft); blankChain(); show();
  $('#size').textContent = `When it opened, the page timed a small sample here. The picture is ${P.W} by ${P.H} dots with ${P.rays} rays of light for each dot, and the chain is ${million(C.steps)} steps.`;
  for (let i = 1; i < 8; i++) pool[i].postMessage({ t: 'warm' });
}
function warmed() {
  if (--warmLeft) return;
  const open = () => { if (ready || crash) return; ready = true; setBusy(false); ask(); };
  gpuNote = 'The GPU is still getting ready.'; setTimeout(open, 2500);
  makeGpu((x, why) => { gpu = x && !x.fake ? x : null; gpuNote = x && x.fake ? "This browser isn't using a real graphics chip here, so the GPU choice is switched off." : why || ''; open(); if (!run) setBusy(false); });
}
laneBox(); setBusy(false); list();
pool[0].postMessage({ t: 'measure' });
