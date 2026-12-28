// Which Slots? The model. Pure functions, no DOM, so Node can test it.
// Time runs in ticks. A memory channel hands over one block per tick. The SSD needs SSD_TICKS ticks per block.
const Model = (() => {
  const TICKS = 3240;      // ticks in one second. One channel gives 18 pictures a second here
  const SSD_TICKS = 20;    // one memory channel is about 20 times faster than small reads from an SSD
  const SLOTS = ['A1', 'A2', 'B1', 'B2'];
  const JOBS = {
    game:  { need: 6,  blocks: 120, work: 60, live: true },   // blocks: per picture. work: ticks to draw it once they're all here
    essay: { need: 2,  blocks: 24,  work: 4,  live: false },  // only redraws when a key is pressed
    giant: { need: 14, blocks: 120, work: 60, live: true },
    // The same two with a separate graphics card. Pictures live in the card's own memory, so far fewer blocks come from the sticks.
    // 120/60 gives a gain of one half for two channels, in line with published built-in graphics tests. 20/88 gives about a tenth.
    gameCard:  { need: 6,  blocks: 20, work: 88, live: true, card: true },
    giantCard: { need: 14, blocks: 20, work: 88, live: true, card: true }
  };

  // slots: { A1:16, B2:8, ... } in GB. What each channel holds, and how much of it can be shared evenly.
  function wiring(slots) {
    const g = s => slots[s] || 0, A = g('A1') + g('A2'), B = g('B1') + g('B2');
    return { A, B, total: A + B, matched: 2 * Math.min(A, B) };
  }

  // Where does block number n live? p (0 to 1) is how far through the job's data it sits.
  // Returns a slot name, or 'SSD' when that part of the job didn't fit in memory.
  function locate(slots, job, p, n) {
    const w = wiring(slots);
    let gb = p * job.need;
    if (job.need > w.total) { if (gb >= w.total) return 'SSD'; }
    else gb = p * w.total;                       // it fits: the job's data is spread over all the memory
    let ch, at;
    if (gb < w.matched) { ch = n % 2 ? 'B' : 'A'; at = gb / 2; }             // evenly shared part: take turns
    else { ch = w.A > w.B ? 'A' : 'B'; at = gb - w.matched / 2; }            // leftover part: one channel only
    const first = slots[ch + '1'] || 0;
    return at < first ? ch + '1' : ch + '2';
  }

  function machine(slots, jobName) {
    const job = JOBS[jobName];
    const m = { slots, jobName, t: 0, phase: 'wait', q: { A: [], B: [], S: 0 }, ssdLeft: SSD_TICKS, workLeft: 0,
      from: { A1: 0, A2: 0, B1: 0, B2: 0, SSD: 0 }, pictures: [], count: 0, blockNo: 0, keys: 0, taking: 0, letters: 0, idle: 0 };
    function ask() {                             // ask for every block this picture needs
      m.taking = m.keys; m.keys = 0; m.phase = 'fetch'; m.asked = true;
      for (let i = 0; i < job.blocks; i++) {
        const n = m.blockNo++, p = (n * 0.6180339887) % 1, s = locate(slots, job, p, i);
        if (s === 'SSD') m.q.S++; else m.q[s[0]].push(s);
      }
    }
    m.press = (n = 1) => { m.keys += n; };
    // One tick. Calls got(slot) for each block that lands, started() when a new picture is begun, done() when it's shown.
    m.tick = (got, started, done) => {
      m.t++;
      if (m.phase === 'wait') {
        if (job.live || m.keys) { ask(); started && started(m); } else { m.idle++; return; }
      }
      if (m.phase === 'fetch') {
        for (const c of ['A', 'B']) if (m.q[c].length) { const s = m.q[c].pop(); m.from[s]++; got && got(s); }
        if (m.q.S && --m.ssdLeft <= 0) { m.q.S--; m.ssdLeft = SSD_TICKS; m.from.SSD++; got && got('SSD'); }
        if (!m.q.A.length && !m.q.B.length && !m.q.S) { m.phase = 'work'; m.workLeft = job.work; }
      } else if (--m.workLeft <= 0) {
        m.count++; m.letters += m.taking; m.taking = 0; m.pictures.push(m.t); if (m.pictures.length > 200) m.pictures.shift();
        m.phase = 'wait'; done && done(m);
      }
    };
    return m;
  }

  // Pictures per second, from the gaps between the pictures that were really shown lately.
  function rate(m, secs = 2) {
    const a = m.pictures, last = a[a.length - 1];
    let i = a.length - 1;
    while (i > 0 && (last - a[i - 1] <= secs * TICKS || a.length - i < 2)) i--;
    return a.length < 2 || i === a.length - 1 ? 0 : (a.length - 1 - i) * TICKS / (last - a[i]);
  }

  // What the channels did, counted from the blocks that arrived.
  function shares(m) {
    const f = m.from, A = f.A1 + f.A2, B = f.B1 + f.B2, all = A + B + f.SSD || 1;
    return { A: A / all, B: B / all, SSD: f.SSD / all, used: SLOTS.filter(s => f[s] > 0), idle: m.t ? m.idle / m.t : 0 };
  }

  // Someone typing at a human pace, a little unevenly. advance(ticks) returns how many keys were pressed.
  function typist(seed = 7) {
    let r = seed, wait = 400;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    return { advance(n) { let k = 0; wait -= n; while (wait <= 0) { k++; wait += TICKS * (0.1 + rnd() * 0.18); } return k; } };
  }
  return { TICKS, SSD_TICKS, SLOTS, JOBS, wiring, locate, machine, rate, shares, typist };
})();
if (typeof module !== 'undefined') module.exports = Model;
