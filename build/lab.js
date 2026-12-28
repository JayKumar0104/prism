// PRISM — Build a Computer lab: interaction logic.
// The view is the <template id="lab-view"> in index.html; renderVals() returns everything it uses.
// Settings (were design-tool tweaks): matColor = bench colour, snapRadius = snap distance in lab px.
class LabComponent extends PrismRuntime.Component {
  constructor(props) {
    super(props);
    // Geometry and image paths come from assets/lab-assets.js, written by tools/prism_assets.py.
    // Units are lab px: 2 px per millimetre.
    const G = window.PRISM_ASSETS, gp = G.parts;
    const pick = (p) => ({ w: p.w, h: p.h, ax: p.ax, ay: p.ay });
    const ASSETS = {
      board: { imageBox: G.board.imageBox, lights: G.board.lights, sockets: G.board.sockets },
      parts: {
        cpu: pick(gp.cpu), ram: pick(gp.ram), ssd: pick(gp.ssd),
        gpu: Object.assign(pick(gp.gpu_face), { edge: { x: gp.gpu_edge.x, y: gp.gpu_edge.y, w: gp.gpu_edge.w, h: gp.gpu_edge.h } })
      }
    };
    const dir = 'assets/';
    this.images = { board: dir + G.board.image, cpu: dir + gp.cpu.image, ram: dir + gp.ram.image, ssd: dir + gp.ssd.image, gpuFace: dir + gp.gpu_face.image, gpuEdge: dir + gp.gpu_edge.image };
    const P = ASSETS.parts;
    this.D = {
      order: ['gpu', 'cpu', 'ram1', 'ram2', 'ssd'],
      parts: {
        cpu: Object.assign({ kind: 'cpu', step: 90 }, P.cpu),
        ram1: Object.assign({ kind: 'ram', step: 180 }, P.ram),
        ram2: Object.assign({ kind: 'ram', step: 180 }, P.ram),
        ssd: Object.assign({ kind: 'ssd', step: 0 }, P.ssd),
        gpu: Object.assign({ kind: 'gpu', step: 0 }, P.gpu)
      },
      board: ASSETS.board,
      sockets: ASSETS.board.sockets,
      layouts: {
        L: { sw: 1160, sh: 700, board: [72, 58], ts: 1, trayTop: null, mon: [910, 396, 1.12], pwr: [979, 578, 60],
             home: { gpu: [584, 40], cpu: [612, 340], ram1: [726, 312], ram2: [806, 312], ssd: [900, 330] } },
        P: { sw: 576, sh: 890, board: [56, 52], ts: 0.42, trayTop: 682, mon: [438, 694, 0.62], pwr: [462, 792, 64],
             home: { gpu: [-140, 625], cpu: [328.5, 684.5], ram1: [240.75, 626.65], ram2: [284.75, 626.65], ssd: [300, 768] } }
      },
      accent: { cpu: '#E8B500', ram: '#A88BFF', ssd: '#5AA8FF', gpu: '#4CC273' },
      info: {
        cpu: { title: 'Processor (CPU)', short: 'processor', goes: 'processor socket', what: 'Follows the instructions in programs, billions of tiny steps every second.', why: 'It is the part that does the computer’s work.' },
        ram: { title: 'Memory (RAM)', short: 'memory stick', goes: 'memory slots', what: 'Holds what the computer is working on right now.', why: 'The processor can reach it very quickly, so work goes fast.' },
        ssd: { title: 'Storage (SSD)', short: 'storage stick', goes: 'M.2 slot below the processor', what: 'Keeps programs, pictures and other files.', why: 'The computer starts its programs from here.' },
        gpu: { title: 'Graphics card (GPU)', short: 'graphics card', goes: 'long x16 slot', what: 'Draws the pictures you see on the screen.', why: 'It has thousands of small cores, so games and videos look smooth.' },
        board: { title: 'Motherboard', what: 'The big board that every part plugs into.', why: 'Parts send power and information to each other through it.' }
      },
      sockInfo: {
        cpu: { line: 'More than a thousand tiny springy pins touch the gold pads under the processor.', spec: 'LGA 1151 · 1,151 pins' },
        ram: { line: 'Long, thin slots shaped for memory sticks.' },
        m2: { line: 'A short, direct path that lets storage send data quickly.', spec: 'M.2 · PCIe 3.0 · 4 lanes' },
        x16: { line: 'A long slot with 16 lanes for data. Graphics cards need lots of lanes.', spec: 'PCIe 3.0 · 16 lanes' },
        x1: { line: 'A short slot with one lane, for small cards like Wi-Fi.', spec: 'PCIe · 1 lane' }
      },
      msg: {
        to_cpu: 'Only the processor fits this square socket.',
        to_ram: 'These long, thin slots are shaped for memory sticks.',
        to_ssd: 'This small slot holds an M.2 storage stick.',
        to_gpu: 'This long slot is for expansion cards, like a graphics card.',
        gpuX1: 'Too short! A graphics card needs the long x16 slot.',
        x1: 'This short slot is for small expansion cards.',
        cpuKey: 'Not lined up. Turn the processor until its gold triangle sits on the triangle in the socket corner.',
        ramKey: 'Backwards! The gap in the gold edge must line up with the bump in the slot. Turn the stick around.',
        taken: 'That spot is taken. Take the other part out first.',
        hot: 'Power is off now. Always switch off before changing parts.'
      },
      result: {
        CPU: { title: 'Stopped at the CPU light', line: 'CPU means processor. Nothing can follow the instructions.' },
        DRAM: { title: 'Stopped at the DRAM light', line: 'DRAM means memory. The program has nowhere to go.' },
        BOOT: { title: 'Stopped at the BOOT light', line: 'BOOT means starting up. There is no saved program to start.' },
        one: { title: 'It works!', line: 'It started its program from storage.' },
        dual: { title: 'It works!', line: 'It started its program from storage.' },
        same: { title: 'It works!', line: 'It started its program from storage.' },
        igpu: { title: 'It works, without a graphics card', line: 'This processor has a small graphics part built in, so the screen still works. It is too slow for big 3D games.' }
      }
    };
    this.tc = 0; this.fbc = 0; this.timers = []; this.ptimers = []; this.drag = null; this.lastDrag = 0;
    this.wrapRef = (el) => { this.wrapEl = el; };
    this.onResize = () => this.measure();
    this.onMove = (e) => this.pMove(e);
    this.onUp = (e) => this.pUp(e);
    this.state = {
      layout: 'L', scale: 1, parts: this.freshParts('L'), touch: {}, selected: null, dragging: null, cand: null, bad: null, disp: null,
      fb: null, flash: null, seatAt: null, shake: null, power: 'off', led: null, ledFail: null, screen: 'off', result: null,
      chal: { ready: false, lights: {}, seen: {} }, showChal: false, labels: true, say: ''
    };
  }

