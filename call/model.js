// Save the Call: a small packet network. Pure logic, no DOM, so Node can test it.
// Clock: seconds on screen. The network is slowed 10 times so dots can be followed,
// so one second here counts as 100 ms of network time (MS below).
const CallModel = (() => {
  const MS = 100;                    // network milliseconds per screen second
  const COLS = 12, ROWS = 7, TILES = COLS * ROWS;
  const WIN = 0.75, PARTS = 3;       // each call packet: a third of the tiles, for 0.75 s of video
  const ALLOW = 2.0;                 // the laptop shows the picture this long after a prompt packet was sent
  const LAG = WIN + WIN * (PARTS - 1) / PARTS + ALLOW; // camera to screen
  const FPS = 24, SPACES = 28, RATE = 14, BIG = 28, REROUTE = 1.5, FLOWS = 6, BACK = 0.45;
  // id, from, to, seconds of travel, packets per second
  const LINKS = [
    ['friend', 'fl', 'fr', .08, 60], ['a1', 'fr', 'a', .13, 60], ['a2', 'a', 'p', .13, 60],
    ['b1', 'fr', 'b', .22, 60], ['b2', 'b', 'p', .22, 60], ['game', 'gs', 'p', .2, 45],
    ['home', 'p', 'hr', .22, RATE], ['laptop', 'hr', 'yl', .1, 60], ['console', 'hr', 'yc', .14, 60]];

  // Which third of the tiles each packet carries: runs of neighbouring tiles, a new pattern each time.
  const plans = new Map();
  function plan(win) {
    if (plans.has(win)) return plans.get(win);
    let s = (win * 2654435761 + 12345) >>> 0;
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    const p = new Uint8Array(TILES), left = Array(PARTS).fill(TILES / PARTS);
    for (let i = 0, last = -1; i < TILES;) {
      const open = left.map((n, k) => k).filter(k => left[k] > 0);
      const pick = open.filter(k => k !== last), from = pick.length ? pick : open;
      const k = from[Math.floor(rnd() * from.length)];
      for (let n = 2 + Math.floor(rnd() * 5); n > 0 && left[k] > 0 && i < TILES; n--) { p[i++] = k; left[k]--; }
      last = k;
    }
    plans.set(win, p); if (plans.size > 80) plans.delete(plans.keys().next().value);
    return p;
  }

  function create(seed = 7) {
    // Packet sizes differ a little, so each takes a slightly different time to send.
    const size = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * .8 + .6;
    const m = {
      t: 0, download: false, big: false, priority: false, links: {}, wires: new Set(),
      arrivals: [], drops: [], gotGame: [], shown: new Float64Array(TILES).fill(0), stale: 0, frame: 0
    };
    const ev = []; let id = 0, routes = {}, got = new Map(), win = 0;
    const at = (t, f) => { let i = ev.length; while (i && ev[i - 1].t <= t) i--; ev.splice(i, 0, { t, f }); };
    for (const [n, from, to, delay, rate] of LINKS) m.links[n] = { id: n, from, to, delay, rate, up: true, q: [], busy: false };
    m.line = m.links.home.q;

    // Shortest path from every box to a destination, over the cables that work.
    function learnRoutes() {
      const next = {};
      for (const dst of ['yl', 'yc']) {
        const d = { [dst]: 0 }; next[dst] = {};
        for (let k = 0; k < LINKS.length; k++) for (const l of Object.values(m.links))
          if (l.up && d[l.to] !== undefined && d[l.to] + l.delay < (d[l.from] ?? Infinity) - 1e-9) { d[l.from] = d[l.to] + l.delay; next[dst][l.from] = l.id; }
      }
      // A laptop or server always hands its packets to the first cable, even with no way through.
      m.path = !!next.yl.fl;
      for (const [n, dst] of [['friend', 'yl'], ['game', 'yc']]) if (m.links[n].up) next[dst][m.links[n].from] = n;
      routes = next;
    }
    function lose(p, why, link, f = 0) {
      m.drops.push({ t: m.t, p, why, link, f }); p.gone = why;
      if (p.flow) at(m.t + BACK + .6, () => onLoss(p.flow, why));
    }
    function arrive(p, node) {
      p.node = node;
      if (node === p.dst) return deliver(p);
      const l = m.links[routes[p.dst][node]];
      if (!l) return lose(p, 'no way through', null);
      const room = l.id === 'home' ? SPACES : 60;
      if (l.id === 'home' && m.priority && p.call) {
        // Call first: wait only behind other call packets and the one already leaving.
        if (l.q.length >= room) {
          let i = l.q.length - 1; while (i > 0 && l.q[i].call) i--;
          if (i > 0) lose(l.q.splice(i, 1)[0], 'no space', l.id); else return lose(p, 'no space', l.id);
        }
        let i = l.busy ? 1 : 0; while (i < l.q.length && l.q[i].call) i++;
        l.q.splice(i, 0, p);
      } else { if (l.q.length >= room) return lose(p, 'no space', l.id); l.q.push(p); }
      if (!l.busy) serve(l);
    }
    function serve(l) {
      if (!l.q.length) { l.busy = false; return; }
      l.busy = true;
      at(m.t + size() / l.rate, () => {
        const p = l.q.shift(); if (!p) { l.busy = false; return; }
        if (!l.up) lose(p, 'cut cable', l.id);
        else {
          const w = { p, l, t0: m.t, t1: m.t + l.delay }; m.wires.add(w);
          at(w.t1, () => { if (m.wires.delete(w)) arrive(p, l.to); });
        }
        serve(l);
      });
    }
    function deliver(p) {
      if (p.call) {
        const trip = m.t - p.sent, need = p.win * WIN + LAG;
        m.arrivals.push({ t: m.t, trip, late: m.t > need });
        const g = got.get(p.win) || got.set(p.win, new Uint8Array(PARTS)).get(p.win); g[p.part] = 1;
      } else { m.gotGame.push(m.t); at(m.t + BACK, () => onAck(p)); }
    }
    // The friend's camera: every 0.75 s of video becomes three packets, sent evenly.
    function camera() {
      const w = win++;
      for (let k = 0; k < PARTS; k++) at((w + 1) * WIN + (k + size() * .2) * WIN / PARTS, () => arrive({ id: id++, call: true, win: w, part: k, dst: 'yl', sent: m.t }, 'fl'));
      at((w + 1) * WIN, camera);
    }
    // The download: several connections, each speeding up until packets go missing, then halving.
    let flows = [];
    function pump(f) {
      while (m.download && f.on && f.out < Math.floor(f.wnd) && m.t >= f.wait) { f.out++; arrive({ id: id++, flow: f, dst: 'yc', sent: m.t }, 'gs'); }
    }
    function onAck(p) {
      const f = p.flow; f.out--; f.rtt = m.t - p.sent; f.rto = 1;
      f.wnd += f.wnd < f.slow ? 1 : 1 / f.wnd; pump(f);
    }
    function onLoss(f, why) {
      f.out--;
      if (m.t > f.hold) { f.wnd = f.slow = Math.max(1, f.wnd / 2); f.hold = m.t + f.rtt; }
      if (why !== 'no space') { f.wnd = 1; f.wait = m.t + f.rto; f.rto = Math.min(3, f.rto * 2); at(f.wait, () => pump(f)); }
      else pump(f);
    }
    m.setDownload = on => {
      m.download = on; for (const f of flows) f.on = false; flows = [];
      if (on) for (let i = 0; i < FLOWS; i++) {
        const f = { on: true, wnd: 1, slow: 99, out: 0, rtt: 1, hold: 0, wait: 0, rto: 1 }; flows.push(f);
        at(m.t + i * .13, () => pump(f));
      }
    };
    m.routeUp = () => m.path;
    m.setBig = on => { m.big = on; m.links.home.rate = on ? BIG : RATE; };
    m.setPriority = on => { m.priority = on; if (on && m.line.length > 1) { const h = m.line.shift(); m.line.sort((a, b) => (b.call ? 1 : 0) - (a.call ? 1 : 0)); m.line.unshift(h); } };
    m.toggle = n => {
      const l = m.links[n]; l.up = !l.up;
      if (!l.up) for (const w of [...m.wires]) if (w.l === l) { m.wires.delete(w); lose(w.p, 'cut cable', n, (m.t - w.t0) / l.delay); }
      at(m.t + REROUTE, learnRoutes);
    };
    // The laptop: a tile moves on only if the packet holding it for this moment is here.
    function show() {
      const f = Math.floor((m.t - LAG) * FPS); if (f <= m.frame) return; m.frame = f;
      const c = f / FPS, w = Math.floor(c / WIN), g = got.get(w), pl = plan(w); let old = 0;
      for (let i = 0; i < TILES; i++) if (g && g[pl[i]]) m.shown[i] = c; else old++;
      m.stale = old / TILES;
      for (const k of got.keys()) if (k < w) got.delete(k);
    }
    m.advance = dt => {
      const end = m.t + dt;
      while (ev.length && ev[ev.length - 1].t <= end) { const e = ev.pop(); m.t = Math.max(m.t, e.t); e.f(); }
      m.t = end; show();
      for (const a of [m.arrivals, m.drops]) while (a.length && a[0].t < m.t - 24) a.shift();
      while (m.gotGame.length && m.gotGame[0] < m.t - 24) m.gotGame.shift();
    };
    // What really happened to the call since a moment.
    m.since = t0 => {
      const a = m.arrivals.filter(x => x.t >= t0), d = m.drops.filter(x => x.t >= t0 && x.p.call);
      return {
        arrived: a.length, late: a.filter(x => x.late).length, full: d.filter(x => x.why === 'no space').length,
        cut: d.filter(x => x.why !== 'no space').length, delay: a.length ? a.reduce((s, x) => s + x.trip, 0) / a.length * MS : null,
        game: m.gotGame.filter(x => x >= t0).length
      };
    };
    learnRoutes(); camera();
    for (let i = 0; i < 360; i++) m.advance(1 / 60);
    return m;
  }
  return { create, plan, MS, COLS, ROWS, TILES, SPACES, RATE, BIG, ALLOW, LAG, WIN, FPS };
})();
if (typeof module !== 'undefined') module.exports = CallModel;
