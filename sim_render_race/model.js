// Planning, bookkeeping and wording for the race. Pure functions, no page access, so Node can test them.
// Nothing here knows how a race turns out. Every sentence is built from what was timed.
const TARGET = 7.5;          // seconds one worker should need for each job
const COLS = 16, ROWS = 10;  // the picture is cut into 160 squares
const LEGS = 40, LEG_POINTS = 500, POINT_GAP = 0.02; // the chain: 40 turns, 500 trail points each
const BALL0 = [0.93, 0.21, 0, 0];

// From "microseconds per ray", choose a picture that keeps one worker busy for about TARGET seconds.
function planPicture(usPerRay, target = TARGET) {
  const rays = target * 1e6 / usPerRay;
  let n = 2;
  while (n < 32 && Math.sqrt(rays / (n + 1) * 1.6) >= 1100) n++;
  const k = Math.max(20, Math.min(110, Math.round(Math.sqrt(rays / n / (COLS * ROWS)))));
  return { W: COLS * k, H: ROWS * k, k, rays: n };
}
// From "nanoseconds per step", choose how many tiny steps sit between two trail points.
function planChain(nsPerStep, target = TARGET) {
  const K = Math.max(200, Math.min(65000, Math.round(target * 1e9 / nsPerStep / (LEGS * LEG_POINTS))));
  return { K, dt: POINT_GAP / K, points: LEGS * LEG_POINTS, steps: K * LEGS * LEG_POINTS };
}
// Squares from the middle outwards, in a spiral.
function tileOrder() {
  const out = []; let x = COLS / 2 - 1, y = ROWS / 2 - 1, dx = 1, dy = 0, run = 1;
  while (out.length < COLS * ROWS) {
    for (let two = 0; two < 2; two++) {
      for (let i = 0; i < run; i++) { if (x >= 0 && y >= 0 && x < COLS && y < ROWS) out.push([x, y]); x += dx; y += dy; }
      [dx, dy] = [-dy, dx];
    }
    run++;
  }
  return out;
}
// blocks: [lane, start, end] in seconds. How much really overlapped?
function measure(blocks, seconds) {
  const busy = blocks.reduce((s, b) => s + b[2] - b[1], 0);
  const ev = blocks.flatMap(b => [[b[1], 1], [b[2], -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let now = 0, most = 0; for (const e of ev) { now += e[1]; most = Math.max(most, now); }
  return { average: busy / seconds, most, block: busy / Math.max(1, blocks.length) };
}
const secs = s => s < 0.095 ? s.toFixed(3) : s < 1 ? s.toFixed(2) : s.toFixed(1);
const times = r => r >= 10 ? String(Math.round(r)) : r.toFixed(1);
const million = n => n >= 1e6 ? Math.round(n / 1e6) + ' million' : Math.round(n / 1e3) + ' thousand';
function versus(ratio) {
  return ratio < 1.09 ? "About the same as 1 worker." : `${times(ratio)} times as fast as 1 worker.`;
}
// run: {job, who, seconds, done(0..1), average, most, block, total}; base: the 1-worker run of the same job, if any.
function explain(run, base, dev) {
  const { job, who, seconds, done } = run, gpu = who === 'gpu', n = +who;
  const ratio = base ? base.seconds / seconds : 0;
  let bold;
  if (done < 1) bold = `Stopped at ${secs(seconds)} seconds, ${Math.floor(done * 100)}% done.`;
  else if (n === 1) bold = `1 worker took ${secs(seconds)} seconds.`;
  else {
    const v = !base ? '' : ratio <= 0.92 ? ` Slower than 1 worker, which took ${secs(base.seconds)}.` : ' ' + versus(ratio);
    bold = `${secs(seconds)} seconds.${v}`;
  }
  let why;
  if (job === 'picture') {
    if (gpu) why = dev.fakeGpu ? 'This browser has no real GPU to use, so the CPU is standing in for one.'
      : base && ratio < 1 ? 'This GPU needed longer than one CPU worker for the same dots.'
      : 'A GPU has lots of small cores, and every dot can be worked out without waiting for another dot.';
    else if (n === 1) why = `It drew all ${run.total} squares, one after another.`;
    else if (dev.cores && n > dev.cores) why = `This device says it can run ${dev.cores} ${dev.cores === 1 ? 'worker' : 'workers'} at once, so ${n} workers had to take turns.`;
    else if (base && run.block / base.block > 1.25) why = `${run.most} squares were drawn at once, but each took ${times(run.block / base.block)} times as long, because the workers share one chip.`;
    else why = `${run.most} squares were drawn at once. No square had to wait for another square's answer.`;
  } else {
    if (gpu) {
      const mine = seconds / Math.max(1e-6, done), slower = base && mine > base.seconds * 1.09;
      why = dev.fakeGpu ? 'This browser has no real GPU to use, so the CPU is standing in for one.'
        : `Each step needs the one before, so only one of its small cores had work.${slower ? ' One small core is slower than one CPU worker.' : ''}`;
    } else if (n === 1) why = `It worked out ${million(run.total)} steps, one after another.`;
    else why = run.most === 1 ? `Only 1 of the ${n} workers was ever busy. The rest were waiting to be told where the ball was.` : `${run.most} workers were busy at once.`;
  }
  if (!base && n !== 1) why += ' Run 1 worker to compare.';
  return [bold, why];
}
if (typeof module !== 'undefined') module.exports = { planPicture, planChain, tileOrder, measure, explain, secs, times, million, COLS, ROWS, LEGS, LEG_POINTS, POINT_GAP, BALL0, TARGET };
