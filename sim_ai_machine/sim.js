(() => {
  const { S } = Model, cfg = { ai: 'big', chips: 3, memory: 'normal', math: 'normal' };
  const BLUE = '#6FB7E9', cv = $('#cv'), pads = $('#pads'), go = $('#go');
  const card = new Image(), stick = new Image(); card.src = '../shared/photos/gpu_face.webp'; stick.src = '../shared/photos/ram.webp'; card.onload = stick.onload = () => draw();
  let m = null, on = false, runs = [], qa = 0, words = Answers[0][1].split(' '), told = 0, G = null, dots = [], carry = { memory: 0, ram: 0 }, shown = -1, W = 0, H = 0;
  // Each block is 1 GB. The little number on it is only there to say "this is made of numbers".
  let seed = 11; const digits = Array.from({ length: 48 }, () => { seed = seed * 16807 % 2147483647; const v = seed / 2147483647; return (v < .5 ? '-' : '') + '.' + String(Math.floor(v * 90 + 10)); });

  // ---- layout: memory chips in a row, a road down to the math part, ordinary RAM to the right ----
  function lay() {
    const v = W < 520, pad = v ? 8 : 16, ramW = Math.round(W * (v ? .27 : .24)), cardW = W - ramW - (v ? 14 : 34);
    const low = !v && H < 380, top = v ? 30 : low ? 60 : 96, cols = 3, gap = v ? 6 : 12, cw = (cardW - pad * 2 - gap * (cols - 1)) / cols, avail = H - top, mh = Math.max(v ? 88 : low ? 88 : 116, avail * .29), ch = Math.min(avail * .235, v ? 66 : 92, (avail - mh - gap - (v ? 16 : 28)) / 2);
    const chips = Array.from({ length: S.chips }, (_, i) => ({ x: pad + (i % cols) * (cw + gap), y: top + 10 + Math.floor(i / cols) * (ch + gap), w: cw, h: ch }));
    const y1 = chips[3].y + ch, my = H - mh, roadY = y1 + (v ? 6 : 10);
    G = { v, low, pad, cardW, top, chips, cw, ch, ram: { x: W - ramW, y: top, w: ramW, h: H - top - (v ? 0 : 0) }, road: { y0: roadY, y1: my, x: cardW / 2 }, math: { x: pad, y: my, w: cardW - pad * 2, h: H - my - pad } };
    pads.innerHTML = ''; chips.forEach((c, i) => { const b = document.createElement('button'); b.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`; b.onclick = () => setChips(i < cfg.chips ? Math.max(1, i === cfg.chips - 1 ? i : i + 1) : i + 1); pads.append(b); }); names();
  }
  const names = () => [...pads.children].forEach((b, i) => b.setAttribute('aria-label', i < cfg.chips ? (i === cfg.chips - 1 && i ? `Memory chip ${i + 1}. Take it off` : `Memory chip ${i + 1}`) : `Empty place ${i + 1}. Add memory up to here`));
  const cells = (c, n) => { const cols = 4, rows = 2, g = 3, w = (c.w - 10 - g * (cols - 1)) / cols, h = (c.h - 10 - g * (rows - 1)) / rows; return { x: c.x + 5 + (n % cols) * (w + g), y: c.y + 5 + Math.floor(n / cols) * (h + g), w, h }; };
  function block(g, r, i, hot) { g.fillStyle = hot ? '#fff' : BLUE; g.fillRect(r.x, r.y, r.w, r.h); if (r.w > 21 && r.h > 13) { g.fillStyle = '#10222F'; g.font = `700 ${Math.min(15, r.w * .42)}px 'Atkinson Hyperlegible',sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(digits[i], r.x + r.w / 2, r.y + r.h / 2 + 1); } }
  function overCell(n) { const r = G.ram, cols = G.v ? 4 : 4, g = 3, x0 = r.x + 8, w = (r.w - 16 - g * (cols - 1)) / cols, h = Math.min(G.v ? 15 : 22, w * .8), y0 = r.y + (G.v ? 72 : 116); return { x: x0 + (n % cols) * (w + g), y: y0 + Math.floor(n / cols) * (h + g), w, h }; }

  function draw() {
    if (!G) return; const g = cv.getContext('2d'), sp = Model.split(cfg), f = G.v ? 14 : 16; g.clearRect(0, 0, W, H);
    const text = (t, x, y, c = '#EDF2F5', a = 'left', b = 700, s = f) => { g.font = `${b} ${s}px 'Atkinson Hyperlegible',sans-serif`; g.fillStyle = c; g.textAlign = a; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); };
    // the card: its photo, then a look inside
    const pw = G.v || G.cardW < 500 || !card.naturalWidth ? 0 : G.low ? 54 * card.naturalWidth / card.naturalHeight : 180; if (pw) g.drawImage(card, 0, 0, pw, pw * card.naturalHeight / card.naturalWidth);
    const lx = G.v ? 2 : pw ? pw + 12 : 4, ly = G.v ? 20 : G.low ? 24 : 58; text('Inside the graphics card', lx, ly, '#1B1D21', 'left', 700, G.v ? 15 : 19);
    text(`${Model.price(cfg)} coin${Model.price(cfg) === 1 ? '' : 's'}`, G.cardW, ly, '#1B1D21', 'right', 700, G.v ? 15 : 19);
    if (!G.v) text(`Room for ${cfg.chips * S.chip} GB. Tap a space to add more.`, lx, ly + 24, '#3E4852', 'left', 400, 16);
    g.fillStyle = '#1E2730'; g.beginPath(); g.roundRect(0, G.top, G.cardW, H - G.top, 10); g.fill();
    const at = m && on ? m.read : -1;
    G.chips.forEach((c, i) => {
      if (i < cfg.chips) { g.fillStyle = '#0B0F13'; g.fillRect(c.x, c.y, c.w, c.h); g.strokeStyle = '#74818C'; g.lineWidth = 1; g.strokeRect(c.x + .5, c.y + .5, c.w - 1, c.h - 1);
        for (let k = 0; k < 8; k++) { const n = i * 8 + k, r = cells(c, k); if (n < sp.onCard) block(g, r, n, at >= n && at < n + 1); else { g.fillStyle = '#232D36'; g.fillRect(r.x, r.y, r.w, r.h); } } }
      else { g.setLineDash([5, 5]); g.strokeStyle = '#8996A1'; g.lineWidth = 1.5; g.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2); g.setLineDash([]); text('+ 8 GB', c.x + c.w / 2, c.y + c.h / 2 + 6, '#C6D0D7', 'center'); }
    });
    // the road from memory to math: four times the speed is drawn four times as wide
    const rw = G.road.w = (cfg.memory === 'fast' ? 4 : 1) * (G.v ? 15 : 26); g.fillStyle = '#3A4854'; g.fillRect(G.road.x - rw / 2, G.road.y0, rw, G.road.y1 - G.road.y0);
    // the math part
    const M = G.math, n = cfg.math === 'fast' ? 64 : 16, cols = cfg.math === 'fast' ? 16 : 8, rows = n / cols, gp = 4, uy = M.y + (G.v ? 24 : 32), uw = (M.w - 16 - gp * (cols - 1)) / cols, uh = (M.h - (uy - M.y) - 8 - gp * (rows - 1)) / rows, busy = m && on ? 1 - live.idle : 0;
    g.fillStyle = '#2C3843'; g.fillRect(M.x, M.y, M.w, M.h);
    text('Math part', M.x + 8, M.y + (G.v ? 17 : 22)); if (m && told) text(`waiting ${Math.round(Model.waiting(m).idle * 100)}% of the time`, M.x + M.w - 8, M.y + (G.v ? 17 : 22), '#EDF2F5', 'right', 400);
    for (let i = 0; i < n; i++) { const lit = ((i * 0.618 + live.turn) % 1) < busy; g.fillStyle = lit ? BLUE : '#46535F'; g.fillRect(M.x + 8 + (i % cols) * (uw + gp), uy + Math.floor(i / cols) * (uh + gp), uw, uh); }
    // leftovers in ordinary RAM
    const r = G.ram; g.globalAlpha = sp.over ? 1 : .45;
    if (stick.naturalWidth) { g.save(); g.translate(r.x + r.w / 2, r.y + (G.v ? 12 : 22)); g.rotate(Math.PI / 2); const hh = r.w, ww = hh * stick.naturalWidth / stick.naturalHeight; g.drawImage(stick, -ww / 2, -hh / 2, ww, hh); g.restore(); }
    const cy = r.y + (G.v ? 40 : 66); text(G.v || r.w < 130 ? "PC's RAM" : "Computer's RAM", r.x + (G.v ? 0 : 4), cy, '#1B1D21', 'left', 700, G.v ? 13.5 : 16); text(sp.over ? `${sp.over} GB didn't fit` : 'Not needed', r.x + (G.v ? 0 : 4), cy + (G.v ? 17 : 22), '#1B1D21', 'left', 400, G.v ? 14 : 16);
    g.globalAlpha = 1;
    if (sp.over) {
      const last = overCell(sp.over - 1), first = overCell(0); g.fillStyle = '#0B0F13'; g.fillRect(r.x + 3, first.y - 5, r.w - 6, last.y + last.h - first.y + 10);
      for (let i = 0; i < sp.over; i++) block(g, overCell(i), sp.onCard + i, at >= sp.onCard + i && at < sp.onCard + i + 1);
      const y = M.y + M.h * .62, under = last.y + last.h + 5, side = y < under + 8, x = side ? r.x + 3 : r.x + r.w / 2, y0 = side ? y : under; // in a short window the wire leaves from the side, so it never crosses the numbers
      G.slow = { x, y, y0, end: M.x + M.w }; g.strokeStyle = '#1E2730'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y); g.lineTo(G.cardW - 2, y); g.stroke(); g.strokeStyle = '#3A4854'; g.beginPath(); g.moveTo(G.cardW, y); g.lineTo(M.x + M.w, y); g.stroke();
    }
    g.fillStyle = BLUE; const q = G.v ? 6 : 8;
    for (const d of dots) { let x, y; if (d.k === 'memory') { x = G.road.x + d.o * (rw - q); y = G.road.y0 + d.t * (G.road.y1 - G.road.y0); } else if (G.slow) { const a = G.slow.y - G.slow.y0, b = G.slow.x - G.slow.end, s = d.t * (a + b); x = G.slow.x - Math.max(0, s - a); y = G.slow.y0 + Math.min(a, s); } else continue; g.fillRect(x - q / 2, y - q / 2, q, q); }
  }

  // ---- controls ----
  const change = (line, more) => { if (on) halt(); m = null; dots = []; told = 0; live.idle = 1; $('#a').textContent = ''; $('#rate').textContent = ''; $('#unit').textContent = ''; names(); draw(); say(line, more); };
  function fits() { const s = Model.split(cfg); return s.over ? `The AI is ${s.size} GB and the card holds ${cfg.chips * S.chip} GB. Will it still answer?` : 'The whole AI fits on the card. Make a guess, then press Ask.'; }
  function setChips(n) { cfg.chips = n; change(`${n * S.chip} GB of memory on the card.`, fits()); }
  seg('#ai', 'AI', 'ai', [['small', 'Small, 8 GB'], ['big', 'Big, 40 GB']], cfg.ai, v => { cfg.ai = v; change(v === 'big' ? 'The big AI.' : 'The small AI.', v === 'big' ? fits() : 'Small ones are easier to fit, but they usually get more answers wrong.'); });
  seg('#memory', 'Memory speed', 'memory', [['normal', 'Normal'], ['fast', '4 times as fast']], cfg.memory, v => { cfg.memory = v; change(v === 'fast' ? 'Memory that reads four times as fast.' : 'Back to normal memory.', 'Make a guess, then press Ask.'); });
  seg('#math', 'Math speed', 'math', [['normal', 'Normal'], ['fast', '4 times as fast']], cfg.math, v => { cfg.math = v; change(v === 'fast' ? 'A math part that works four times as fast.' : 'Back to the normal math part.', 'Make a guess, then press Ask.'); });
  $('#other').onclick = () => { if (on) halt(); qa = (qa + 1) % Answers.length; words = Answers[qa][1].split(' '); $('#q').textContent = Answers[qa][0]; $('#a').textContent = ''; m = null; $('#rate').textContent = $('#unit').textContent = ''; draw(); };
  const live = { idle: 1, turn: 0 };
  function halt() { on = false; go.textContent = 'Ask'; $('#a').classList.remove('on'); dots = []; if (m && m.words > 1) keep(); draw(); }
  function start() { m = Model.machine({ ...cfg }); on = true; told = 0; shown = -1; dots = []; carry = { memory: 0, ram: 0 }; go.textContent = 'Stop'; $('#a').textContent = ''; $('#a').classList.add('on'); $('#rate').textContent = ''; $('#unit').textContent = ''; say('Working on the first word.', 'Every number in the AI gets used for each word.'); }
  go.onclick = () => on ? halt() : start();

  const num = r => r < 9.5 ? (Math.round(r * 10) / 10).toFixed(1) : String(Math.floor(r + .2));
  const title = c => `${c.ai === 'big' ? 'Big' : 'Small'} AI, ${c.chips * S.chip} GB` + (c.memory === 'fast' ? ', fast memory' : '') + (c.math === 'fast' ? ', fast math' : '');
  function keep() { const k = JSON.stringify(m.cfg), r = Model.rate(m); runs = [{ k, r, c: m.cfg }, ...runs.filter(x => x.k !== k)].slice(0, 4); const top = Math.max(...runs.map(x => x.r)); $('#runs').replaceChildren(...runs.map(x => { const li = document.createElement('li'); li.innerHTML = `<span>${title(x.c)}</span><span><i style="width:${Math.max(1, x.r / top * 100)}%"></i></span><b>${num(x.r)}</b>`; return li; })); }
  function result() {
    const w = Model.waiting(m), r = num(Model.rate(m)), p = Math.round(w.idle * 100);
    const why = w.on === 'ram' ? `The math part spent ${p}% of its time waiting for the ${m.over} GB that didn't fit on the card.` : w.on === 'memory' ? `The math part spent ${p}% of its time waiting for numbers to come out of memory.` : `Now the numbers arrive so quickly that the memory has to wait for the math part.`;
    say(`${r} words per second.`, why);
  }

  // ---- clock ----
  let last = performance.now();
  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (on && m) {
      const i0 = m.idle.memory + m.idle.ram, a = { ...m.moved }, t0 = m.t; m.run(dt);
      const idle = (m.idle.memory + m.idle.ram - i0) / Math.max(1e-6, m.t - t0); live.idle += (Math.min(1, idle) - live.idle) * .15; live.turn = (live.turn + .037) % 1;
      // one moving square stands for 12 GB read
      for (const k of ['memory', 'ram']) { carry[k] += m.moved[k] - a[k]; while (carry[k] >= 12) { carry[k] -= 12; dots.push({ k, t: 0, o: (carry.n = (carry.n || 0) + 1) * .618 % 1 - .5 }); } }
      dots = dots.filter(d => (d.t += dt / (d.k === 'memory' ? .4 : 1.2)) < 1);
      const n = Math.min(words.length, m.words);
      if (n !== shown) { shown = n; const el = $('#a'); el.textContent = words.slice(0, n).join(' '); el.scrollTop = el.scrollHeight; }
      const r = Model.rate(m); if (m.words > 1 && (m.t > .4)) { $('#rate').textContent = num(r); $('#unit').textContent = 'words per second in this model'; }
      if (n >= words.length) { told = 1; result(); halt(); }
      else if (!told && m.t > 3 && m.words > 2) { told = 1; result(); }
      draw();
    }
    requestAnimationFrame(frame);
  }
  // What the steps strip can see.
  window.Sim = () => ({ ...cfg, told: !!(m && told), asking: on, over: Model.split(cfg).over, rate: m ? +num(Model.rate(m)) : 0, price: Model.price(cfg) });
  $('#q').textContent = Answers[0][0];
  crisp(cv, (w, h) => { W = w; H = h; lay(); draw(); });
  document.fonts && document.fonts.ready.then(draw);
  say('This card holds 24 GB. The AI is 40 GB.', 'What do you think will happen when you ask it something?');
  requestAnimationFrame(frame);
})();
