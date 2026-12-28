// Build an AI Machine. The model. Pure functions, no DOM, so Node can test it.
// To make each word, every number in the AI has to be read once and used in the math part.
// Sizes are in GB, speeds in GB per second.
const Model = (() => {
  const S = {
    chip: 8,                                  // GB held by one memory chip on the card
    chips: 6,                                 // places for chips
    ai: { small: 8, big: 40 },                // how big each AI is
    memory: { normal: 500, fast: 2000 },      // reading speed of the card's memory
    math: { normal: 1000, fast: 4000 },       // how fast the math part can use up numbers
    ram: 30,                                  // reading speed when the leftovers sit in the computer's ordinary RAM
    buffer: 0.4,                              // numbers that can wait beside the math part
    price: { chip: 1, memory: 4, math: 4 }    // coins, made up for the "cheapest machine" challenge
  };
  const STEP = 0.0001;                        // seconds
  const price = m => m.chips * S.price.chip + (m.memory === 'fast' ? S.price.memory : 0) + (m.math === 'fast' ? S.price.math : 0);
  const split = m => { const size = S.ai[m.ai], onCard = Math.min(size, m.chips * S.chip); return { size, onCard, over: size - onCard }; };

  function machine(cfg) {
    const { size, onCard, over } = split(cfg), mem = S.memory[cfg.memory], math = S.math[cfg.math];
    const o = { cfg, size, onCard, over, t: 0, words: 0, read: 0, used: 0, wait: 0,
      idle: { memory: 0, ram: 0 }, stalled: 0, moved: { memory: 0, ram: 0 }, stamps: [] };
    o.step = () => {
      o.t += STEP;
      let from = null;
      if (o.read < size - 1e-9) {
        from = o.read < onCard - 1e-9 ? 'memory' : 'ram';
        const room = S.buffer - o.wait, want = (from === 'memory' ? mem : S.ram) * STEP, end = from === 'memory' ? onCard : size;
        const got = Math.max(0, Math.min(want, room, end - o.read));
        o.read += got; o.wait += got; o.moved[from] += got;
        if (got < want * 0.999 && room < want) o.stalled += STEP * (1 - got / want);   // the memory is waiting for the math
      }
      const can = math * STEP, use = Math.min(can, o.wait);
      o.wait -= use; o.used += use;
      if (from) o.idle[from] += STEP * (1 - use / can);                                // the math is waiting for numbers
      if (o.used >= size - 1e-7) { o.words++; o.stamps.push(o.t); if (o.stamps.length > 400) o.stamps.shift(); o.read = o.used = o.wait = 0; }
    };
    o.run = secs => { for (let n = Math.round(secs / STEP); n > 0; n--) o.step(); };
    return o;
  }
  const rate = o => { const a = o.stamps, n = a.length; return n > 1 ? (n - 1) / (a[n - 1] - a[0]) : n ? 1 / a[0] : 0; };
  // Share of the time the math part had nothing to do, and which part was the one to wait for.
  function waiting(o) {
    const t = o.t || 1, m = o.idle.memory / t, r = o.idle.ram / t, s = o.stalled / t;
    return { idle: Math.min(1, m + r), on: r > m && r > s ? 'ram' : m >= s ? 'memory' : 'math' };
  }
  return { S, STEP, price, split, machine, rate, waiting };
})();
if (typeof module !== 'undefined') module.exports = Model;
