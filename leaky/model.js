// Leaky Memory: every cell holds an electric charge that drains away. No drawing in here, so it can be tested on its own.
const Leaky = (() => {
  const COLS = 10, ROWS = 8, N = COLS * ROWS;
  const REFILL = .12;   // seconds the memory is busy while one row is refilled
  const JOB = .1;       // seconds for one piece of other work
  const WEAKEST = 6.5, STRONGEST = 20; // seconds until a full cell drops to half
  // Each cell leaks at its own speed, like on a real chip. Same chip every time.
  const half = (() => { let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; const a = Array.from({ length: N }, () => WEAKEST + (STRONGEST - WEAKEST) * rnd() ** 1.3); a[33] = a[36] = a[52] = WEAKEST; return a; })();
  const create = () => ({ t: 0, want: Array(N).fill(0), q: Array(N).fill(0), run: false, auto: false, gap: 12, hot: false, queue: [], nextRow: 0, due: 0, busy: null, log: [], jobs: 0, flash: Array(ROWS).fill(-9) });
  const read = m => m.q.map(v => v >= .5 ? 1 : 0);
  const lost = m => m.want.reduce((n, w, i) => n + (w && m.q[i] < .5 ? 1 : 0), 0);
  const size = m => m.want.reduce((a, b) => a + b, 0);
  function start(m) { m.q = m.want.slice(); m.run = true; m.queue = []; m.busy = null; m.log = []; m.due = m.t + m.gap / ROWS; }
  function put(m, i, v) { m.want[i] = v; m.q[i] = v; }
  // Refilling reads a row and writes back what it finds. A cell that already dropped below half comes back empty.
  function refill(m, r) { for (let c = 0; c < COLS; c++) { const i = r * COLS + c; m.q[i] = m.q[i] >= .5 ? 1 : 0; } m.flash[r] = m.t; }
  function ask(m, r) { if (!m.queue.includes(r)) m.queue.push(r); }
  function next(m, from) { m.busy = m.queue.length ? { row: m.queue.shift(), end: from + REFILL } : { end: from + JOB }; }
  function step(m, dt) {
    m.t += dt; if (!m.run) return;
    for (let i = 0; i < N; i++) if (m.q[i]) m.q[i] *= 2 ** (-dt * (m.hot ? 2 : 1) / half[i]);
    if (m.auto) while (m.t >= m.due) { if (m.queue.length < ROWS) ask(m, m.nextRow); m.nextRow = (m.nextRow + 1) % ROWS; m.due += m.gap / ROWS; }
    // The memory does one thing at a time. Refills go first.
    if (!m.busy) next(m, m.t - dt);
    while (m.busy.end <= m.t) { const b = m.busy; if (b.row !== undefined) refill(m, b.row); else m.jobs++; m.log.push([b.end, b.row === undefined ? JOB : 0]); next(m, b.end); }
    while (m.log.length && m.log[0][0] < m.t - 6) m.log.shift();
  }
  // Share of the last few seconds spent on other work
  const work = m => m.log.length < 5 ? 1 : Math.min(1, m.log.reduce((a, l) => a + l[1], 0) / Math.max(.5, m.log[m.log.length - 1][0] - m.log[0][0] + JOB));
  return { COLS, ROWS, N, half, create, read, lost, size, start, put, refill, ask, step, work };
})();
if (typeof module !== 'undefined') module.exports = Leaky;
