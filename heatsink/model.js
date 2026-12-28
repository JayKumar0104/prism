// Heatsink model. Pure functions and typed arrays, no DOM, so Node can test it.
// One slice through a chip, its base plate and whatever metal has been painted on top.
//  - Heat: the 2D heat equation on every cell, solved with an implicit alternating-direction step.
//  - Air:  flow driven by fan suction and by warm air rising, resisted by how narrow each gap is
//          (permeability grows with gap width squared, then levels off in open air).
//  - Chip: makes heat in proportion to its speed, and lowers its speed while it is over its limit.
// Temperatures are 0 = room, 1 = the chip's limit.
const HS = (() => {
  const W = 96, H = 64, N = W * H;
  const R = 58; // rows that hold heat; the board below is an insulator
  const AIR = 0, METAL = 1, BASE = 2, PASTE = 3, LID = 4, CHIP = 5, BOARD = 6;
  const L = { top: 7, base: 49, paste: 52, lid: 53, chip: 55, board: 58, x0: 6, x1: 90, bx0: 20, bx1: 76, lx0: 33, lx1: 63, cx0: 39, cx1: 57 };
  const BUDGET = 672;
  const K = {
    metal: 420, chip: 300, paste: 45, touch: 55, gapAir: 1.5, // heat carried per cell face
    capMetal: 0.36, capAir: 0.1,                               // heat stored per cell
    air: 0.35, stir: 0.012,                                    // still air, extra mixing from flow
    face: 0.08, faceV: 0.065,                                  // metal surface to air: still, plus moving
    fan: 200, rise: 1.2, leak: 1 / 250, wide: 5, perm: 62,     // air flow
    power: 127, idle: 6, gain: 1.6, minSpeed: 0.05
  };
  const at = (x, y) => y * W + x;

  function make() {
    const m = { kind: new Uint8Array(N), T: new Float32Array(N), p: new Float32Array(N), perm: new Float32Array(N), gap: new Float32Array(N),
      linked: new Uint8Array(N), u: new Float32Array(N), v: new Float32Array(N), q: new Float32Array(N), sp: new Float32Array(N),
      gE: new Float32Array(N), gS: new Float32Array(N), pE: new Float32Array(N), pS: new Float32Array(N), pd: new Float32Array(N),
      aW: new Float32Array(N), aE: new Float32Array(N), aN: new Float32Array(N), aS: new Float32Array(N), sink: new Float32Array(N), cap: new Float32Array(N),
      r: new Float32Array(N), c1: new Float32Array(96), paste: true, fan: true, fanP: 1, on: false, speed: 1, t: 0, used: 0, dirty: true };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let k = AIR;
      if (y >= L.board) k = BOARD;
      else if (y >= L.chip) k = x >= L.cx0 && x < L.cx1 ? CHIP : AIR;
      else if (y >= L.lid) k = x >= L.lx0 && x < L.lx1 ? LID : AIR;
      else if (y >= L.paste) k = x >= L.lx0 && x < L.lx1 ? PASTE : AIR;
      else if (y >= L.base) k = x >= L.bx0 && x < L.bx1 ? BASE : AIR;
      m.kind[at(x, y)] = k;
    }
    return m;
  }
  const canPaint = (x, y) => x >= L.x0 && x < L.x1 && y >= L.top && y < L.base;
  // Put one cell of metal in, or take it out. New metal arrives at room temperature.
  function put(m, x, y, on) {
    if (!canPaint(x, y)) return false;
    const i = at(x, y);
    if ((m.kind[i] === METAL) === !!on) return false;
    if (on && m.used >= BUDGET) return false;
    m.kind[i] = on ? METAL : AIR; m.T[i] = 0; m.p[i] = 0; m.used += on ? 1 : -1; m.dirty = true;
    return true;
  }
  function clear(m) { for (let i = 0; i < N; i++) if (m.kind[i] === METAL) { m.kind[i] = AIR; m.T[i] = 0; } m.used = 0; m.dirty = true; }
  function shape(m) { const s = new Uint8Array(N); for (let i = 0; i < N; i++) s[i] = m.kind[i] === METAL ? 1 : 0; return s; }
  function load(m, s) {
    m.used = 0; m.dirty = true;
    for (let i = 0; i < N; i++) { const k = m.kind[i]; if (k > METAL) continue; const n = s[i] ? METAL : AIR; if (n !== k) { m.kind[i] = n; m.T[i] = 0; } if (n) m.used++; }
  }
  // Starting shapes. All spend the same metal.
  function fins(n, w) {
    const s = new Uint8Array(N), h = Math.floor(BUDGET / (n * w)); let left = BUDGET;
    const span = L.bx1 - L.bx0 - w;
    for (let y = 0; y <= h; y++) for (let f = 0; f < n; f++) { const x = L.bx0 + Math.round(f * span / (n - 1)); for (let i = 0; i < w && left > 0; i++) if (L.base - 1 - y >= L.top) { s[at(x + i, L.base - 1 - y)] = 1; left--; } }
    return s;
  }
  function block() { const s = new Uint8Array(N); let left = BUDGET; for (let y = L.base - 1; left > 0; y--) for (let x = L.bx0; x < L.bx1 && left > 0; x++, left--) s[at(x, y)] = 1; return s; }
  const presets = { block, few: () => fins(4, 6), many: () => fins(28, 1) };

  const solid = k => k !== AIR;
  // Conductance of the material itself, per cell.
  function kOf(m, i) {
    const k = m.kind[i];
    if (k === METAL || k === BASE || k === LID) return K.metal;
    if (k === CHIP) return K.chip;
    if (k === PASTE) return m.paste ? K.paste : touches(i % W) ? K.touch : K.gapAir;
    return 0; // the board is treated as a perfect insulator
  }
  // Without paste, two flat plates really only meet at scattered high spots.
  const touches = x => x % 9 === 4;

  function prepare(m) {
    const { kind, gap, perm, gE, gS, pE, pS, pd, linked, cap } = m;
    // Gap width: the shorter of the open run across and the open run up and down.
    for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
      if (solid(kind[at(x, y)])) { gap[at(x, y)] = 0; x++; continue; }
      let e = x; while (e < W && !solid(kind[at(e, y)])) e++;
      const w = x === 0 || e === W ? 40 : e - x;
      for (; x < e; x++) gap[at(x, y)] = w;
    }
    for (let x = 0; x < W; x++) for (let y = 0; y < H;) {
      if (solid(kind[at(x, y)])) { y++; continue; }
      let e = y; while (e < H && !solid(kind[at(x, e)])) e++;
      const w = y === 0 ? 40 : e - y;
      for (; y < e; y++) gap[at(x, y)] = Math.min(gap[at(x, y)], w);
    }
    for (let i = 0; i < N; i++) { const w = gap[i]; perm[i] = w ? K.perm * w * w / (K.wide * K.wide + w * w) : 0; cap[i] = solid(kind[i]) ? K.capMetal : K.capAir; }
    const har = (a, b) => a && b ? 2 * a * b / (a + b) : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y);
      pE[i] = x < W - 1 ? har(perm[i], perm[i + 1]) : 0;
      pS[i] = y < H - 1 ? har(perm[i], perm[i + W]) : 0;
      gE[i] = gS[i] = 0;
      if (x < W - 1 && solid(kind[i]) && solid(kind[i + 1])) gE[i] = har(kOf(m, i), kOf(m, i + 1));
      if (y < H - 1 && solid(kind[i]) && solid(kind[i + W])) gS[i] = har(kOf(m, i), kOf(m, i + W));
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y); if (!perm[i]) { pd[i] = 0; continue; }
      pd[i] = pE[i] + pS[i] + (x ? pE[i - 1] : 2 * perm[i]) + (x === W - 1 ? 2 * perm[i] : 0) + (y ? pS[i - W] : 2 * perm[i]) + K.leak * perm[i];
    }
    // Which painted metal is joined to the base?
    linked.fill(0); const st = [];
    for (let i = 0; i < N; i++) if (kind[i] === BASE) { linked[i] = 1; st.push(i); }
    while (st.length) { const i = st.pop(), x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !linked[j] && kind[j] === METAL) { linked[j] = 1; st.push(j); } }
    m.dirty = false;
  }

  // Air pressure, then speed. Red-black over-relaxation, warm started from the last frame.
  function flow(m, sweeps) {
    const { p, pE, pS, pd, perm, T, u, v, q, sp, kind } = m, om = 1.85, pt = -K.fan * m.fanP;
    for (let s = 0; s < sweeps; s++) for (let col = 0; col < 2; col++) for (let y = 0; y < L.board; y++) for (let x = (y + col) & 1; x < W; x += 2) {
      const i = y * W + x; if (!pd[i]) continue;
      let r = pE[i] * (x < W - 1 ? p[i + 1] : 0) + pS[i] * p[i + W] + (x ? pE[i - 1] * p[i - 1] : 0);
      const up = y ? pS[i - W] : 2 * perm[i];
      r += up * (y ? p[i - W] : pt);
      // buoyancy: warm air pushes up through the face above and in through the face below
      r += K.rise * (pS[i] * (T[i] + T[i + W]) * .5 - up * (y ? (T[i] + T[i - W]) * .5 : T[i]));
      p[i] += om * (r / pd[i] - p[i]);
    }
    for (let y = 0; y < R; y++) for (let x = 0; x < W; x++) { const i = y * W + x;
      u[i] = x < W - 1 ? -pE[i] * (p[i + 1] - p[i]) : 0;                                                   // rightward through east face
      v[i] = y < R - 1 ? -pS[i] * (p[i + W] - p[i]) - K.rise * pS[i] * (T[i] + T[i + W]) * .5 : 0;           // downward through south face
      q[i] = -K.leak * perm[i] * p[i];                                                                      // room air drawn in from front and back
    }
    for (let y = 0; y < R; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (solid(kind[i])) { sp[i] = 0; continue; }
      const a = (u[i] + (x ? u[i - 1] : u[i])) / 2, b = (v[i] + (y ? v[i - W] : v[i])) / 2; sp[i] = Math.sqrt(a * a + b * b) + Math.abs(q[i]) * 15; }
    // Heat links that depend on the air.
    const { gE, gS, aW, aE, aN, aS, sink } = m, ca = K.capAir;
    for (let y = 0; y < R; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, a = solid(kind[i]);
      if (x < W - 1) { const b = solid(kind[i + 1]); if (!(a && b)) { const board = kind[i] === BOARD || kind[i + 1] === BOARD;
        gE[i] = board ? 0 : a || b ? K.face + K.faceV * Math.sqrt(sp[a ? i + 1 : i]) : K.air + K.stir * (sp[i] + sp[i + 1]) * .5; } }
      if (y < R - 1) { const b = solid(kind[i + W]); if (!(a && b)) { const board = kind[i] === BOARD || kind[i + W] === BOARD;
        gS[i] = board ? 0 : a || b ? K.face + K.faceV * Math.sqrt(sp[a ? i + W : i]) : K.air + K.stir * (sp[i] + sp[i + W]) * .5; } }
    }
    for (let y = 0; y < R; y++) for (let x = 0; x < W; x++) { const i = y * W + x;
      aW[i] = x ? gE[i - 1] + ca * Math.max(0, u[i - 1]) : 0;
      aE[i] = x < W - 1 ? gE[i] + ca * Math.max(0, -u[i]) : 0;
      aN[i] = y ? gS[i - W] + ca * Math.max(0, v[i - W]) : 0;
      aS[i] = y < R - 1 ? gS[i] + ca * Math.max(0, -v[i]) : 0;
      sink[i] = solid(kind[i]) ? 0 : ca * Math.max(0, q[i]) + (x === 0 || x === W - 1 || y === 0 ? K.air : 0);
    }
  }
  const chipCells = (L.cx1 - L.cx0) * (L.board - L.chip);
  const heat = m => m.on ? K.idle + K.power * m.speed : 0;

  // One time step: (I + dt Ax)(I + dt Ay) change = dt * (sources - A T). Exact at steady state.
  function diffuse(m, dt) {
    const { T, aW, aE, aN, aS, sink, cap, kind, r, c1 } = m, src = heat(m) / chipCells;
    for (let y = 0; y < R; y++) for (let x = 0; x < W; x++) { const i = y * W + x, t = T[i];
      r[i] = dt / cap[i] * ((x ? aW[i] * (T[i - 1] - t) : 0) + (x < W - 1 ? aE[i] * (T[i + 1] - t) : 0) + (y ? aN[i] * (T[i - W] - t) : 0) + (y < R - 1 ? aS[i] * (T[i + W] - t) : 0) - sink[i] * t + (kind[i] === CHIP ? src : 0)); }
    for (let y = 0; y < R; y++) { let i = y * W;
      for (let x = 0; x < W; x++, i++) { const s = dt / cap[i], a = s * aW[i], c = s * aE[i], d = 1 + a + c + s * sink[i] - (x ? a * c1[x - 1] : 0); c1[x] = c / d; r[i] = (r[i] + (x ? a * r[i - 1] : 0)) / d; }
      for (let x = W - 2, j = y * W + x; x >= 0; x--, j--) r[j] += c1[x] * r[j + 1]; }
    for (let x = 0; x < W; x++) { let i = x;
      for (let y = 0; y < R; y++, i += W) { const s = dt / cap[i], a = s * aN[i], c = s * aS[i], d = 1 + a + c - (y ? a * c1[y - 1] : 0); c1[y] = c / d; r[i] = (r[i] + (y ? a * r[i - W] : 0)) / d; }
      for (let y = R - 2, j = y * W + x; y >= 0; y--, j -= W) r[j] += c1[y] * r[j + W]; }
    for (let i = 0; i < N; i++) { T[i] += r[i]; if (T[i] < 0) T[i] = 0; }
  }
  function mean(m, x0, x1, y0, y1) { let s = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += m.T[at(x, y)]; return s / ((x1 - x0) * (y1 - y0)); }
  const chipT = m => mean(m, L.cx0, L.cx1, L.chip, L.board);

  // Advance by dt seconds of model time.
  function step(m, dt, sub = 2) {
    if (m.dirty) prepare(m);
    m.fanP += ((m.fan ? 1 : 0) - m.fanP) * Math.min(1, dt * 5);
    flow(m, 5);
    const h = dt / sub;
    for (let s = 0; s < sub; s++) {
      if (m.on) { // the chip's own control loop: over the limit, slow down; under it, speed back up
        m.speed = Math.max(K.minSpeed, Math.min(1, m.speed + h * K.gain * Math.max(-.6, Math.min(.25, (1 - chipT(m)) * 5))));
      }
      diffuse(m, h);
    }
    m.t += dt;
  }
  // What the finished state looks like, read from the fields.
  function read(m) {
    const { kind, T, sp, linked, u, v } = m; let faces = 0, vs = 0, ta = 0, tm = 0, loose = 0, out = 0, mt = 0, mn = 0;
    for (let y = 1; y < L.board; y++) for (let x = 1; x < W - 1; x++) { const i = at(x, y);
      if (kind[i] === METAL && !linked[i]) loose++; else if (kind[i] === METAL) { mt += T[i]; mn++; }
      if ((kind[i] === METAL && linked[i]) || kind[i] === BASE) for (const j of [i - 1, i + 1, i - W, i + W]) if (kind[j] === AIR) { faces++; vs += sp[j]; ta += T[j]; tm += T[i]; out += (j === i + 1 ? m.gE[i] : j === i - 1 ? m.gE[j] : j > i ? m.gS[i] : m.gS[j]) * (T[i] - T[j]); } }
    const chip = chipT(m), lid = mean(m, L.lx0, L.lx1, L.lid, L.chip), base = mean(m, L.lx0, L.lx1, L.base, L.paste);
    return { speed: m.speed, metal: mn ? mt / mn : base, chip, lid, base, surface: tm / faces, air: ta / faces, wind: vs / faces, faces, loose, joint: (lid - base) / Math.max(.001, chip), out, made: heat(m) };
  }
  function cool(m) { m.T.fill(0); m.speed = 1; m.t = 0; }
  return { W, H, N, AIR, METAL, BASE, PASTE, LID, CHIP, BOARD, L, BUDGET, K, at, make, put, canPaint, clear, shape, load, fins, block, presets, prepare, step, flow, chipT, heat, read, cool, touches };
})();
if (typeof module !== 'undefined') module.exports = HS;
