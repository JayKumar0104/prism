(() => {
  // Layout units come from the photo survey: 2 per mm. The window onto the board starts at (205, 5).
  const VX = 205, VY = 5, SLOT = { A1: 379.4, A2: 398, B1: 417.5, B2: 437.4 }, SY = 170.3, RW = 62.5, RH = 266.7;
  const { SLOTS, TICKS, JOBS } = Model;
  const stage = $('#stage'), board = $('#board'), tray = $('#tray'), layer = $('#sticks'), power = $('#power');
  if (calm) document.body.classList.add('calm');
  const sticks = [{ gb: 16 }, { gb: 8 }, { gb: 8 }].map((s, i) => ({ ...s, i, slot: null }));
  const now = Monitor($('#now')), was = Monitor($('#was')), names = {}, wells = {};
  let job = 'game', gfx = 'built', on = false, picked = null, runs = [], pinned = null, compare = null, bootT = 0, told = 0, U = 1.5, box, typing = Model.typist(), typedAt = 0, handSteered = false, letterNo = 0;

  // ---- setups ----
  const setup = () => Object.fromEntries(sticks.filter(s => s.slot).map(s => [s.slot, s.gb]));
  const sig = s => SLOTS.map(k => s[k] || 0).join();
  const words = s => { const k = SLOTS.filter(x => s[x]); return k.map(x => s[x]).join(' + ') + ' GB in ' + k.join(k.length > 2 ? ', ' : ' and '); };
  const brief = s => { const k = SLOTS.filter(x => s[x]); return k.map(x => s[x]).join(' + ') + (k.length < 2 ? ' GB in ' : ' in ') + k.join(', '); }, label = s => innerWidth <= 820 ? brief(s) : words(s);
  const inSlot = k => sticks.find(s => s.slot === k);

  // ---- build the parts of the page ----
  SLOTS.forEach(k => {
    const w = wells[k] = document.createElement('div'); w.className = 'well'; $('#slots').append(w);
    const b = names[k] = document.createElement('button'); b.className = 'name'; b.onclick = () => slotTap(k); $('#names').append(b);
  });
  sticks.forEach(s => {
    s.home = document.createElement('div'); s.home.className = 'home'; s.home.innerHTML = `<i></i><b>${s.gb} GB</b>`; tray.append(s.home);
    const b = s.el = document.createElement('button'); b.className = 'stick'; b.innerHTML = '<div class="turn"><img src="../shared/photos/ram.webp" alt="" draggable="false"><div class="rim"></div></div>'; layer.append(b);
    b.addEventListener('pointerdown', e => grab(e, s));
    b.addEventListener('click', e => { if (e.detail === 0) stickTap(s); });      // keyboard; pointers are handled in grab()
  });

  // ---- where everything sits ----
  const narrow = () => innerWidth <= 820;
  function place(s, x, y, rot, k, edge) { s.el.style.transform = `translate(${x - RW * U / 2}px,${y - RH * U / 2}px) rotate(${rot}deg) scale(${k})`; s.el.classList.toggle('edge', edge); }
  const slotXY = k => [box.x + (SLOT[k] - VX) * U, box.y + (SY - VY) * U];
  function rest(s, k = 1) {
    const st = stage.getBoundingClientRect();
    if (s.slot) { const [x, y] = slotXY(s.slot); place(s, x, y, 0, k, true); }
    else { const r = $('i', s.home).getBoundingClientRect(), v = narrow(); place(s, r.x - st.x + r.width / 2, r.y - st.y + r.height / 2, v ? 0 : 90, v ? Math.min(r.width / (RW * U), r.height / (RH * U)) : Math.min(r.width / (RH * U), r.height / (RW * U)), false); }
    s.el.classList.toggle('picked', picked === s);
    s.el.setAttribute('aria-label', `${s.gb} GB memory stick, ` + (s.slot ? `in slot ${s.slot}. Take it out` : picked === s ? 'picked up. Now choose a slot' : 'in the tray. Pick it up'));
  }
  function fit() {
    const v = narrow(), root = document.documentElement.style;
    if (v) { const w = Math.min(stage.clientWidth * .56, 300), h = w * 345 / 279; stage.style.setProperty('--bh', h + 'px'); stage.style.setProperty('--sh', Math.min(190, innerWidth * .31) + 'px'); }
    else stage.style.setProperty('--bh', Math.min(stage.clientHeight - 26, (stage.clientHeight - 14 - 58) * 345 / (321 - VY), stage.clientWidth * .40 * 345 / 279) + 'px'); // the slot buttons hang below the board, so leave room for them
    const st = stage.getBoundingClientRect(), r = board.getBoundingClientRect(); U = r.height / 345; box = { x: r.x - st.x, y: r.y - st.y, w: r.width, h: r.height };
    if (v) stage.style.setProperty('--hh', Math.min(box.h - 24, Math.min(60, (stage.clientWidth - 24 - box.w - 24) / 3) * RH / RW) + 'px');
    const mid = (408.4 - VX) * U, top = (321 - VY) * U, pitch = 49, x0 = Math.min(mid, r.width - 2 * pitch + 4 + (v ? 6 : 0)); let d = '';
    SLOTS.forEach((k, i) => {
      const x = (SLOT[k] - VX) * U, bx = x0 + (i - 1.5) * pitch, w = wells[k].style, n = names[k].style;
      w.left = x - 8 * U + 'px'; w.width = 16 * U + 'px'; w.top = 16 * U + 'px'; w.height = 294 * U + 'px'; n.left = bx - 23 + 'px'; n.top = top + 6 + 'px';
      d += `M${x} ${top - 7}L${bx} ${top + 6}`;
    });
    $('#leads').innerHTML = `<path d="${d}"/>`;
    sticks.forEach(s => { s.el.style.width = RW * U + 'px'; s.el.style.height = RH * U + 'px'; s.el.style.transition = 'none'; rest(s); s.el.offsetWidth; s.el.style.transition = ''; });
    const c = $('#lanes'), dpr = Math.min(2, devicePixelRatio || 1); c.style.left = box.x + 'px'; c.style.top = box.y + 'px'; c.style.width = box.w + 'px'; c.style.height = box.h + 'px'; c.width = box.w * dpr; c.height = box.h * dpr; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function refresh() {
    sticks.forEach(s => rest(s)); stage.classList.toggle('picking', !!picked);
    SLOTS.forEach(k => { const s = inSlot(k); names[k].innerHTML = k + (s ? `<small>${s.gb} GB</small>` : ''); names[k].classList.toggle('has', !!s); wells[k].classList.toggle('free', !s); names[k].setAttribute('aria-label', `Slot ${k}, ` + (s ? s.gb + ' GB stick' : 'empty')); });
  }

  // ---- moving memory ----
  const aim = k => SLOTS.forEach(n => { wells[n].classList.toggle('aim', n === k); names[n].classList.toggle('aim', n === k); });
  function touched() { $('#led').classList.remove('on'); if (on) { switchOff(); return true; } }
  function ready() {
    const s = setup(), n = Object.keys(s).length, t = Model.wiring(s).total;
    if (!n) say('No memory in the computer yet.', 'Drag a stick into a slot, or tap a stick and then a slot.');
    else say(`${words(s)}.`, runs.length && runs[runs.length - 1].sig !== sig(s) ? `Same as before, or different? Make a guess, then press Power on.` : 'Press Power on to try it.');
  }
  // One kind of stick at a time: the 16 GB one, or the 8 GB ones. The other kind goes back to the tray.
  const others = s => sticks.filter(o => o.slot && o.gb !== s.gb), KIND = 'This computer uses the 16 GB stick or the 8 GB sticks, never both kinds together.';
  function move(s, slot, swapped) {
    const off = touched(), old = slot && inSlot(slot); if (old && old !== s) old.slot = null;
    if (slot) for (const o of others(s)) { o.slot = null; swapped = true; }
    s.slot = slot; picked = null; aim(null); if (now.off !== 'Off' && !on) now.stop('Off'); refresh();
    if (slot && !calm) { const [x, y] = slotXY(slot); s.el.style.transition = 'none'; place(s, x, y - 5, 0, 1.13, true); s.el.offsetWidth; s.el.style.transition = ''; s.el.classList.add('press'); setTimeout(() => rest(s), 150); setTimeout(() => s.el.classList.remove('press'), 320); }
    ready(); if (swapped && slot) $('.say span').textContent = KIND + ' Press Power on to try it.'; else if (off) $('.say span').textContent = 'The power went off first. Never move memory while the computer is on.';
  }
  function pick(s) { picked = picked === s ? null : s; refresh(); if (picked) say(`${s.gb} GB stick picked up.`, 'Now choose a slot: A1, A2, B1 or B2.'); else ready(); }
  function stickTap(s) { if (s.slot && picked && picked !== s) slotTap(s.slot); else if (s.slot) move(s, null); else pick(s); }
  function slotTap(k) { const s = inSlot(k); if (picked) move(picked, k); else if (s) move(s, null); else say(`Slot ${k} is empty.`, 'Pick up a memory stick first, then choose a slot.'); }
  function near(x, y) {                                // stage pixels to the closest slot
    const u = (x - box.x) / U + VX, v = (y - box.y) / U + VY; if (v > 322 && v <= 400) { const b = SLOTS.map(k => [Math.abs(names[k].offsetLeft + 23 - (x - box.x)), k]).sort((a, c) => a[0] - c[0]); return b[0][0] < 32 ? b[0][1] : null; }
    if (u < 348 || u > 500 || v < -10 || v > 400) return null;
    return SLOTS.slice().sort((a, b) => Math.abs(SLOT[a] - u) - Math.abs(SLOT[b] - u))[0];
  }
  let holding = false; // one stick in the hand at a time, even with two fingers
  function grab(e, s) {
    if (e.button) return; if (holding) return e.preventDefault(); holding = true; e.preventDefault(); s.el.focus({ preventScroll: true });
    const st = stage.getBoundingClientRect(), sx = e.clientX, sy = e.clientY; let moved = false, over = null, gone = [];
    try { s.el.setPointerCapture(e.pointerId); } catch (_) {}
    const go = ev => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 7) return;
      if (!moved) { moved = true; s.from = s.slot; if (s.slot) { touched(); s.slot = null; } picked = s; refresh(); s.el.classList.add('held'); }
      const b = stage.getBoundingClientRect(), x = ev.clientX - b.x, y = ev.clientY - b.y; over = near(x, y); aim(over);
      if (over) for (const o of others(s)) { touched(); gone.push([o, o.slot]); o.slot = null; rest(o); }
      if (over) { const [ax, ay] = slotXY(over); place(s, ax, ay + Math.max(-26, Math.min(26, (y - ay) * .18)) - 6, 0, 1.13, true); } else place(s, x, y, 0, narrow() ? .62 : .72, false);
    };
    const end = ev => {
      holding = false;
      s.el.removeEventListener('pointermove', go); s.el.removeEventListener('pointerup', end); s.el.removeEventListener('pointercancel', end); s.el.classList.remove('held');
      if (!moved) { if (ev.type === 'pointerup') { if (s.slot) { const k = near(ev.clientX - st.x, ev.clientY - st.y); if (picked && k) slotTap(k); else stickTap(s); } else stickTap(s); } return; }
      const to = ev.type === 'pointerup' ? over : s.from; if (!to) for (const [o, k] of gone) if (!inSlot(k)) o.slot = k;
      move(s, to, gone.length > 0);
    };
    s.el.addEventListener('pointermove', go); s.el.addEventListener('pointerup', end); s.el.addEventListener('pointercancel', end);
  }
  $('#slots').addEventListener('click', e => { const b = stage.getBoundingClientRect(), k = near(e.clientX - b.x, e.clientY - b.y); if (k && (picked || inSlot(k))) slotTap(k); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && picked) { picked = null; refresh(); ready(); } });

  // ---- power ----
  const world = () => job === 'giant' ? 'peaks' : 'coast';
  const jobKey = () => gfx === 'card' && job !== 'essay' ? job + 'Card' : job;
  function begin(mon, slots) { mon.start(slots, jobKey()); mon.slots = slots; $('.cfg', mon.fig).textContent = label(slots); }
  function switchOff() { on = false; bootT = 0; power.textContent = 'Power on'; now.stop('Off'); blocks.length = 0; $('.cfg', now.fig).textContent = ''; hint(''); if (runs.length) showBefore(pinned || runs[runs.length - 1]); }
  function switchOn() {
    const s = setup(); picked = null; refresh(); on = true; power.textContent = 'Power off';
    if (!Model.wiring(s).total) { now.stop('No picture'); $('#led').classList.add('on'); on = false; power.textContent = 'Power on'; say("It won't start.", 'The DRAM light is on. The processor has no memory to work in.'); return; }
    $('#led').classList.remove('on'); now.stop('Starting'); $('.cfg', now.fig).textContent = label(s); say('Starting up.', 'Watch the screen.');
    const id = bootT = performance.now(); Terrain.prepare(world(), () => setTimeout(() => { if (bootT === id && on) launch(s); }, 700));
  }
  function launch(s) {
    const me = { slots: s, sig: sig(s) }, others = runs.filter(r => r.sig !== me.sig);
    compare = pinned && pinned.sig !== me.sig ? pinned : others[others.length - 1] || null; pinned = null;
    runs = [...others, me].slice(-4); begin(now, s); showBefore(compare, true); told = 0; typing = Model.typist(); letterNo = 0;
    if (job === 'essay') hint(matchMedia('(hover: hover)').matches ? 'Click here and type, if you like' : ''); else if (!handSteered) hint('Drag here to steer');
  }
  function showBefore(r, restart) {
    const same = r && was.m && was.slots === r.slots; compare = r; was.fig.hidden = !r;
    if (!r) was.stop(''); else if (!same || restart) begin(was, r.slots);
    const t = $('#tried'), list = runs.filter(x => !on || !now.m || x.sig !== now.slots && x.sig !== sig(now.slots || {})).slice(narrow() ? -2 : -3);
    t.hidden = list.length < 2; $('div', t).replaceChildren(...list.map(x => { const b = document.createElement('button'); b.textContent = label(x.slots); b.setAttribute('aria-pressed', x === r); b.onclick = () => { pinned = on ? null : x; showBefore(x); told = Math.min(told, 1); }; return b; }));
    requestAnimationFrame(fit);
  }
  power.onclick = () => { if (on) { switchOff(); say('Power off.', 'Move the sticks, then try it again.'); } else switchOn(); };
  $('#clear').onclick = () => { if (on) switchOff(); job = 'game'; gfx = 'built'; $('#job-game').checked = $('#gfx-built').checked = true; hint(''); sticks.forEach(s => s.slot = null); runs = []; pinned = null; picked = null; showBefore(null); now.stop('Off'); $('#led').classList.remove('on'); refresh(); welcome(); };
  seg('#jobs', 'Job', 'job', [['game', 'Fly a game'], ['essay', 'Write homework'], ['giant', 'Giant world']], 'game', v => {
    job = v; hint(''); const n = JOBS[v].need, was0 = compare;
    const line = v === 'giant' ? `This world needs ${n} GB of memory.` : v === 'essay' ? 'Typing a report.' : 'A flight along the coast.';
    if (on) { say(line, 'Watch the screen.'); now.stop('Starting'); if (was0) was.stop('Starting'); const id = bootT = performance.now(); const s = setup(); Terrain.prepare(world(), () => setTimeout(() => { if (bootT === id && on) { pinned = was0; launch(s); } }, 300)); }
    else { say(line, Model.wiring(setup()).total ? 'Press Power on to try it.' : 'Put some memory in, then press Power on.'); if (was0) { was.stop('Starting'); Terrain.prepare(world(), () => { if (!on && compare) begin(was, compare.slots); }); } }
  });
  seg('#gfx', 'Graphics', 'gfx', [['built', 'Built in'], ['card', 'Graphics card']], 'built', v => {
    gfx = v; const line = v === 'card' ? 'Now a separate graphics card draws the game.' : 'Now the processor draws the game itself.', more = v === 'card' ? 'The card brings its own memory.' : 'It has to use the memory in these slots.', was0 = compare;
    if (on && job !== 'essay') { pinned = was0; launch(setup()); } else if (was0 && job !== 'essay') begin(was, was0.slots);
    say(line, more);
  });
  function hint(t) { const h = $('#hint'); h.textContent = t || h.textContent; h.classList.toggle('off', !t); }

  // ---- steering and typing ----
  [now, was].forEach(mon => {
    mon.cv.addEventListener('pointerdown', e => { if (!mon.m || job === 'essay') return; mon.cv.setPointerCapture(e.pointerId); handSteered = true; hint(''); const r = mon.cv.getBoundingClientRect(), set = ev => { Pilot.steer = Math.max(-1.3, Math.min(1.3, (ev.clientX - r.x - r.width / 2) / r.width * 3)); }; set(e);
      const up = () => { Pilot.steer = undefined; Pilot.hand = 1.2; mon.cv.removeEventListener('pointermove', set); }; mon.cv.addEventListener('pointermove', set); mon.cv.addEventListener('pointerup', up, { once: true }); mon.cv.addEventListener('pointercancel', up, { once: true }); });
    mon.cv.addEventListener('keydown', e => {
      if (!mon.m) return;
      if (job !== 'essay') { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { Pilot.keys = d; handSteered = true; hint(''); e.preventDefault(); } }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); typedAt = performance.now(); hint(''); now.key(e.key); was.key(e.key); }
    });
    mon.cv.addEventListener('keyup', () => { if (Pilot.keys) { Pilot.keys = 0; Pilot.hand = 1.2; } }); mon.cv.addEventListener('blur', () => { Pilot.keys = 0; });
  });
  was.cv.tabIndex = 0; was.cv.setAttribute('role', 'img'); was.cv.setAttribute('aria-label', 'Monitor of the earlier setup');

  // ---- the two channels, drawn as a diagram over the photo ----
  const EVERY = 128, blocks = [], carry = {}; const LANE = { A: 96, B: 236 };
  function got(slot) { const c = slot[0]; carry[c] = (carry[c] || 0) + 1; if (carry[c] >= EVERY) { carry[c] = 0; blocks.push({ slot, t: 0 }); } }
  function drawLanes(dt) {
    const g = $('#lanes').getContext('2d'); g.clearRect(0, 0, box.w, box.h); if (!on || !now.m) return;
    const X = x => (x - VX) * U, Y = y => (y - VY) * U, small = U < 1.2, tr = small ? 14 : 18, sh = Model.shares(now.m), end = X(262), sq = small ? 8 : 11;
    const pill = (x, y, w, h) => { g.beginPath(); g.roundRect(x, y, w, h, 7); };
    g.font = `700 ${small ? 14 : 16}px 'Atkinson Hyperlegible',sans-serif`; g.textBaseline = 'middle';
    for (const c of ['A', 'B']) {
      const y = Y(LANE[c]), far = X(SLOT[c + '2']) + 5 * U, live = sh[c] > 0, up = c === 'A' ? -1 : 1, label = 'Channel ' + c, lw = g.measureText(label).width + 14, lx = X(small ? 303 : 306);
      // the track: from this channel's slots to the processor
      g.fillStyle = 'rgba(18,24,31,.86)'; g.strokeStyle = live ? '#fff' : 'rgba(255,255,255,.6)'; g.lineWidth = 1.5; g.setLineDash(live ? [] : [6, 5]); pill(end, y - tr / 2, far - end, tr); g.fill(); g.stroke(); g.setLineDash([]);
      const cy = c === 'A' ? Y(143) : Y(213); g.fillRect(end + 2, Math.min(y, cy), tr, Math.abs(cy - y)); g.beginPath(); g.moveTo(end, y); g.lineTo(end, cy); g.moveTo(end + tr + 2, y - up * tr / 2); g.lineTo(end + tr + 2, cy); g.stroke();
      const ty = y + up * (tr / 2 + 14); g.fillStyle = 'rgba(18,24,31,.92)'; const tx = Math.min(lx, X(368) - lw); pill(tx, ty - 11, lw, 22); g.fill(); g.fillStyle = live ? '#fff' : '#c6d0d7'; g.fillText(label, tx + 7, ty + 1);
      for (const n of ['1', '2']) { g.fillStyle = now.m.slots[c + n] ? '#b99bff' : 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(X(SLOT[c + n]), y, 3.5, 0, 7); g.fill(); }
      if (calm && live) { g.fillStyle = '#b99bff'; g.fillRect(end + tr + 4, y - sq / 2, (X(368) - end - tr) * sh[c], sq); }
    }
    const sx = X(236);
    if (sh.SSD > 0) { g.fillStyle = 'rgba(18,24,31,.86)'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; pill(sx - tr / 2, Y(216), tr, Y(292) - Y(216)); g.fill(); g.stroke(); g.fillStyle = 'rgba(18,24,31,.92)'; const cap = small ? 'SSD' : 'From the SSD', w = g.measureText(cap).width + 14; const sy = Y(small ? 299 : 268); pill(sx + tr / 2 + 5, sy - 11, w, 22); g.fill(); g.fillStyle = '#fff'; g.fillText(cap, sx + tr / 2 + 12, sy + 1); }
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i], ssd = b.slot === 'SSD'; b.t += dt / (ssd ? 1.1 : .5); if (b.t >= 1) { blocks.splice(i, 1); continue; } if (calm) continue;
      let x, y; if (ssd) { x = sx; y = Y(292 - b.t * 74); }
      else { const c = b.slot[0], x0 = X(SLOT[b.slot]), x1 = end + tr / 2 + 1, y0 = Y(LANE[c]), y1 = c === 'A' ? Y(141) : Y(215), L = x0 - x1, d = b.t * (L + Math.abs(y1 - y0)); x = x0 - Math.min(L, d); y = y0 + Math.sign(y1 - y0) * Math.max(0, d - L); }
      g.fillStyle = ssd ? '#6fb0ff' : '#b99bff'; g.beginPath(); g.roundRect(x - sq / 2, y - sq / 2, sq, sq, 2); g.fill();
    }
  }

  // ---- the message, worked out from what the machine did ----
  const pct = v => Math.round(v * 100), num = v => v < 9.5 ? (Math.round(v * 10) / 10).toString() : String(Math.round(v));
  function result() {
    const m = now.m, s = Model.shares(m), r = Model.rate(m), w = Model.wiring(m.slots), b = was.m && compare ? Model.rate(was.m) : 0, need = JOBS[m.jobName].need, n = SLOTS.filter(k => m.slots[k]).length;
    if (!JOBS[m.jobName].live) { say(b && Math.abs(b - r) < .4 ? 'Every letter shows up right away, both times.' : 'Every letter shows up right away.', `The computer spent ${pct(s.idle)}% of the time waiting for the next key. Faster memory can't type for you.`); return; }
    const d = b ? r / b : 1, head = `${num(r)} frames per second` + (!b ? '.' : d > 1.04 ? `, up from ${num(b)}.` : d < .96 ? `, down from ${num(b)}.` : ', the same as before.');
    let why; const one = !s.A || !s.B;
    if (s.SSD > 0) why = `Only ${w.total} GB of this ${need} GB world fits in memory. The rest keeps coming from the SSD, which is much slower.`;
    else if (one) { const c = s.A ? 'A' : 'B', o = s.A ? 'B' : 'A'; why = n > 1 ? 'Look at the two paths on the board. Were they both busy?' : 'Every picture needs a lot of blocks from memory.'; }
    else if (Math.abs(s.A - s.B) < .03) why = 'Both paths carried blocks at the same time, so each picture was ready sooner.';
    else { const c = s.A > s.B ? 'A' : 'B', o = c === 'A' ? 'B' : 'A'; why = `Channel ${c} carried ${pct(s[c])}% of the blocks. The other one finished early and waited.`; }
    if (JOBS[m.jobName].card && !s.SSD) why = 'The card works from its own memory, so the game needs much less from these sticks.';
    say(head, why);
  }
  function numbers(mon) {
    const p = $('.rate', mon.fig); if (!mon.m) { p.children[0].textContent = p.children[1].textContent = ''; return; }
    const r = Model.rate(mon.m), live = JOBS[mon.m.jobName].live; p.children[0].textContent = r ? num(live ? r : mon.m.letters / Math.max(1, mon.m.t / TICKS)) : ''; p.children[1].textContent = r ? (live ? 'frames per second in this model' : 'letters per second') : '';
  }

  // ---- clock ----
  let last = performance.now(), owed = 0, numT = 0;
  function frame(t) {
    const dt = Math.min(.1, (t - last) / 1000); last = t; owed += dt * TICKS; const n = Math.floor(owed); owed -= n;
    const any = now.m || was.m;
    if (any) {
      if (job === 'essay') { if (t - typedAt > 2500 || !typedAt) for (let k = typing.advance(n); k > 0; k--) { const ch = Essay[letterNo++ % Essay.length]; now.key(ch); was.key(ch); } }
      else if (Terrain.ready(world())) Pilot.fly(dt, Terrain.world(world()));
      now.run(n, got); was.run(n);
      if (t - numT > 400) { numT = t; numbers(now); numbers(was); if (now.m) { const s = now.m.t / TICKS; if (told < 1 && s > (now.m.count > 2 ? 2.6 : 9)) { told = 1; result(); } else if (told === 1 && s > 6) { told = 2; result(); } if (s > 10 && job !== 'essay') hint(''); } }
    } else if (t - numT > 400) { numT = t; numbers(now); numbers(was); }
    if (box) drawLanes(dt); requestAnimationFrame(frame);
  }
  const welcome = () => say('Drag a memory stick into a slot.', 'Then press Power on.');
  // What the steps strip can see.
  window.Sim = () => ({ on: on && !!now.m, boot: on && !now.m, job, gfx, key: SLOTS.filter(k => setup()[k]).map(k => k + ':' + setup()[k]).join(' '), t: now.m ? now.m.t / TICKS : 0, fps: now.m ? +num(Model.rate(now.m)) : 0 });
  welcome(); fit(); refresh(); new ResizeObserver(fit).observe(stage); addEventListener('load', fit); document.fonts && document.fonts.ready.then(fit);
  setTimeout(() => Terrain.prepare('coast'), 300); requestAnimationFrame(frame);
})();