  freshParts(layout) {
    const H = this.D.layouts[layout].home, rot = { cpu: 270, ram1: 0, ram2: 180, ssd: 0, gpu: 0 }, o = {};
    this.D.order.forEach((id) => { o[id] = { x: H[id][0], y: H[id][1], rot: rot[id], at: null, rest: false, home: true }; });
    return o;
  }

  componentDidMount() {
    window.__lab = window.__prismLab = this;
    this.measure();
    setTimeout(this.onResize, 80);
    window.addEventListener('resize', this.onResize);
    const host = document.querySelector('[data-stage-host]');
    if (host && window.ResizeObserver) { this.ro = new ResizeObserver(this.onResize); this.ro.observe(host); }
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.onResize);
    if (this.ro) this.ro.disconnect();
    this.unlisten(); this.clearPower(); this.timers.forEach(clearTimeout);
  }

  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  plater(fn, ms) { this.ptimers.push(setTimeout(fn, ms)); }
  clearPower() { this.ptimers.forEach(clearTimeout); this.ptimers = []; }
  R() { const r = Number(this.props.snapRadius); return r > 0 ? r : 70; }
  L() { return this.D.layouts[this.state.layout]; }
  buzz(p) { if (this.touchy && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }

  measure() {
    const host = document.querySelector('[data-stage-host]'); if (!host) return;
    const W = host.clientWidth; if (!W) return;
    const layout = W < 720 ? 'P' : 'L', Ld = this.D.layouts[layout];
    const hdr = (document.querySelector('[data-hdr]') || {}).offsetHeight || 60;
    const insp = (document.querySelector('[data-insp]') || {}).offsetHeight || 80;
    const room = window.innerHeight - hdr - (document.getElementById('guide') || { offsetHeight: 0 }).offsetHeight - insp - 36;
    let s = W / Ld.sw;
    s = Math.min(s, Math.max(layout === 'L' ? 0.6 : 0.5, room / Ld.sh));
    s = Math.min(s, 1.2);
    const st = this.state;
    if (layout !== st.layout) {
      const parts = {}, H = Ld.home;
      Object.keys(st.parts).forEach((id) => { const p = st.parts[id]; parts[id] = p.at ? p : Object.assign({}, p, { x: H[id][0], y: H[id][1], home: true }); });
      this.setState({ layout: layout, scale: s, parts: parts, fb: null });
      setTimeout(this.onResize, 30); // bars change height with the layout: measure again
    } else if (Math.abs(s - st.scale) > 0.003) this.setState({ scale: s });
  }

  toStage(e) {
    const el = this.wrapEl || document.querySelector('[data-stage-wrap]'); if (!el) return null;
    const r = el.getBoundingClientRect(), s = this.state.scale || 1;
    return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }

  partScale(id, st) { const p = st.parts[id]; return !p.at && p.home ? this.D.layouts[st.layout].ts : 1; }

  facePos(id, st) {
    const def = this.D.parts[id], p = st.parts[id], B = this.D.layouts[st.layout].board;
    if (st.dragging === id && st.disp) return st.disp;
    if (p.at) { const s = this.D.sockets[p.at]; return { x: B[0] + s.ax - def.ax, y: B[1] + s.ay - def.ay }; }
    return { x: p.x, y: p.y };
  }

  occupant(sid, parts) {
    const ids = this.D.order;
    for (let i = 0; i < ids.length; i++) if (parts[ids[i]].at === sid) return ids[i];
    return null;
  }

  aligned(rot) { return ((rot % 360) + 360) % 360 === 0; }

  wrongMsg(kind, sid) {
    const acc = this.D.sockets[sid].acc;
    if (acc === 'x1') return kind === 'gpu' ? this.D.msg.gpuX1 : this.D.msg.x1;
    return this.D.msg['to_' + acc];
  }

  feedback(text, tone, ax, ay) {
    const id = ++this.fbc;
    this.setState({ fb: { text: text, tone: tone, ax: ax, ay: ay, id: id }, say: text });
    this.later(() => { if (this.state.fb && this.state.fb.id === id) this.setState({ fb: null }); }, 3800);
  }

  powerOff(withMsg, ax, ay) {
    if (this.state.power === 'off') return {};
    this.clearPower();
    if (withMsg) this.feedback(this.D.msg.hot, 'warn', ax, ay);
    return { power: 'off', led: null, ledFail: null, screen: 'off', result: null };
  }

  unlisten() {
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
  }

  pDown(id, e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.touchy = e.pointerType === 'touch';
    const pt = this.toStage(e); if (!pt) return;
    this.unlisten();
    this.drag = { id: id, sx: pt.x, sy: pt.y, started: false };
    window.addEventListener('pointermove', this.onMove, { passive: false });
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  }

  pMove(e) {
    const d = this.drag; if (!d) return;
    const pt = this.toStage(e); if (!pt) return;
    if (!d.started) { if (Math.hypot(pt.x - d.sx, pt.y - d.sy) < 5) return; this.beginDrag(pt); }
    if (e.cancelable) e.preventDefault();
    this.moveDrag(pt);
  }

  beginDrag(pt) {
    const d = this.drag, st = this.state, def = this.D.parts[d.id], p = st.parts[d.id];
    const pos = this.facePos(d.id, st), cs = this.partScale(d.id, st);
    // keep the same point of the part under the finger, even when it grows out of the tray
    const vx = pos.x + def.w / 2 - def.w * cs / 2, vy = pos.y + def.h / 2 - def.h * cs / 2;
    d.ox = Math.max(8, Math.min(def.w - 8, (pt.x - vx) / cs));
    d.oy = Math.max(8, Math.min(def.h - 8, (pt.y - vy) / cs));
    d.started = true; d.from = { x: p.x, y: p.y, at: p.at, home: p.home };
    const start = { x: pt.x - d.ox, y: pt.y - d.oy };
    const parts = Object.assign({}, st.parts); parts[d.id] = Object.assign({}, p, { at: null, rest: false, home: false, x: start.x, y: start.y });
    const touch = Object.assign({}, st.touch); touch[d.id] = ++this.tc;
    const off = this.powerOff(true, pos.x + def.ax, pos.y + def.ay);
    this.setState(Object.assign({ parts: parts, touch: touch, dragging: d.id, selected: d.id, disp: start, cand: null, bad: null, showChal: false }, off));
  }

  moveDrag(pt) {
    const d = this.drag, st = this.state, D = this.D, def = D.parts[d.id], L = this.L(), B = L.board;
    let x = pt.x - d.ox, y = pt.y - d.oy;
    x = Math.max(-def.w * 0.3, Math.min(L.sw - def.w * 0.7, x)); y = Math.max(-def.h * 0.3, Math.min(L.sh - def.h * 0.7, y));
    d.raw = { x: x, y: y };
    // large parts snap from further away, so the card does not need pixel-perfect aim
    const ax = x + def.ax, ay = y + def.ay, R = this.R() * Math.min(1.8, Math.max(1, Math.sqrt(def.w * def.h) / 120));
    let best = null;
    Object.keys(D.sockets).forEach((sid) => {
      const so = D.sockets[sid]; if (so.acc !== def.kind) return;
      const o = this.occupant(sid, st.parts); if (o && o !== d.id) return;
      const tx = B[0] + so.ax, ty = B[1] + so.ay, dd = Math.hypot(ax - tx, ay - ty);
      if (dd < R && (!best || dd < best.d)) best = { sid: sid, d: dd, tx: tx, ty: ty };
    });
    // over a slot the part does not fit: warn, unless a fitting slot is right there
    let bad = null;
    const bx = ax - B[0], by = ay - B[1];
    Object.keys(D.sockets).forEach((sid) => {
      const so = D.sockets[sid], r = so.r;
      if (best && sid === best.sid) return;
      if (bx >= r[0] - 4 && bx <= r[0] + r[2] + 4 && by >= r[1] - 4 && by <= r[1] + r[3] + 4) bad = sid;
    });
    if (bad && best && best.d < 20) bad = null;
    if (bad) best = null;
    let disp = { x: x, y: y };
    if (best) {
      const t = 1 - best.d / R, k = best.d < 14 ? 1 : t * t * (3 - 2 * t) * 0.85;
      disp = { x: x + (best.tx - ax) * k, y: y + (best.ty - ay) * k };
    }
    const cand = best ? best.sid : null;
    if (cand && cand !== st.cand) this.buzz(8);
    this.setState({ disp: disp, cand: cand, bad: bad });
  }

  pUp() {
    this.unlisten();
    const d = this.drag; this.drag = null;
    if (!d || !d.started) return;
    this.lastDrag = Date.now();
    const st = this.state, D = this.D, id = d.id, def = D.parts[id], L = this.L(), B = L.board;
    if (st.cand) { this.place(id, st.cand, { dragging: null, cand: null, bad: null, disp: null }); return; }
    const raw = d.raw || st.disp;
    const ax = raw.x + def.ax - B[0], ay = raw.y + def.ay - B[1];
    let hit = null;
    Object.keys(D.sockets).forEach((sid) => { const r = D.sockets[sid].r; if (ax >= r[0] - 6 && ax <= r[0] + r[2] + 6 && ay >= r[1] - 6 && ay <= r[1] + r[3] + 6) hit = sid; });
    const parts = Object.assign({}, st.parts);
    if (hit) {
      // Two slots can sit so close that a finger is over both. Use the empty one.
      if (this.occupant(hit, st.parts)) { const free = Object.keys(D.sockets).filter((k) => D.sockets[k].acc === def.kind && !this.occupant(k, st.parts)).map((k) => [Math.hypot(ax - D.sockets[k].ax, ay - D.sockets[k].ay), k]).sort((a, b) => a[0] - b[0])[0]; if (free && free[0] < 40) hit = free[1]; }
      const so = D.sockets[hit], o = this.occupant(hit, st.parts);
      if (so.acc === def.kind && !o) { this.place(id, hit, { dragging: null, cand: null, bad: null, disp: null }); return; }
      const H = L.home[id];
      parts[id] = Object.assign({}, parts[id], d.from.at || d.from.home ? { x: H[0], y: H[1], home: true } : { x: d.from.x, y: d.from.y, home: false });
      this.setState({ parts: parts, dragging: null, cand: null, bad: null, disp: null, flash: hit, shake: id });
      this.buzz([12, 40, 12]);
      this.feedback(o ? D.msg.taken : this.wrongMsg(def.kind, hit), 'bad', B[0] + so.ax, B[1] + so.ay);
      this.later(() => this.setState({ flash: null, shake: null }), 650);
      return;
    }
    const pos = st.disp || raw;
    const cy = pos.y + def.h / 2;
    if (L.trayTop && cy > L.trayTop) {
      const H = L.home[id]; parts[id] = Object.assign({}, parts[id], { x: H[0], y: H[1], home: true });
      this.setState({ parts: parts, dragging: null, cand: null, bad: null, disp: null, selected: null });
      return;
    }
    // Left on the board but not in a slot: it goes back to the table, so it can't look plugged in or hide the slots.
    if (pos.x + def.w > B[0] && pos.x < B[0] + 488 && pos.y + def.h > B[1] && pos.y < B[1] + 610) {
      const H = L.home[id]; parts[id] = Object.assign({}, parts[id], { x: H[0], y: H[1], home: true });
      this.setState({ parts: parts, dragging: null, cand: null, bad: null, disp: null, selected: null });
      this.feedback("It isn't in a slot yet, so it went back to the table.", 'bad', ax + B[0], ay + B[1]); return;
    }
    parts[id] = Object.assign({}, parts[id], { x: pos.x, y: pos.y, home: false });
    this.setState({ parts: parts, dragging: null, cand: null, bad: null, disp: null });
  }

  place(id, sid, extra) {
    // One part per slot: if this slot is already full, use the nearest empty one of the same kind.
    const full = this.occupant(sid, this.state.parts);
    if (full && full !== id) {
      const S = this.D.sockets, from = S[sid], free = Object.keys(S).filter((k) => S[k].acc === from.acc && !this.occupant(k, this.state.parts)).sort((m, n) => Math.hypot(S[m].ax - from.ax, S[m].ay - from.ay) - Math.hypot(S[n].ax - from.ax, S[n].ay - from.ay));
      if (!free.length) { this.setState({ dragging: null, cand: null, bad: null, disp: null }); return; }
      sid = free[0];
    }
    const st = this.state, D = this.D, def = D.parts[id], p = st.parts[id], so = D.sockets[sid], B = this.L().board;
    const ok = !def.step || this.aligned(p.rot);
    const parts = Object.assign({}, st.parts); parts[id] = Object.assign({}, p, { at: sid, rest: !ok, home: false });
    // Seated: no card pops up (it could cover the tray); not lined up: keep it selected so the card explains why.
    const next = Object.assign({ parts: parts, selected: ok ? null : id }, extra || {}, this.powerOff(false));
    if (ok) {
      next.seatAt = sid; next.fb = null; next.flash = null;
      next.say = D.info[def.kind].title + ' installed in the ' + so.short + '.';
      this.buzz(15);
      this.later(() => this.setState({ seatAt: null }), 700);
    }
    this.setState(next);
    if (!ok) { this.buzz([12, 40, 12]); this.setState({ say: D.msg[def.kind + 'Key'] }); }  // the info card explains it
  }

  rotate(id) {
    const st = this.state, D = this.D, def = D.parts[id]; if (!def.step) return;
    const p = st.parts[id]; if (p.at && !p.rest) return;
    const rot = p.rot + def.step, np = Object.assign({}, p, { rot: rot });
    const parts = Object.assign({}, st.parts), next = { parts: parts };
    if (p.at && p.rest && this.aligned(rot)) {
      np.rest = false; next.seatAt = p.at; next.fb = null; Object.assign(next, this.powerOff(false)); next.selected = null; // the card would cover the Power button on a phone
      next.say = D.info[def.kind].title + ' installed in the ' + D.sockets[p.at].short + '.';
      this.buzz(15);
      this.later(() => this.setState({ seatAt: null }), 900);
    }
    parts[id] = np; this.setState(next);
  }

  remove(id) {
    const st = this.state, H = this.L().home, p = st.parts[id];
    if (!p.at) return;
    const parts = Object.assign({}, st.parts); parts[id] = Object.assign({}, p, { at: null, rest: false, home: true, x: H[id][0], y: H[id][1] });
    this.setState(Object.assign({ parts: parts, selected: null, say: this.D.info[this.D.parts[id].kind].title + ' taken out.' }, this.powerOff(false)));
  }

  partClick(id) {
    if (Date.now() - this.lastDrag < 400) return;
    this.select(this.state.selected === id ? null : id);
  }

  // Select a part, 'board', or nothing; remember which kinds of part were looked at (challenge 3).
  select(id) {
    const st = this.state, next = { selected: id, showChal: false };
    if (id) {
      const kind = id === 'board' ? 'board' : this.D.parts[id] ? this.D.parts[id].kind : null;
      if (kind && !st.chal.seen[kind]) {
        const seen = Object.assign({}, st.chal.seen); seen[kind] = true;
        next.chal = Object.assign({}, st.chal, { seen: seen });
      }
      next.say = id === 'board' ? 'Motherboard.' : this.D.parts[id] ? this.D.info[this.D.parts[id].kind].title + '.' : '';
    }
    this.setState(next);
  }

  pickBoard() {
    if (Date.now() - this.lastDrag < 400) return;
    const st = this.state;
    if (st.selected && st.selected !== 'board') { this.setState({ selected: null }); return; }
    this.select(st.selected === 'board' ? null : 'board');
  }

  partKey(id, e) {
    const k = e.key;
    if (k === 'r' || k === 'R') { e.preventDefault(); this.rotate(id); }
    else if (k === 'l' || k === 'L') { e.preventDefault(); this.setState({ labels: !this.state.labels }); }
    else if (k === 'Escape') { this.setState({ selected: null }); }
    else if ((k === 'Delete' || k === 'Backspace') && this.state.parts[id].at) { e.preventDefault(); this.remove(id); }
  }

  inHand(st) { const s = st.selected; return s && this.D.parts[s] && !(st.parts[s].at && !st.parts[s].rest) ? s : null; }

  sockClick(sid) {
    if (Date.now() - this.lastDrag < 400) return;
    const st = this.state, D = this.D, sel = this.inHand(st), so = D.sockets[sid], B = this.L().board;
    if (sel) {
      const def = D.parts[sel], o = this.occupant(sid, st.parts);
      if (o === sel) { this.setState({ selected: null }); return; }
      if (so.acc !== def.kind || o) {
        this.setState({ flash: sid, shake: sel });
        this.buzz([12, 40, 12]);
        this.feedback(o ? D.msg.taken : this.wrongMsg(def.kind, sid), 'bad', B[0] + so.ax, B[1] + so.ay);
        this.later(() => this.setState({ flash: null, shake: null }), 650);
        return;
      }
      const touch = Object.assign({}, st.touch); touch[sel] = ++this.tc;
      this.place(sel, sid, { touch: touch });
      return;
    }
    this.setState({ selected: 'sock:' + sid, showChal: false });
  }

  catchTap(e) {
    // Tap anywhere near a slot while holding a part: pick the nearest slot it fits.
    const st = this.state, sel = this.inHand(st); if (!sel) return;
    const pt = this.toStage(e); if (!pt) return;
    const D = this.D, B = this.L().board, kind = D.parts[sel].kind, x = pt.x - B[0], y = pt.y - B[1];
    let best = null, inside = null;
    Object.keys(D.sockets).forEach((sid) => {
      const so = D.sockets[sid], r = so.r;
      if (x >= r[0] - 4 && x <= r[0] + r[2] + 4 && y >= r[1] - 4 && y <= r[1] + r[3] + 4) inside = sid;
      if (so.acc !== kind || this.occupant(sid, st.parts)) return;
      const cx = Math.max(r[0], Math.min(r[0] + r[2], x)), cy = Math.max(r[1], Math.min(r[1] + r[3], y)), dd = Math.hypot(x - cx, y - cy);
      if (dd < 44 && (!best || dd < best.d)) best = { sid: sid, d: dd };
    });
    if (best) this.sockClick(best.sid); else if (inside) this.sockClick(inside);
  }

  matDown(e) {
    const t = e.target;
    if (e.pointerType) this.touchy = e.pointerType === 'touch';
    if (t && t.closest && (t.closest('button') || t.closest('details'))) return;
    if (this.state.selected || this.state.showChal) this.setState({ selected: null, showChal: false });
  }

  togglePower() {
    this.clearPower();
    const st = this.state, D = this.D;
    if (st.power !== 'off') { this.setState({ power: 'off', led: null, ledFail: null, screen: 'off', result: null, say: 'Power off.' }); return; }
    const P = st.parts, seated = (id) => !!P[id].at && !P[id].rest;
    const rams = ['ram1', 'ram2'].filter(seated);
    // This processor has built-in graphics, so a missing graphics card never stops start-up.
    const has = { CPU: seated('cpu'), DRAM: rams.length > 0, VGA: true, BOOT: P.ssd.at === 'm2' };
    const order = ['CPU', 'DRAM', 'VGA', 'BOOT'];
    let fail = null; for (let i = 0; i < order.length; i++) if (!has[order[i]]) { fail = order[i]; break; }
    const last = fail ? order.indexOf(fail) : 3;
    this.setState({ power: 'post', screen: 'post', led: null, ledFail: null, result: null, selected: null, fb: null, say: 'Starting up.' });
    for (let i = 0; i <= last; i++) this.plater(() => this.setState({ led: order[i] }), 250 + i * 450);
    this.plater(() => {
      const chal = Object.assign({}, this.state.chal);
      if (fail) {
        const lights = Object.assign({}, chal.lights); lights[fail] = true; chal.lights = lights;
        this.setState({ power: 'on', led: null, ledFail: fail, screen: fail === 'BOOT' ? 'noboot' : 'nosignal', result: { kind: 'fail', key: fail }, chal: chal, say: D.result[fail].title + '. ' + D.result[fail].line });
      } else {
        const lanes = {}; rams.forEach((r) => { lanes[D.sockets[P[r].at].lane] = true; });
        const k = P.gpu.at !== 'x16' ? 'igpu' : rams.length === 1 ? 'one' : (lanes.A && lanes.B ? 'dual' : 'same');
        chal.ready = true;
        this.setState({ power: 'on', led: null, ledFail: null, screen: 'ready', result: { kind: 'ok', key: k }, chal: chal, say: D.result[k].title + ' ' + D.result[k].line });
      }
    }, 250 + (last + 1) * 450);
  }

  reset() {
    this.clearPower();
    this.setState({ parts: this.freshParts(this.state.layout), touch: {}, selected: null, dragging: null, cand: null, bad: null, disp: null, fb: null, flash: null, seatAt: null, shake: null, power: 'off', led: null, ledFail: null, screen: 'off', result: null, showChal: false, say: 'All parts are back.' });
  }

  renderVals() {
    const st = this.state, D = this.D, L = D.layouts[st.layout], B = L.board, s = st.scale;
    const sel = st.selected, selPart = sel && D.parts[sel] ? sel : null;
    const held = this.inHand(st);
    const heldId = st.dragging || held, heldKind = heldId ? D.parts[heldId].kind : null;
    const ranks = {};
    D.order.slice().sort((a, b) => (st.touch[a] || 0) - (st.touch[b] || 0)).forEach((id, i) => { ranks[id] = i; });
    const shadows = {
      drag: 'drop-shadow(0 22px 16px rgba(18,32,42,.32))', held: 'drop-shadow(0 14px 12px rgba(18,32,42,.30))',
      free: 'drop-shadow(0 4px 4px rgba(18,32,42,.30))', rest: 'drop-shadow(0 16px 12px rgba(18,32,42,.34))', seated: 'drop-shadow(0 1px 1px rgba(0,0,0,.45))'
    };

    const mk = (id) => {
      const def = D.parts[id], p = st.parts[id], pos = this.facePos(id, st), base = this.partScale(id, st);
      const dragging = st.dragging === id, isHeld = !dragging && sel === id && !p.at, seated = !!p.at && !p.rest;
      const lvl = dragging ? 'drag' : isHeld ? 'held' : p.at ? (p.rest ? 'rest' : 'seated') : 'free';
      // not lined up: the part is held just above the socket, never shown as seated
      const sc = lvl === 'drag' ? 1.06 : lvl === 'held' ? base * 1.06 : lvl === 'rest' ? 1.05 : base;
      const lift = lvl === 'rest' ? { x: -5, y: -10 } : { x: 0, y: 0 };
      const z = lvl === 'drag' ? 60 : lvl === 'held' ? 50 : lvl === 'rest' ? 36 : lvl === 'seated' ? (def.kind === 'gpu' || def.kind === 'ram' ? 16 : 10) : 30 + ranks[id];
      let faceTf = 'none', faceOp = 1, edgeTf = 'scaleY(0)', edgeOp = 0;
      if (seated && def.kind === 'ram') { faceTf = 'perspective(900px) rotateY(80deg)'; faceOp = 0; }
      if (seated && def.kind === 'gpu') { faceTf = 'perspective(900px) rotateX(84deg)'; faceOp = 0; edgeTf = 'none'; edgeOp = 1; }
      const pad = 8 / sc;
      let hit = [-pad, -pad, def.w + pad * 2, def.h + pad * 2];
      if (seated && def.kind === 'gpu') hit = [def.edge.x, def.ay + def.edge.y, def.edge.w, def.edge.h];
      if (seated && def.kind === 'ram') hit = [def.ax - 9, -6, 18, def.h + 12];
      const anim = st.shake === id ? 'shake .4s ease' : (id === 'ssd' && seated ? 'm2in .6s cubic-bezier(.3,.7,.4,1)' : 'none');
      const where = p.at ? (p.rest ? 'sitting on the ' + D.sockets[p.at].short + ', not lined up' : 'installed in the ' + D.sockets[p.at].short) : 'goes in the ' + D.info[def.kind].goes;
      return {
        w: def.w, h: def.h, ox: def.w / 2, oy: def.h / 2,
        tf: 'translate(' + (pos.x + lift.x) + 'px, ' + (pos.y + lift.y) + 'px) rotate(' + p.rot + 'deg) scale(' + sc + ')',
        tr: dragging ? 'transform 60ms linear, filter 200ms ease' : 'transform 440ms cubic-bezier(.2,1.2,.4,1), filter 300ms ease',
        sh: shadows[lvl], z: z, faceTf: faceTf, faceOp: faceOp, edgeTf: edgeTf, edgeOp: edgeOp, anim: anim,
        ex: def.edge ? def.edge.x : 0, ey: def.edge ? def.ay + def.edge.y : 0, ew: def.edge ? def.edge.w : 0, eh: def.edge ? def.edge.h : 0,
        hx: hit[0], hy: hit[1], hw: hit[2], hh: hit[3],
        keyOp: def.kind === 'cpu' && !seated ? 1 : 0, stripOp: seated ? 1 : 0, sx: def.ax - 3.5, clx: def.ax - 8, cby: def.h + 0.8,
        label: D.info[def.kind].title + (id === 'ram1' ? ' 1' : id === 'ram2' ? ' 2' : '') + ', ' + where,
        pressed: sel === id ? 'true' : 'false',
        down: (e) => this.pDown(id, e), click: () => this.partClick(id), key: (e) => this.partKey(id, e)
      };
    };

    const sockets = Object.keys(D.sockets).map((sid) => {
      const so = D.sockets[sid], o = this.occupant(sid, st.parts);
      const compat = !!heldKind && so.acc === heldKind && (!o || o === heldId);
      const acc = heldKind ? D.accent[heldKind] : '#FFFFFF';
      let bc = 'transparent', bs = 'solid', bg = 'transparent', anim = 'none';
      if (compat && o !== heldId) { bc = acc; bs = 'dashed'; bg = acc + '2E'; anim = st.dragging ? 'none' : 'pulse 1.4s ease-in-out infinite'; }
      if (st.cand === sid) { bs = 'solid'; bg = acc + '44'; anim = 'none'; }
      if (st.bad === sid) { bc = '#FF5A47'; bs = 'dashed'; bg = 'rgba(255,90,71,.14)'; }
      if (o && st.parts[o].rest) { bc = '#FFB224'; bs = 'solid'; }
      if (st.flash === sid) { bc = '#FF5A47'; bs = 'solid'; anim = 'flash .6s ease'; }
      if (st.seatAt === sid) anim = 'seat .65s ease-out';
      return {
        x: so.r[0], y: so.r[1], w: so.r[2], h: so.r[3], bc: bc, bs: bs, bg: bg, anim: anim,
        pe: o && !heldId ? 'none' : 'auto',
        label: so.name + (o ? ', holds the ' + D.info[D.parts[o].kind].short : ', empty'),
        click: () => this.sockClick(sid)
      };
    });

    let ghost = null;
    if (st.dragging && st.cand) {
      const so = D.sockets[st.cand], k = heldKind, def = D.parts[st.dragging];
      const f = k === 'ram' ? [so.ax - 7, so.ay - def.ay, 14, def.h] : k === 'gpu' ? [so.ax - def.ax + def.edge.x, so.ay + def.edge.y, def.edge.w, def.edge.h] : [so.ax - def.ax, so.ay - def.ay, def.w, def.h];
      ghost = { x: B[0] + f[0], y: B[1] + f[1], w: f[2], h: f[3], c: D.accent[k] };
    }

    const leds = ['CPU', 'DRAM', 'VGA', 'BOOT'].map((n, i) => {
      const on = st.led === n, fail = st.ledFail === n;
      return { name: n, fail: fail, plain: { CPU: 'CPU: processor', DRAM: 'DRAM: memory', VGA: 'VGA: graphics', BOOT: 'BOOT: storage' }[n], y: 9 + i * 19.5, ty: 7.5 + i * 19.5, bg: fail ? '#FF5A47' : on ? '#FFB224' : '#34424D', glow: fail ? '0 0 9px 2px rgba(255,90,71,.8)' : on ? '0 0 9px 2px rgba(255,178,36,.75)' : 'none' };
    });

    const scr = {
      post: st.screen === 'post', nosig: st.screen === 'nosignal', noboot: st.screen === 'noboot', ready: st.screen === 'ready',
      bg: st.screen === 'ready' ? '#E8F1F8' : st.screen === 'off' ? '#0B0E11' : '#12171C'
    };
    const pw = {
      x: L.pwr[0], y: L.pwr[1], s: L.pwr[2], ly: L.pwr[1] + L.pwr[2] + 6,
      ring: st.power === 'off' ? '#9FB0BA' : '#3FA35B', icon: st.power === 'off' ? '#1B1D21' : '#2E8A4D',
      label: st.power === 'off' ? 'Power on' : 'Power off'
    };

    let fb = { show: false, left: 0, top: 0, w: 280, text: '', dot: '#FF5A47' };
    if (st.fb) {
      const W = L.sw * s, w = Math.min(300, W - 16), px = st.fb.ax * s, py = st.fb.ay * s;
      let top = py - 96; if (top < 6) top = py + 28;
      fb = { show: true, w: w, left: Math.max(8, Math.min(W - w - 8, px - w / 2)), top: top, text: st.fb.text, dot: st.fb.tone === 'bad' ? '#FF5A47' : '#FFB224' };
    }

    // Where a part (or the board, or a slot) is drawn now, in stage px: used for the highlight, labels and the card.
    const foot = (id) => {
      if (id === 'board') return { x: B[0], y: B[1], w: 488, h: 610 };
      if (id.indexOf('sock:') === 0) { const r = D.sockets[id.slice(5)].r; return { x: B[0] + r[0], y: B[1] + r[1], w: r[2], h: r[3] }; }
      const def = D.parts[id], p = st.parts[id], pos = this.facePos(id, st), seated = !!p.at && !p.rest;
      if (seated && def.kind === 'ram') return { x: pos.x + def.ax - 9, y: pos.y - 22, w: 18, h: def.h + 35 };
      if (seated && def.kind === 'gpu') return { x: pos.x + def.edge.x, y: pos.y + def.ay + def.edge.y, w: def.edge.w, h: def.edge.h };
      const lift = p.rest ? { x: -5, y: -10 } : { x: 0, y: 0 };
      const sc = st.dragging === id ? 1.06 : p.rest ? 1.05 : this.partScale(id, st) * (sel === id && !p.at ? 1.06 : 1);
      const turned = ((p.rot % 180) + 180) % 180 === 90, w = (turned ? def.h : def.w) * sc, h = (turned ? def.w : def.h) * sc;
      const cx = pos.x + lift.x + def.w / 2, cy = pos.y + lift.y + def.h / 2;
      return { x: cx - w / 2, y: cy - h / 2, w: w, h: h };
    };
    const kindOf = (id) => (id === 'board' ? 'board' : D.parts[id] ? D.parts[id].kind : null);
    const colorOf = (k) => (k === 'board' ? '#7D8A95' : D.accent[k]);

    // Highlight the selected thing (not while it is being dragged).
    let hl = { show: false, x: 0, y: 0, w: 0, h: 0, c: '#FFFFFF', glow: 'transparent' };
    if (sel && !st.dragging) {
      const f = foot(sel), k = kindOf(sel), c = k ? colorOf(k) : '#8FA4B1', pad = sel === 'board' ? 2 : 5;
      hl = { show: true, x: f.x - pad, y: f.y - pad, w: f.w + pad * 2, h: f.h + pad * 2, c: c, glow: c + '88' };
    }

    // Labels: the plain name of each part, so nobody needs the brand print to know what it is.
    const compact = st.layout === 'P', fs = compact ? 20 : Math.round(Math.max(15, Math.min(25, 15 / st.scale)));
    const labels = [];
    if (st.labels) {
      const lab = (text, k, x, y) => labels.push({ text: text, c: colorOf(k), x: Math.round(x), y: Math.round(y), fs: fs, dot: 12, pad: '5px 12px 5px 9px' });
      lab('Motherboard', 'board', B[0] + (compact ? 110 : 100), B[1] + 596);
      const seatedRam = ['ram1', 'ram2'].filter((r) => st.parts[r].at && !st.parts[r].rest && st.dragging !== r);
      const isFree = (r) => !st.parts[r].at && st.dragging !== r, fa = foot('ram1'), fb2 = foot('ram2');
      const freePair = isFree('ram1') && isFree('ram2') && Math.abs(fa.x - fb2.x) < 160 && Math.abs(fa.y + fa.h - fb2.y - fb2.h) < 30;
      ['cpu', 'ram1', 'ram2', 'ssd', 'gpu'].forEach((id) => {
        const def = D.parts[id], p = st.parts[id], f = foot(id), seated = !!p.at && !p.rest && st.dragging !== id;
        if (def.kind === 'ram' && seated) return;
        if (id === 'ram2' && freePair) return;
        if (id === 'ram1' && freePair) {  // one label for the pair (on the phone, across the middle of the sticks)
          const g = foot('ram2'), mx = (f.x + f.w / 2 + g.x + g.w / 2) / 2;
          lab('RAM', 'ram', mx, f.y + f.h * 0.5); return;
        }
        if (def.kind === 'gpu' && seated) { lab('Graphics card', 'gpu', f.x + f.w * 0.62, f.y + f.h * 0.72); return; }
        if (def.kind === 'cpu' && seated) { lab('Processor', 'cpu', f.x + f.w / 2, f.y - 18); return; }
        if (def.kind === 'ssd' && seated) { lab('SSD', 'ssd', f.x + f.w / 2, f.y + f.h + 16); return; }
        if (def.kind === 'cpu') { lab('Processor', 'cpu', f.x + f.w / 2, Math.max(12, f.y - 18)); return; }
        const name = { ram: 'RAM', ssd: 'SSD', gpu: 'Graphics card' }[def.kind];
        lab(name, def.kind, f.x + f.w / 2, Math.min(L.sh - 12, f.y + f.h + 18));
      });
      if (seatedRam.length) {
        const xs = seatedRam.map((r) => foot(r)), cx = xs.reduce((a, f) => a + f.x + f.w / 2, 0) / xs.length;
        lab('RAM', 'ram', cx, xs[0].y - (compact ? 4 : 10));
      }
    }

    // Information card next to the selected part.
    let card = { show: false, left: 0, top: 0, w: 280, title: '', color: '#FFFFFF', status: '', statusColor: '#566069', hasStatus: false, what: '', why: '', hasWhy: false, hasActions: false, rotate: false, remove: false };
    if (sel && !st.dragging) {
      let c = null;
      if (sel === 'board') {
        const inf = D.info.board;
        c = { title: inf.title, color: colorOf('board'), status: '', what: inf.what, why: inf.why };
      } else if (selPart) {
        const def = D.parts[selPart], p = st.parts[selPart], inf = D.info[def.kind];
        let status, statusColor = '#566069';
        if (p.at && p.rest) { status = 'Not in yet'; statusColor = '#B76E00'; }
        else if (p.at) { const sh = D.sockets[p.at].short; status = 'Installed in ' + (sh.indexOf('slot ') === 0 ? sh : 'the ' + sh); statusColor = '#2E7D46'; }
        else status = 'Drag it, or tap the ' + inf.goes;
        if (def.kind === 'ram') status = (selPart === 'ram1' ? 'Stick 1 · ' : 'Stick 2 · ') + status.charAt(0).toLowerCase() + status.slice(1);
        c = { title: inf.title, color: D.accent[def.kind], status: status, statusColor: statusColor,
              what: p.at && p.rest ? D.msg[def.kind + 'Key'] : inf.what, why: p.at && p.rest ? '' : inf.why,
              rotate: !!def.step && !(p.at && !p.rest), remove: !!p.at };
      } else if (sel.indexOf('sock:') === 0) {
        const sid = sel.slice(5), so = D.sockets[sid], o = this.occupant(sid, st.parts), si = D.sockInfo[so.acc === 'ram' ? 'ram' : sid];
        c = { title: so.name, color: '#8FA4B1', status: o ? 'Holds the ' + D.info[D.parts[o].kind].short : 'Empty', what: si.line, why: '' };
      }
      // On a phone a card would cover the slots while a part is in hand: the bottom bar says what to do instead.
      const inHandNow = selPart && !st.parts[selPart].at;
      if (c && compact && inHandNow) c = null;
      if (c) {
        const W = L.sw * s, H = L.sh * s, w = Math.min(compact ? 340 : 290, W - 16), estH = 150 + (c.why ? 40 : 0) + (c.rotate || c.remove ? 56 : 0);
        const f = foot(sel), r = { x: f.x * s, y: f.y * s, w: f.w * s, h: f.h * s };
        let left, top;
        if (inHandNow && r.y + r.h + 14 + estH <= H) { left = r.x + r.w / 2 - w / 2; top = r.y + r.h + 14; }  // keep the board clear
        else if (inHandNow && r.y - 14 - estH >= 0) { left = r.x + r.w / 2 - w / 2; top = r.y - 14 - estH; }
        else if (!compact && r.x + r.w + 16 + w <= W - 8) { left = r.x + r.w + 16; top = r.y; }
        else if (!compact && r.x - 16 - w >= 8) { left = r.x - 16 - w; top = r.y; }
        else if (r.y + r.h + 14 + estH <= H) { left = r.x + r.w / 2 - w / 2; top = r.y + r.h + 14; }
        else { left = r.x + r.w / 2 - w / 2; top = r.y - 14 - estH; }
        left = Math.max(8, Math.min(W - w - 8, left)); top = Math.max(8, Math.min(H - estH, top));
        card = Object.assign(card, c, { show: true, left: Math.round(left), top: Math.round(top), w: w, hasStatus: !!c.status, hasWhy: !!c.why, hasActions: !!(c.rotate || c.remove), statusColor: c.statusColor || '#566069' });
      }
    }

    // Bottom bar: what to do next, or what the computer is doing.
    let bar = { color: '#22303A', hasTitle: false, title: '', line: 'Drag parts onto the board, or tap one to learn more.', off: false };
    if (st.result) {
      const r = D.result[st.result.key];
      bar = { color: st.result.kind === 'fail' ? '#FF5A47' : '#3FA35B', hasTitle: true, title: r.title, line: r.line, off: true };
    } else if (st.power === 'post') {
      bar = { color: '#FFB224', hasTitle: true, title: 'Starting up…', line: 'The board checks each part in order: CPU (processor), DRAM (memory), VGA (graphics), BOOT (storage).', off: true };
    } else if (st.dragging) {
      const def = D.parts[st.dragging], inf = D.info[def.kind];
      if (st.cand) bar = Object.assign(bar, { color: '#3FA35B', line: 'Let go to put it in the ' + D.sockets[st.cand].short + '.' });
      else if (st.bad) bar = Object.assign(bar, { color: '#FF5A47', line: 'Won’t fit here. ' + (this.occupant(st.bad, st.parts) ? D.msg.taken : this.wrongMsg(def.kind, st.bad)) });
      else bar = Object.assign(bar, { color: D.accent[def.kind], line: 'The ' + inf.short + ' goes in the ' + inf.goes + '.' });
    } else if (held) {
      bar.line = 'Tap a glowing slot to put it in, or drag it there.';
      if (compact && !st.parts[held].at) { bar.hasTitle = true; bar.title = D.info[D.parts[held].kind].title; bar.color = D.accent[D.parts[held].kind]; }
    }
    bar.wrap = compact ? 'nowrap' : 'wrap'; bar.listFlex = compact ? '1 1 100%' : '1 1 auto'; bar.justify = compact ? 'flex-start' : 'flex-end';

    const chips = [['board', 'Motherboard'], ['cpu', 'Processor'], ['ram1', 'Memory 1'], ['ram2', 'Memory 2'], ['ssd', 'Storage'], ['gpu', 'Graphics card']].map((c) => {
      const isBoard = c[0] === 'board', p = isBoard ? null : st.parts[c[0]], inst = isBoard || (!!p.at && !p.rest), col = colorOf(kindOf(c[0]));
      return { label: c[1], dot: inst ? col : 'transparent', ring: inst ? col : '#8E979F', pressed: sel === c[0] ? 'true' : 'false',
               pick: () => this.select(sel === c[0] ? null : c[0]) };
    });

    const nl = ['CPU', 'DRAM', 'BOOT'].filter((k) => st.chal.lights[k]).length;
    const ns = ['board', 'cpu', 'ram', 'ssd', 'gpu'].filter((k) => st.chal.seen[k]).length;
    const chals = [
      { title: 'Get the computer to start.', hint: 'Put parts in, then press Power.', done: st.chal.ready },
      { title: 'Find three status lights.', hint: nl + ' of 3 found. What happens when a part is missing? Why does VGA never stay on?', done: nl === 3 },
      { title: 'Find out what each part does.', hint: ns + ' of 5. Tap a part, or its name at the bottom.', done: ns === 5 }
    ].map((c) => Object.assign(c, { bd: c.done ? '#3FA35B' : '#AEB5BB', bg: c.done ? '#3FA35B' : '#FFFFFF' }));

    const cpuHeld = heldKind === 'cpu' || (st.parts.cpu.at === 'cpu' && st.parts.cpu.rest);
    const ks = D.sockets.cpu;
    const sockKey = { x: ks.ax - 42.6, y: ks.ay + 31.6, op: cpuHeld ? 1 : 0, anim: cpuHeld ? 'pulse 1.2s ease-in-out infinite' : 'none' };
    const hostW = (document.querySelector('[data-stage-host]') || {}).clientWidth || 0, big = st.layout === 'L' && (hostW - L.sw * s) / 2 > 60 * s;
    const bi = D.board.imageBox, lt = D.board.lights;
    return {
      img: this.images,
      wrapRef: this.wrapRef, wrapW: Math.round(L.sw * s), wrapH: Math.round(L.sh * s), sw: L.sw, sh: L.sh, scale: s, bx: B[0], by: B[1],
      bimg: { x: bi[0], y: bi[1], w: bi[2], h: bi[3] }, lights: big ? { x: -58, y: 120, s: 3, o: '100% 0', fs: 8, side: 'left' } : { x: lt[0], y: lt[1], s: 1, o: '0 0', fs: 16, side: 'right' },
      mat: this.props.matColor ?? '#C9D7DE',
      cpu: mk('cpu'), ram1: mk('ram1'), ram2: mk('ram2'), ssd: mk('ssd'), gpu: mk('gpu'),
      sockets: sockets, leds: leds, hasGhost: !!ghost, ghost: ghost || { x: 0, y: 0, w: 0, h: 0, c: 'transparent' },
      catcher: !!held && !st.dragging, sockKey: sockKey,
      hl: hl, labels: labels, card: card, bar: bar, chips: chips,
      labelsOn: st.labels ? 'true' : 'false', lblBox: { on: st.labels, bd: st.labels ? '#1B1D21' : '#AEB5BB', bg: st.labels ? '#1B1D21' : '#FFFFFF' },
      toggleLabels: () => this.setState({ labels: !this.state.labels, say: this.state.labels ? 'Labels hidden.' : 'Labels shown.' }),
      brdPressed: sel === 'board' ? 'true' : 'false', pickBoard: () => this.pickBoard(),
      scr: scr, pw: pw, mon: { x: L.mon[0], y: L.mon[1], s: L.mon[2] }, fb: fb,
      chals: chals, chalCount: chals.filter((c) => c.done).length, showChal: st.showChal, chalExp: st.showChal ? 'true' : 'false', say: st.say,
      matDown: (e) => this.matDown(e),
      catchTap: (e) => this.catchTap(e),
      togglePower: () => this.togglePower(),
      rotateSel: () => { if (selPart) this.rotate(selPart); },
      removeSel: () => { if (selPart) this.remove(selPart); },
      deselect: () => this.setState({ selected: null }),
      reset: () => this.reset(),
      toggleChal: () => this.setState({ showChal: !st.showChal })
    };
  }
}

PrismRuntime.mount(document.getElementById('app'), document.getElementById('lab-view'), LabComponent, {
  matColor: '#C9D7DE',
  snapRadius: 70
});
