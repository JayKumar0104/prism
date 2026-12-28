// PRISM — Open a Picture lab: model, timeline and interaction logic.
// The view is the <template id="lab-view"> in index.html; renderVals() returns everything it uses.
// Settings: recording (hide header and bottom bar for screen recordings) — set with ?record in the URL.
// Test hook: window.__prismLab is this component (state, motion(), openPic(), closePic(), togglePower(), reset()).
class LabComponent extends PrismRuntime.Component {
  constructor(props) {
    super(props);
    // Pictures: original 16×16 pixel art, cut into 16 pieces of 4×4 pixels.
    const RAW = {
      fish: { name: 'Fish',
        pal: { b: '#3B8FD9', B: '#2B6CB0', o: '#F28C28', O: '#C9621A', w: '#FFFFFF', k: '#1B1D21', g: '#3FA35B', s: '#E8D19A' },
        rows: ['bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbwbbb', 'bbbbbbbbbbbbbbwb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbooobbbbbb', 'bbbbbooooooobbbb', 'bOObooooooooobbb', 'bOOoooooooookobb',
               'bOOooooooooooobb', 'bOObooooooooobbb', 'bbbbbooooooobbbb', 'bbbbbbbooobbbbbb', 'bbbgbbbbbbbbbgbb', 'bbgbgbbbbbbbgbgb', 'bbgbgbbbbbbbbgbb', 'ssssssssssssssss'] },
      rocket: { name: 'Rocket',
        pal: { d: '#1E2A4A', s: '#FFFFFF', w: '#E9EEF2', r: '#E0533D', l: '#7CC4F0', f: '#F28C28', y: '#FFD43B' },
        rows: ['dddddddrrddddsdd', 'dsddddrwwrdddddd', 'ddddddwwwwdddddd', 'ddddddwllwddddsd', 'ddddddwllwdddddd', 'dddsddwwwwdddddd', 'ddddddwwwwdddddd', 'ddddddwrrwdddddd',
               'dddddrwwwwrddsdd', 'ddddrrwwwwrrdddd', 'ddddrdwwwwdrdddd', 'ddsddddffddddddd', 'dddddfyyyyfddddd', 'ddddddfyyfdddddd', 'dddsdddffddddddd', 'dddddddddddsdddd'] },
      flower: { name: 'Flower',
        pal: { k: '#BFE3F7', y: '#FFC72C', n: '#7A4A1E', g: '#3FA35B', G: '#2E7D46', e: '#8B5E34' },
        rows: ['kkkkkkkkkkkkkkkk', 'kkkkkkyyyykkkkkk', 'kkkkyyyyyyyykkkk', 'kkkyyynnnnyyykkk', 'kkkyynnnnnnyykkk', 'kkkyynnnnnnyykkk', 'kkkyyynnnnyyykkk', 'kkkkyyyyyyyykkkk',
               'kkkkkkyyyykkkkkk', 'kkkkkkkggkkkkkkk', 'kkkGGkkggkkkkkkk', 'kkkkGGkggkkGGkkk', 'kkkkkGGggkGGkkkk', 'kkkkkkkggGGkkkkk', 'eeeeeeeggeeeeeee', 'eeeeeeeeeeeeeeee'] }
    };
    this.order = ['fish', 'rocket', 'flower'];
    this.PICS = {};
    this.order.forEach((id) => {
      const R = RAW[id], pieces = [];
      for (let j = 0; j < 16; j++) {
        const r0 = (j >> 2) * 4, c0 = (j & 3) * 4, px = [];
        let sr = 0, sg = 0, sb = 0;
        for (let rr = 0; rr < 4; rr++) for (let cc = 0; cc < 4; cc++) {
          const col = R.pal[R.rows[r0 + rr][c0 + cc]];
          px.push({ c: col });
          sr += parseInt(col.slice(1, 3), 16); sg += parseInt(col.slice(3, 5), 16); sb += parseInt(col.slice(5, 7), 16);
        }
        const avg = '#' + [sr, sg, sb].map((v) => Math.round(v / 16).toString(16).padStart(2, '0')).join('');
        pieces.push({ px: px, avg: avg, code: this.coded(avg) });
      }
      this.PICS[id] = { name: R.name, rows: R.rows, pieces: pieces };
    });
    this.SYS = this.coded('#8A96A0');

    // Timeline (ms after the action). Fixed, so every run looks the same.
    const T = { c0: 200, cdt: 120, cdur: 1100, p0: 3400, pdt: 160, p1: 600, ph: 250, p2: 900, b0: 300, bdt: 140, bdur: 1000, bootEnd: 2580 };
    T.copyEnd = T.c0 + 15 * T.cdt + T.cdur;
    T.openEnd = T.p0 + 15 * T.pdt + T.p1 + T.ph + T.p2;
    this.T = T;

    this.info = {
      ssd: { title: 'Storage (SSD)', color: '#5AA8FF', line: 'Where pictures and programs are saved.' },
      ram: { title: 'Memory (RAM)', color: '#A88BFF', line: 'The computer’s working space for what it is doing right now.' },
      cpu: { title: 'Processor (CPU)', color: '#E8B500', line: 'Follows instructions to work on information, one small step at a time.' },
      gpu: { title: 'Graphics card (GPU)', color: '#4CC273', line: 'Turns finished picture information into signals the screen can show.' },
      mon: { title: 'Screen (monitor)', color: '#7D8A95', line: 'Lights up tiny dots of color to show what the computer sends it.' }
    };
    // Board-relative rectangles of the installed parts (lab px, from lab-assets.json).
    // Installed positions come from assets/lab-assets.js (written by the Build a Computer photo pipeline).
    // Units: lab px, 2 px per millimetre. Part position = slot connector point − part connector point.
    const G = window.PRISM_ASSETS, gp = G.parts, so = G.board.sockets, dir = 'assets/';
    const at = (part, sock) => ({ x: +(so[sock].ax - part.ax).toFixed(1), y: +(so[sock].ay - part.ay).toFixed(1), w: part.w, h: part.h });
    const gpuPos = at(gp.gpu_face, 'x16');
    // An installed memory stick is drawn from above: a thin strip on the slot line, with its clips closed.
    const dimm = (sock) => { const a = at(gp.ram, sock); return Object.assign(a, { sx: +(a.x + gp.ram.ax - 3.5).toFixed(1), cx: +(a.x + gp.ram.ax - 8).toFixed(1), cty: +(a.y - 21.5).toFixed(1), cby: +(a.y + gp.ram.h + 0.8).toFixed(1) }); };
    this.inst = {
      board: { x: G.board.imageBox[0], y: G.board.imageBox[1], w: G.board.imageBox[2], h: G.board.imageBox[3] },
      ssd: at(gp.ssd, 'm2'), cpu: at(gp.cpu, 'cpu'), ramA: dimm('A2'), ramB: dimm('B2'),
      gpu: { x: +(gpuPos.x + gp.gpu_edge.x).toFixed(1), y: +(gpuPos.y + gp.gpu_face.ay + gp.gpu_edge.y).toFixed(1), w: gp.gpu_edge.w, h: gp.gpu_edge.h }
    };
    this.images = { board: dir + G.board.image, ssd: dir + gp.ssd.image, cpu: dir + gp.cpu.image, gpuEdge: dir + gp.gpu_edge.image };
    const I = this.inst;
    this.rects = { ssd: [I.ssd.x, I.ssd.y, I.ssd.w, I.ssd.h], ram: [I.ramA.x + I.ramA.w / 2 - 20, 12, I.ramB.x - I.ramA.x + 40, 307], cpu: [I.cpu.x, I.cpu.y, I.cpu.w, I.cpu.h], gpu: [I.gpu.x, I.gpu.y, I.gpu.w, I.gpu.h] };
    this.LAY = { L: this.mkLay('L'), P: this.mkLay('P') };
    this.questions = [
      { n: 1, text: 'Predict: what will happen to the saved picture when you open it?' },
      { n: 2, text: 'Open a picture. Watch each part of the computer.' },
      { n: 3, text: 'Is the original picture still in storage?' },
      { n: 4, text: 'Turn off the computer. What changes, and what stays the same?' },
      { n: 5, text: 'Turn it on again and try opening the picture again.' }
    ];
    this.raf = null;
    this.onResize = () => this.measure();
    this.tick = () => this.step();
    this.state = Object.assign({ layout: 'L', scale: 1, sel: null, showQ: false, say: '' }, this.fresh(0));
  }

