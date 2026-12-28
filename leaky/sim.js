(() => {
  const L = Leaky, { COLS, ROWS, N } = L, GAPS = [1, 1.5, 2, 3, 4, 5, 6, 7, 8, 10, 12, 16];
  const PICS = ['0110000110 1111001111 1111111111 1111111111 0111111110 0011111100 0001111000 0000110000', '0011111100 0100000010 1001001001 1000000001 1010000101 1001111001 0100000010 0011111100', '0000110000 0001111000 0001001000 0001111000 0011111100 0111111110 0101111010 0000110000'];
  let m = L.create(), power = true, disk = null, pic = 0, cur = [0, 0], keys = false, t0 = 0, broke = null, hist = [], showLost = false, last = performance.now(), offAt = -9, wiped = 0, art = null, saved = null, missing = 0, taps = 0, rowsDone = new Set(), gone = false, edited = false;
  const go = $('#go'), rowsBox = $('#rows'), C = { ram: '#9B74EA', dim: '#5E4A8C', well: '#2F3C48', line: '#D8E0E6', work: '#8FB6A0' };
  const grid = crisp($('#grid'), () => 0), screen = crisp($('#screen'), () => 0), lane = crisp($('#lane'), () => 0), dg = crisp($('#disk'), () => drawDisk());
  const cells = n => n === 1 ? '1 cell is' : `${n} cells are`;
  const secs = n => `${n} second${n === 1 ? '' : 's'}`;
  for (let r = 0; r < ROWS; r++) { const b = document.createElement('button'); b.innerHTML = '<span>Refill</span>'; b.setAttribute('aria-label', `Refill row ${r + 1}`); b.onclick = () => { if (m.run && !m.auto) { L.ask(m, r); taps++; rowsDone.add(r); } else if (!m.run) say('Nothing is leaking yet.', 'Press Start the clock first.'); }; rowsBox.append(b); }

  // ---- drawing in the cells ----
  function fill(i, v) { L.put(m, i, v); art = null; missing = 0; if (m.run) edited = true; showLost = m.run && showLost; if (!m.run) { broke = null; hint(); } }
  function hint() { say(L.size(m) ? `${cells(L.size(m))} full.` : 'Every cell is empty.', L.size(m) ? 'When your picture is ready, press Start the clock.' : 'Tap or drag across the cells to fill them.'); }
  let pen = null; const at = e => { const r = $('#grid').getBoundingClientRect(), c = Math.floor((e.clientX - r.x) / r.width * COLS), y = Math.floor((e.clientY - r.y) / r.height * ROWS); return c < 0 || y < 0 || c >= COLS || y >= ROWS ? -1 : y * COLS + c; };
  $('#grid').onpointerdown = e => { if (!power) return say('The power is off.', 'Memory needs power to hold anything.'); const i = at(e); if (i < 0) return; keys = false; pen = m.q[i] >= .5 ? 0 : 1; e.target.setPointerCapture(e.pointerId); fill(i, pen); };
  $('#grid').onpointermove = e => { if (pen === null) return; const i = at(e); if (i >= 0 && m.want[i] !== pen) fill(i, pen); };
  $('#grid').onpointerup = $('#grid').onpointercancel = () => pen = null;
  $('#grid').onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d && e.key !== ' ') return; e.preventDefault(); keys = true; if (d) cur = [Math.max(0, Math.min(COLS - 1, cur[0] + d[0])), Math.max(0, Math.min(ROWS - 1, cur[1] + d[1]))]; else if (power) { const i = cur[1] * COLS + cur[0]; fill(i, m.q[i] >= .5 ? 0 : 1); } };
  $('#grid').onblur = () => keys = false;
  // art: the picture as it was drawn, kept only after loading a damaged copy, so the count stays honest.
  const aim = () => art || m.want, bad = () => aim().reduce((n, w, i) => n + (w && m.q[i] < .5 ? 1 : 0), 0), full = () => aim().reduce((a, b) => a + b, 0);
  const setPic = a => { stop(); art = null; missing = 0; m.want = a.slice(); m.q = a.slice(); broke = null; };
  $('#sample').onclick = () => { if (!power) return; setPic([...PICS[pic++ % PICS.length].replace(/ /g, '')].map(Number)); hint(); };
  $('#clear').onclick = () => { if (!power) return; setPic(Array(N).fill(0)); hint(); };

  // ---- the clock ----
  function stop() { m.run = false; m.busy = null; m.queue = []; hist = []; go.textContent = 'Start the clock'; }
  function start() {
    if (!full()) return say('There is no picture yet.', 'Fill some cells first, or press Draw one for me.');
    m.gap = GAPS[$('#gap').value]; L.start(m); t0 = m.t; broke = null; gone = edited = false; taps = 0; rowsDone.clear(); showLost = true; hist = []; go.textContent = 'Stop the clock';
    say('The clock is running.', m.auto ? 'The computer is refilling the rows.' : 'Nobody refills a row unless you do.');
  }
  go.onclick = () => { if (!power) return say('The power is off.', 'Press Power on first.'); if (m.run) { stop(); m.q = m.want.slice(); say('The clock stopped.', art ? 'The cells are back to the copy you loaded.' : 'Your cells are full again. Change something, then start it again.'); } else start(); };
  seg('#who', 'Who refills?', 'who', [['hand', 'You'], ['auto', 'The computer']], 'hand', v => { m.auto = v === 'auto'; m.queue = []; m.due = m.t; sync(); again(m.auto ? 'Now the computer refills the rows.' : 'Now you refill the rows.'); });
  seg('#heat', 'Chip', 'heat', [['cool', 'Cool'], ['hot', 'Hot']], 'cool', v => { m.hot = v === 'hot'; again(m.hot ? 'The chip is hot now.' : 'The chip is cool now.'); });
  function again(line) { if (m.run) { const l = L.lost(m); m.gap = GAPS[$('#gap').value]; L.start(m); t0 = m.t; broke = null; gone = edited = false; taps = 0; rowsDone.clear(); hist = []; say(line, l ? 'Your picture is full again, and the clock started over.' : 'The clock started over.'); } else say(line, power ? 'Press Start the clock to test it.' : ''); }
  function sync() { const g = GAPS[$('#gap').value]; $('#gapText').textContent = g === 1 ? 'each second' : `every ${g} seconds`; $('#gap').setAttribute('aria-valuetext', secs(g)); $('.gap').classList.toggle('no', !m.auto); $('#gap').disabled = !m.auto; }
  $('#gap').value = 10; $('#gap').oninput = sync; $('#gap').onchange = () => { sync(); again(`Refilling every ${secs(GAPS[$('#gap').value])}.`); };

  // ---- power and the SSD ----
  $('#power').onclick = () => {
    power = !power; missing = 0; back = false; // whatever was loaded before is gone, so the next Load is a fresh try
    $('#power').textContent = power ? 'Power off' : 'Power on'; $('#off').hidden = power; go.disabled = !power;
    if (!power) { stop(); offAt = m.t; wiped++; say('The power is off.', 'Nothing is refilling the memory now.'); } else { m.want = Array(N).fill(0); m.q = m.want.slice(); art = null; broke = null; say('The power is back on.', disk ? 'Look at the memory. Then look at the SSD.' : 'The memory starts out empty.'); }
  };
  $('#save').onclick = () => { if (!power) return say('The power is off.', 'Press Power on first.'); const r = L.read(m); if (!r.some(Boolean)) return say('There is nothing to save.', 'Draw a picture first.'); disk = r; saved = aim().slice(); missing = 0; drawDisk(); const b = bad(); say('Saved a copy to the SSD.', b ? `But ${b} of your cells had already faded, so ${b === 1 ? "it's" : "they're"} missing from the copy.` : 'The picture is in both places now.'); };
  $('#load').onclick = () => { if (!power) return say('The power is off.', 'Press Power on first.'); if (!disk) return say('The SSD is empty.', 'Press Save to put a copy there.'); setPic(disk); art = saved.slice(); missing = bad(); if (!missing) art = null; showLost = missing > 0; back = wiped > 0; say('Copied from the SSD into memory.', missing ? `${missing === 1 ? "1 cell was" : missing + ' cells were'} already missing when you saved, so ${missing === 1 ? "it's" : "they're"} still missing.` : 'The SSD still has its copy too.'); };
  let back = false;
  $('#reset').onclick = () => { m = L.create(); disk = saved = art = null; missing = taps = 0; rowsDone.clear(); gone = edited = false; power = true; pic = 0; wiped = 0; back = false; broke = null; stop(); $('#power').textContent = 'Power off'; $('#off').hidden = true; go.disabled = false; $('#who-hand').checked = true; $('#heat-cool').checked = true; $('#gap').value = 10; sync(); drawDisk(); hint(); };

  // ---- pictures ----
  function drawDisk() { const c = $('#disk'), w = c.clientWidth, h = c.clientHeight; if (!w) return; dg.clearRect(0, 0, w, h); const p = 5, s = (w - p * 2) / COLS, v = (h - p * 2) / ROWS; for (let i = 0; i < N; i++) { dg.fillStyle = disk && disk[i] ? '#6FA8F2' : '#34424F'; dg.fillRect(p + i % COLS * s + .5, p + (i / COLS | 0) * v + .5, s - 1, v - 1); } }
  function drawGrid() {
    const c = $('#grid'), W = c.clientWidth, H = c.clientHeight, w = W / COLS, h = H / ROWS, g = grid; g.clearRect(0, 0, W, H);
    for (let r = 0; r < ROWS; r++) {
      const f = 1 - (m.t - m.flash[r]) / .5; if (f > 0 && m.run) { g.fillStyle = `rgba(169,138,235,${f * .45})`; g.fillRect(0, r * h, W, h); }
      for (let k = 0; k < COLS; k++) {
        const i = r * COLS + k, q = m.q[i], x = k * w + w * .12, y = r * h + h * .1, bw = w * .76, bh = h * .8, ok = q >= .5, faded = aim()[i] && !ok && showLost;
        g.fillStyle = C.well; g.beginPath(); g.roundRect(x, y, bw, bh, 5); g.fill();
        if (q > .02) { g.save(); g.clip(); g.fillStyle = ok ? C.ram : C.dim; g.fillRect(x, y + bh * (1 - q), bw, bh * q); g.restore(); }
        if (faded) { g.strokeStyle = '#FF8A75'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x + 1, y + 1, bw - 2, bh - 2, 5); g.stroke(); }
        g.fillStyle = 'rgba(216,224,230,.75)'; g.fillRect(x, y + bh / 2 - .75, bw * .2, 1.5); g.fillRect(x + bw * .8, y + bh / 2 - .75, bw * .2, 1.5);
      }
    }
    if (keys) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(cur[0] * w + 2, cur[1] * h + 2, w - 4, h - 4); }
  }
  function drawScreen() { const c = $('#screen'), W = c.clientWidth, H = c.clientHeight, g = screen, w = W / COLS, h = H / ROWS, r = L.read(m); g.fillStyle = '#10161B'; g.fillRect(0, 0, W, H); g.fillStyle = '#EDE6FF'; for (let i = 0; i < N; i++) if (r[i]) g.fillRect(i % COLS * w, (i / COLS | 0) * h, w + .5, h + .5); }
  // What the memory was busy with over the last few seconds, newest on the right.
  function drawLane() {
    const c = $('#lane'), W = c.clientWidth, H = c.clientHeight, g = lane, T = 6; g.clearRect(0, 0, W, H); if (!m.run) return;
    for (const [end, len, ref] of hist) { const x = W - (m.t - end + len) / T * W; g.fillStyle = ref ? '#7A4FD0' : C.work; g.fillRect(x + .5, 0, Math.max(1.5, len / T * W - 1), H); }
  }

  let seen = 0, spoke = 0, lastWork = '';
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!power) { m.t += dt; for (let i = 0; i < N; i++) m.q[i] *= Math.exp(-dt * 3.2 * (1 + 6 / L.half[i])); }
    else { const before = m.log.length ? m.log[m.log.length - 1][0] : 0; for (let k = 0, n = Math.ceil(dt * 60); k < n; k++) L.step(m, dt / n); for (const [e, j] of m.log) if (e > before) hist.push([e, j || .12, !j]); while (hist.length && hist[0][0] < m.t - 7) hist.shift(); }
    const lost = bad(), size = full(), now0 = L.lost(m);
    if (m.run && now0 && broke === null) { broke = m.t - t0; say(`The first cell went wrong after ${Math.round(broke)} seconds.`, 'It dropped below its half line, so the computer reads it as empty.'); }
    if (m.run && lost === size && !gone) { gone = true; say('The whole picture is gone.', 'Press Stop the clock to fill your cells again.'); }
    const work = L.work(m), txt = m.run ? Math.round(work * 100) + '%' : '–'; if (txt !== lastWork && (now - spoke > 250 || !m.run)) { $('#work').textContent = lastWork = txt; spoke = now; }
    const ct = !power ? '' : !size ? 'Nothing drawn yet' : lost ? size === 1 ? 'Your cell is wrong' : `${size - lost} of ${size} cells are right` : size === 1 ? 'Your cell is right' : `All ${size} cells are right`; if ($('#count').textContent !== ct) $('#count').textContent = ct;
    [...rowsBox.children].forEach((b, r) => { b.classList.toggle('on', m.run && m.t - m.flash[r] < .3); b.disabled = !power || m.auto; });
    drawGrid(); drawScreen(); drawLane(); requestAnimationFrame(frame);
  }
  const hasInk = r => m.want.slice(r * COLS, r * COLS + COLS).some(Boolean);
  // What the steps strip can see. lost counts cells that went wrong in this run, and edited is true once somebody draws while the clock runs.
  window.Sim = () => ({ run: m.run, auto: m.auto, hot: m.hot, on: power, size: full(), lost: m.run ? L.lost(m) : bad(), taps, edited, rows: [...rowsDone].filter(hasInk).length, inked: [...Array(ROWS).keys()].filter(hasInk).length, missing, spoiled: disk ? saved.reduce((n, w, i) => n + (w && !disk[i] ? 1 : 0), 0) : 0, broke, time: m.run ? m.t - t0 : 0, work: Math.round(L.work(m) * 100), gap: m.run ? m.gap : GAPS[$('#gap').value], saved: !!disk, back });
  sync(); hint(); requestAnimationFrame(frame);
})();