  coded(hex) {
    const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const lum = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    const s = lum > 0.62 ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.42)';
    return 'repeating-linear-gradient(45deg,' + s + ' 0 2px,rgba(0,0,0,0) 2px 5px),' + hex;
  }

  mkLay(k) {
    if (k === 'L') {
      const B = [520, 55], b = (x, y) => [B[0] + x, B[1] + y];
      return { sw: 1344, sh: 700, B: B, bh: 610, mask: 'none', mon: { x: 24, y: 110, s: 1 }, pwr: [210, 468, 64],
        SP: { x: 1048, y: 372, s: 1.32 }, RP: { x: 1048, y: 40, s: 1.32 }, tk: 1,
        sEnt: [1048, 392], rEnt: [1048, 120],
        copy: [b(303, 310), b(418, 316), b(418, 105)],
        proc: [b(418, 105), b(418, 179.4), b(258.6, 179.4)],
        disp: [b(258.6, 179.4), b(120, 179.4), b(120, 412), [472, B[1] + 412], [472, 250], [460, 250]],
        cable: [[486, B[1] + 412], [472, B[1] + 412], [472, 250], [460, 250]],
        leadS: [b(303, 310), [1048, 392]], leadR: [b(418, 105), [1048, 120]] };
    }
    const B = [56, 292], b = (x, y) => [B[0] + x, B[1] + y];
    return { sw: 600, sh: 1056, B: B, bh: 486, mask: 'linear-gradient(#000 86%, rgba(0,0,0,0))', mon: { x: 120, y: 16, s: 0.857 }, pwr: [514, 96, 64],
      SP: { x: 16, y: 776, s: 1.278 }, RP: { x: 308, y: 776, s: 1.278 }, tk: 1.25,
      sEnt: [130, 776], rEnt: [446, 776],
      copy: [b(175, 332), b(418, 316)],
      proc: [b(418, 316), b(418, 179.4), b(258.6, 179.4)],
      disp: [b(258.6, 179.4), b(124, 179.4), b(124, 412), [10, B[1] + 412], [10, 140], [120, 140]],
      cable: [[22, B[1] + 412], [10, B[1] + 412], [10, 140], [120, 140]],
      leadS: [b(175, 332), [130, 776]], leadR: [b(418, 316), [446, 776]] };
  }

  emptyRam(withSys) {
    const ram = [];
    for (let k = 0; k < 48; k++) ram.push(withSys && k < 8 ? { pic: 'sys', i: k, free: false } : null);
    return ram;
  }
  fresh(t) { return { power: 'on', ram: this.emptyRam(true), win: null, op: null, ghost: null, now: t }; }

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
    if (this.raf) cancelAnimationFrame(this.raf);
  }
  componentDidUpdate(pp) { if (pp.recording !== this.props.recording) setTimeout(this.onResize, 30); }

  measure() {
    const host = document.querySelector('[data-stage-host]'); if (!host) return;
    const W = host.clientWidth; if (!W) return;
    const layout = W < 720 ? 'P' : 'L', Ld = this.LAY[layout];
    const hdrEl = document.querySelector('[data-hdr]'), inspEl = document.querySelector('[data-insp]');
    // The bottom bar grows when a button appears; reserve its tallest size so the stage never jumps.
    const bar = inspEl ? Math.max(inspEl.offsetHeight, layout === 'P' ? 118 : 64) : 0;
    const room = window.innerHeight - (hdrEl ? hdrEl.offsetHeight : 0) - (document.getElementById('guide') || { offsetHeight: 0 }).offsetHeight - bar - 30;
    let s = W / Ld.sw;
    s = Math.min(s, Math.max(layout === 'L' ? 0.6 : 0.5, room / Ld.sh), 1.6);
    if (layout !== this.state.layout) { this.setState({ layout: layout, scale: s }); setTimeout(this.onResize, 30); }
    else if (Math.abs(s - this.state.scale) > 0.003) this.setState({ scale: s });
  }

  clock() { return performance.now(); }
  kick() { if (!this.raf) this.raf = requestAnimationFrame(this.tick); }
  step() {
    this.raf = null;
    const t = this.clock(), st = this.state, patch = { now: t };
    let op = st.op, ghost = st.ghost;
    if (op && t >= op.end) {
      patch.op = op = null;
      patch.say = st.op.type === 'open' ? this.PICS[st.op.pic].name + ' is open.' : 'The computer is on.';
    }
    if (ghost && t >= ghost.at + 800) patch.ghost = ghost = null;
    this.setState(patch);
    if (op || ghost) this.kick();
  }

  arrive(op, i) { return op.start + this.T.c0 + i * this.T.cdt + this.T.cdur; }
  bootArrive(op, i) { return op.start + this.T.b0 + i * this.T.bdt + this.T.bdur; }
  land(op, j) { const T = this.T; return op.start + T.p0 + j * T.pdt + T.p1 + T.ph + T.p2; }

  // What RAM cell k shows at time t (cells being filled keep their old content until the copy arrives).
  shownCell(st, k, t) {
    const op = st.op;
    if (op && op.type === 'boot' && k < 8 && t < this.bootArrive(op, k)) return null;
    if (op && op.type === 'open' && op.idx[k] !== undefined && t < this.arrive(op, op.idx[k])) return op.prev[k];
    return st.ram[k];
  }
  freeOf(ram, pic) { return ram.map((c) => (c && c.pic === pic && !c.free ? { pic: c.pic, i: c.i, free: true } : c)); }

  openPic(pid) {
    const st = this.state, t = this.clock();
    if (st.power !== 'on' || st.op) return;
    if (st.win && st.win.pic === pid) { this.setState({ say: this.PICS[pid].name + ' is already open.' }); return; }
    let ram = st.ram.slice();
    if (st.win) ram = this.freeOf(ram, st.win.pic);
    const cells = [];
    for (let k = 8; k < 48 && cells.length < 16; k++) if (!ram[k] || ram[k].free) cells.push(k);
    const prev = {}, idx = {};
    cells.forEach((k, i) => { prev[k] = ram[k]; idx[k] = i; ram[k] = { pic: pid, i: i, free: false }; });
    const op = { type: 'open', pic: pid, start: t, end: t + this.T.openEnd, cells: cells, prev: prev, idx: idx };
    this.setState({ ram: ram, win: { pic: pid }, op: op, now: t, showQ: false, say: 'Opening ' + this.PICS[pid].name + '.' });
    this.kick();
  }

  closePic() {
    const st = this.state, t = this.clock();
    if (!st.win) return;
    let ram = st.ram.slice(), op = st.op;
    if (op && op.type === 'open') {
      op.cells.forEach((k, i) => { if (t < this.arrive(op, i)) ram[k] = op.prev[k]; });
      op = null;
    }
    ram = this.freeOf(ram, st.win.pic);
    this.setState({ ram: ram, win: null, op: op, now: t, say: 'Picture closed.' });
  }

  togglePower() {
    const st = this.state, t = this.clock();
    if (st.power === 'on') {
      const cells = [];
      for (let k = 0; k < 48; k++) { const c = this.shownCell(st, k, t); if (c) cells.push({ k: k, c: c }); }
      this.setState({ power: 'off', ram: this.emptyRam(false), win: null, op: null, ghost: { at: t, cells: cells }, now: t, say: 'The computer is off.' });
    } else {
      this.setState({ power: 'on', ram: this.emptyRam(true), win: null, op: { type: 'boot', start: t, end: t + this.T.bootEnd }, ghost: null, now: t, say: 'The computer is starting.' });
    }
    this.kick();
  }

  reset() {
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = null; }
    this.setState(Object.assign(this.fresh(this.clock()), { sel: null, showQ: false, say: 'The lab is reset.' }));
  }

  pick(id) { this.setState({ sel: this.state.sel === id ? null : id, showQ: false }); }

  // Geometry helpers (stage px).
  inSP(L, x, y) { return [L.SP.x + x * L.SP.s, L.SP.y + y * L.SP.s]; }
  inRP(L, x, y) { return [L.RP.x + x * L.RP.s, L.RP.y + y * L.RP.s]; }
  blockXY(r, i) { return r < 0 ? [76 + i * 14, 34] : [76 + (i % 8) * 14, 58 + r * 36 + Math.floor(i / 8) * 14]; }
  cellXY(k) { return [12 + (k % 8) * 24, 36 + Math.floor(k / 8) * 24]; }
  pieceXY(j) { return [(j % 4) * 48, Math.floor(j / 4) * 48]; }
  blockPos(L, pic, i) { const p = this.blockXY(pic === 'sys' ? -1 : this.order.indexOf(pic), i); return this.inSP(L, p[0] + 6, p[1] + 6); }
  cellPos(L, k) { const p = this.cellXY(k); return this.inRP(L, p[0] + 10, p[1] + 10); }
  piecePos(L, j) { const p = this.pieceXY(j); return [L.mon.x + (8 + 114 + p[0] + 24) * L.mon.s, L.mon.y + (8 + 36 + p[1] + 24) * L.mon.s]; }
  ease(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  along(pts, u) {
    const seg = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
    let d = Math.max(0, Math.min(1, u)) * tot;
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i] || i === seg.length - 1) { const f = seg[i] ? Math.min(1, d / seg[i]) : 1; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; }
      d -= seg[i];
    }
    return pts[pts.length - 1];
  }
  segs(a, c, op) {
    const out = [];
    for (let i = 1; i < a.length; i++) {
      const dx = a[i][0] - a[i - 1][0], dy = a[i][1] - a[i - 1][1];
      out.push({ x: a[i - 1][0], y: a[i - 1][1], w: (Math.hypot(dx, dy) + 0.01).toFixed(1), a: (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(2), c: c || '', op: op === undefined ? 1 : op });
    }
    return out;
  }
  bgOf(c) { return c.pic === 'sys' ? this.SYS : this.PICS[c.pic].pieces[c.i].code; }

  // Everything that moves, derived from the operation and the clock.
  motion(st, L) {
    const T = this.T, t = st.now, op = st.op, out = { code: [], piece: [], glow: {}, route: {} };
    if (!op) return out;
    const rel = t - op.start, k = L.tk;
    const win = (a, b) => rel >= a && rel < b;
    const copyPath = (from, to) => [from, L.sEnt].concat(L.copy, [L.rEnt, to]);
    if (op.type === 'boot') {
      for (let i = 0; i < 8; i++) {
        const t0 = T.b0 + i * T.bdt;
        if (win(t0, t0 + T.bdur)) {
          const p = this.along(copyPath(this.blockPos(L, 'sys', i), this.cellPos(L, i)), this.ease((rel - t0) / T.bdur));
          out.code.push({ x: p[0] - 7 * k, y: p[1] - 7 * k, s: 14 * k, bg: this.SYS });
        }
      }
      const end = T.b0 + 7 * T.bdt + T.bdur;
      out.glow = { ssd: win(T.b0, end - 400), ram: win(T.b0 + 500, end) };
      out.route = { copy: win(T.b0, end) };
      return out;
    }
    const P = this.PICS[op.pic];
    for (let i = 0; i < 16; i++) {
      const t0 = T.c0 + i * T.cdt;
      if (win(t0, t0 + T.cdur)) {
        const p = this.along(copyPath(this.blockPos(L, op.pic, i), this.cellPos(L, op.cells[i])), this.ease((rel - t0) / T.cdur));
        out.code.push({ x: p[0] - 7 * k, y: p[1] - 7 * k, s: 14 * k, bg: P.pieces[i].code });
      }
      const s0 = T.p0 + i * T.pdt, s1 = s0 + T.p1, s2 = s1 + T.ph, s3 = s2 + T.p2;
      if (win(s0, s1)) {
        const p = this.along([this.cellPos(L, op.cells[i]), L.rEnt].concat(L.proc), this.ease((rel - s0) / T.p1));
        out.code.push({ x: p[0] - 7 * k, y: p[1] - 7 * k, s: 14 * k, bg: P.pieces[i].code });
      } else if (win(s1, s3)) {
        const p = rel < s2 ? L.proc[L.proc.length - 1] : this.along(L.disp.concat([this.piecePos(L, i)]), this.ease((rel - s2) / T.p2));
        const kk = rel < s2 ? 0.6 + 0.4 * this.ease((rel - s1) / T.ph) : 1;
        out.piece.push({ x: p[0] - 9 * k, y: p[1] - 9 * k, s: 18 * k, k: kk.toFixed(3), px: P.pieces[i].px });
      }
    }
    const procEnd = T.p0 + 15 * T.pdt + T.p1 + T.ph;
    out.glow = { ssd: win(T.c0, T.copyEnd - 500), ram: win(T.c0 + 500, T.copyEnd) || win(T.p0, T.p0 + 15 * T.pdt + 300), cpu: win(T.p0 + 450, procEnd), gpu: win(T.p0 + T.p1 + T.ph + 150, T.openEnd - 250) };
    out.route = { copy: win(T.c0, T.copyEnd), proc: win(T.p0, procEnd), disp: win(T.p0 + T.p1 + T.ph, T.openEnd) };
    return out;
  }

  renderVals() {
    const st = this.state, L = this.LAY[st.layout], s = st.scale, t = st.now, B = L.B;
    const chrome = !this.props.recording;
    const mo = this.motion(st, L), on = st.power === 'on';
    const booting = st.op && st.op.type === 'boot';
    const busy = !!st.op;
    const acc = { ssd: '#5AA8FF', ram: '#A88BFF', cpu: '#E8B500', gpu: '#4CC273' };
    const R = (id, pad) => { const r = this.rects[id]; return { x: B[0] + r[0] - pad, y: B[1] + r[1] - pad, w: r[2] + 2 * pad, h: r[3] + 2 * pad }; };

    const glows = ['ssd', 'ram', 'cpu', 'gpu'].map((id) => Object.assign(R(id, 3), { c: acc[id], op: mo.glow[id] ? 1 : 0 }));
    const parts = ['gpu', 'ssd', 'cpu', 'ram'].map((id) => Object.assign(R(id, 4), {
      label: this.info[id].title, pressed: st.sel === id ? 'true' : 'false', pick: () => this.pick(id)
    }));
    let selR = { x: 0, y: 0, w: 0, h: 0 };
    if (st.sel && this.rects[st.sel]) selR = R(st.sel, 6);
    if (st.sel === 'mon') selR = { x: L.mon.x - 6, y: L.mon.y - 6, w: 436 * L.mon.s + 12, h: 278 * L.mon.s + 12 };

    // Storage panel: never changes when a picture is opened, closed or the power is cut.
    const store = [{ label: 'Apps', ly: 32, blocks: [] }];
    for (let i = 0; i < 8; i++) { const p = this.blockXY(-1, i); store[0].blocks.push({ x: p[0], y: p[1], bg: this.SYS }); }
    this.order.forEach((id, r) => {
      const row = { label: this.PICS[id].name, ly: 64 + r * 36, blocks: [] };
      for (let i = 0; i < 16; i++) { const p = this.blockXY(r, i); row.blocks.push({ x: p[0], y: p[1], bg: this.PICS[id].pieces[i].code }); }
      store.push(row);
    });

    // Memory panel.
    let anyFree = false, anySys = false;
    const cells = [];
    for (let k = 0; k < 48; k++) {
      const p = this.cellXY(k), c = this.shownCell(st, k, t);
      let bd = '1px solid rgba(255,255,255,.14)', bg = 'transparent', op = 0, sh = 'none';
      if (c) {
        bg = this.bgOf(c); op = 1;
        if (c.pic === 'sys') anySys = true;
        if (c.free) { anyFree = true; op = 0.4; bd = '1.5px dashed #A88BFF'; }
        let at = null;
        if (st.op && st.op.type === 'open' && st.op.idx[k] !== undefined) at = this.arrive(st.op, st.op.idx[k]);
        if (st.op && st.op.type === 'boot' && k < 8) at = this.bootArrive(st.op, k);
        if (at !== null && t >= at && t - at < 380) sh = '0 0 0 3px rgba(255,255,255,' + (0.9 * (1 - (t - at) / 380)).toFixed(2) + ')';
      }
      cells.push({ x: p[0], y: p[1], fx: p[0] + 2, fy: p[1] + 2, fs: 16, bd: bd, bg: bg, op: op, sh: sh });
    }
    const ghost = st.ghost ? st.ghost.cells.map((g) => {
      const p = this.cellXY(g.k), f = Math.max(0, 1 - (t - st.ghost.at) / 700);
      return { fx: p[0] + 2, fy: p[1] + 2, fs: 16, bg: this.bgOf(g.c), op: ((g.c.free ? 0.4 : 1) * f).toFixed(3) };
    }) : [];

    // Screen.
    const winOpen = on && !booting && !!st.win;
    let shown = [];
    if (winOpen) {
      const P = this.PICS[st.win.pic], openOp = st.op && st.op.type === 'open' ? st.op : null;
      for (let j = 0; j < 16; j++) {
        if (openOp && t < this.land(openOp, j)) continue;
        const p = this.pieceXY(j);
        shown.push({ x: p[0], y: p[1], px: P.pieces[j].px });
      }
    }
    const icons = this.order.map((id, n) => ({
      label: this.PICS[id].name, aria: 'Open the picture ' + this.PICS[id].name, y: 12 + n * 82,
      op: busy ? 0.55 : 1, cur: busy ? 'progress' : 'pointer', bg: st.win && st.win.pic === id ? 'rgba(29,111,216,.14)' : 'transparent',
      open: () => this.openPic(id)
    }));
    const scr = { boot: on && booting, desk: on && !booting, pressed: st.sel === 'mon' ? 'true' : 'false',
      bg: !on ? '#0B0E11' : booting ? '#12171C' : '#E8F1F8' };

    const pw = { x: L.pwr[0], y: L.pwr[1], s: L.pwr[2], ly: L.pwr[1] + L.pwr[2] + 6,
      ring: on ? '#3FA35B' : '#9FB0BA', icon: on ? '#2E8A4D' : '#1B1D21', label: on ? 'Turn the computer off' : 'Turn the computer on' };

    const sel = st.sel && this.info[st.sel];
    const insp = sel ? { color: sel.color, hasTitle: true, title: sel.title, line: sel.line }
      : { color: '#C5D0D8', hasTitle: false, title: '', line: on ? 'Open a picture on the screen, or tap a part to look closer.' : 'Tap a part to look closer.' };

    return {
      hostMax: chrome ? '1440px' : 'none',
      chrome: chrome, showQ: st.showQ && chrome, qExp: st.showQ ? 'true' : 'false', questions: this.questions,
      toggleQ: () => this.setState({ showQ: !this.state.showQ }), reset: () => this.reset(),
      wrapW: Math.round(L.sw * s), wrapH: Math.round(L.sh * s), sw: L.sw, sh: L.sh, scale: s,
      bx: B[0], by: B[1], bh: L.bh, bmask: L.mask,
      cable: this.segs(L.cable), leads: this.segs(L.leadS).concat(this.segs(L.leadR)),
      dots: [{ x: L.leadS[0][0], y: L.leadS[0][1] }, { x: L.leadR[0][0], y: L.leadR[0][1] }],
      routes: [].concat(
        this.segs([L.sEnt].concat(L.copy, [L.rEnt]), '#5AA8FF', mo.route.copy ? 0.9 : 0),
        this.segs([L.rEnt].concat(L.proc), '#E8B500', mo.route.proc ? 0.9 : 0),
        this.segs(L.disp, '#4CC273', mo.route.disp ? 0.9 : 0)),
      glows: glows, parts: parts, hasSel: !!st.sel, selR: selR,
      mon: L.mon, scr: scr, icons: icons, hasWin: winOpen, win: { title: winOpen ? this.PICS[st.win.pic].name : '' }, shown: shown,
      pickMon: () => this.pick('mon'), pickSsd: () => this.pick('ssd'), pickRam: () => this.pick('ram'),
      closePic: () => this.closePic(), canClose: winOpen, deselect: () => this.setState({ sel: null }),
      pw: pw, togglePower: () => this.togglePower(),
      SP: { x: L.SP.x, y: L.SP.y, s: L.SP.s, ring: st.sel === 'ssd' ? '#FFFFFF' : 'rgba(255,255,255,.08)' },
      RP: { x: L.RP.x, y: L.RP.y, s: L.RP.s, ring: st.sel === 'ram' ? '#FFFFFF' : 'rgba(255,255,255,.08)' },
      store: store, cells: cells, ghost: ghost, legend: { sys: anySys, free: anyFree, sysBg: this.SYS },
      codeTok: mo.code, pieceTok: mo.piece,
      insp: insp, say: st.say, img: this.images, inst: this.inst
    };
  }
}

PrismRuntime.mount(document.getElementById('app'), document.getElementById('lab-view'), LabComponent, {
  recording: new URLSearchParams(location.search).has('record')
});
