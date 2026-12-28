// What the monitors show. Each monitor owns one model machine and only repaints when that machine finishes a picture.
const Pilot = { x: 330, y: 250, z: 80, dir: .35, turn: 0, roll: 0, pitch: 0, t: 0, want: 0, hand: 0, keys: 0,
  // The flight itself runs smoothly and is shared, so both monitors fly the same path.
  fly(dt, w) {
    const T = Terrain, p = this, speed = calm ? 26 : 62; p.t += dt;
    if (p.hand > 0) p.hand -= dt;
    const auto = .42 * Math.sin(p.t * .55) + .28 * Math.sin(p.t * .23 + 1), ask = p.steer !== undefined ? p.steer : p.keys || (p.hand > 0 ? 0 : auto * (calm ? .4 : 1));
    p.turn += (ask * 1.15 - p.turn) * Math.min(1, dt * 3.2); p.dir += p.turn * dt * .8; p.roll = calm ? 0 : p.turn * .42;
    p.x = (p.x + Math.cos(p.dir) * speed * dt + T.N) % T.N; p.y = (p.y + Math.sin(p.dir) * speed * dt + T.N) % T.N;
    let need = w.sea + 20;
    for (let d = 0; d < 150; d += 5) for (const s of [-.16, 0, .16]) { const h = T.heightAt(w, p.x + Math.cos(p.dir + s) * d, p.y + Math.sin(p.dir + s) * d); need = Math.max(need, h * (1 - d / 520) + 21); }
    const vz = (need - p.z) * (need > p.z ? 1.9 : .55); p.z += vz * dt; const under = T.heightAt(w, p.x, p.y) + 7; if (p.z < under) p.z = under;
    p.pitch += (Math.max(-.12, Math.min(.12, vz * .0025)) - p.pitch) * Math.min(1, dt * 2);
  },
  pose() { return { x: this.x, y: this.y, z: this.z, dir: this.dir, roll: this.roll, pitch: this.pitch, turn: this.turn, t: this.t }; }
};
const Essay = 'The volcano in my town is asleep. It last woke up about 300 years ago. Hot rock called magma sits deep under the ground. When it reaches the air we call it lava. Some lava is runny and moves fast. Some is thick and piles up into a steep hill. Our class climbed up to the edge in May. The ground was warm and it smelled like old eggs. I kept a small black stone from the path. It is full of tiny holes where gas got out. ';

function Monitor(fig) {
  const cv = $('canvas', fig), g = cv.getContext('2d'), low = document.createElement('canvas'), lg = low.getContext('2d');
  const o = { fig, cv, m: null, off: 'Off', q: 1, ms: 0, pose: null, showing: '' };
  let W = 0, H = 0, px, img, letters = '';
  function size() {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); low.width = 0; o.paint();
  }
  function plane(c) {
    const s = H * .15; g.save(); g.translate(W / 2 + c.turn * W * .05, H * .73 - c.pitch * H * .5); g.rotate(c.roll * 1.35); g.lineJoin = 'round';
    const poly = (f, ...a) => { g.fillStyle = f; g.beginPath(); a.forEach((v, i) => i % 2 || g[i ? 'lineTo' : 'moveTo'](v * s, a[i + 1] * s)); g.fill(); };
    for (const k of [-1, 1]) { poly('#f4ead8', 0, -.02, k * 1.62, -.30, k * 1.72, -.27, k * 1.66, -.20, 0, .14); poly('#b8a694', 0, .06, k * 1.66, -.215, k * 1.66, -.19, 0, .15); poly('#e4572e', k * 1.28, -.243, k * 1.62, -.30, k * 1.72, -.27, k * 1.66, -.20, k * 1.28, -.105); }
    g.fillStyle = '#e4572e'; g.beginPath(); g.ellipse(0, .02 * s, .21 * s, .25 * s, 0, 0, 7); g.fill();
    g.fillStyle = '#a93c1f'; g.beginPath(); g.ellipse(0, .11 * s, .15 * s, .15 * s, 0, 0, 7); g.fill();
    g.fillStyle = '#26343f'; g.beginPath(); g.ellipse(0, -.17 * s, .13 * s, .10 * s, 0, 0, 7); g.fill();
    for (const k of [-1, 1]) poly('#f4ead8', 0, .02, k * .62, -.04, k * .66, 0, k * .60, .05, 0, .11);
    poly('#e4572e', -.03, .06, -.022, -.50, .022, -.52, .05, .06); poly('#ffc49a', .015, .05, .014, -.51, .022, -.52, .05, .06);
    g.restore();
  }
  function sky(c, w) {
    const dp = Math.min(2, devicePixelRatio || 1), k = (window.PRISM_SHARP ? dp : Math.min(dp, 960 / W)) * o.q,   // as sharp as the screen, up to 960 across
      w0 = Math.max(120, Math.round(W * k)), h0 = Math.max(80, Math.round(H * k));
    if (low.width !== w0 || low.height !== h0) { low.width = w0; low.height = h0; img = lg.createImageData(w0, h0); px = new Uint32Array(img.data.buffer); }
    const t = performance.now(); Terrain.draw(w, px, w0, h0, c); lg.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(low, 0, 0, W, H); plane(c);
    o.ms += (performance.now() - t - o.ms) * .15;                 // slow device: fewer pixels, never fewer pictures
    if (o.ms > 14 && o.q > .34) { o.q *= .85; o.ms = 9; }
  }
  function page() {
    const m = Math.max(10, W * .07), f = Math.max(14, Math.min(22, H * .066)), lh = f * 1.5, pw = Math.min(W - 2 * m, 620), x = (W - pw) / 2 + f, max = pw - 2 * f;
    g.fillStyle = '#c9d1d6'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect((W - pw) / 2, m * .6, pw, H);
    g.fillStyle = '#1b1d21'; g.textBaseline = 'alphabetic'; g.font = `700 ${f * 1.25}px 'Atkinson Hyperlegible',sans-serif`; g.fillText('My volcano report', x, m * .6 + f * 2, max);
    g.font = `${f}px 'Atkinson Hyperlegible',sans-serif`; const lines = ['']; for (const w of letters.split(/(?<= )/)) { if (g.measureText(lines[lines.length - 1] + w).width > max) lines.push(''); lines[lines.length - 1] += w; }
    const top = m * .6 + f * 2 + lh * 1.3, fit = Math.max(1, Math.floor((H - top - 6) / lh) + 1), show = lines.slice(-fit); show.forEach((l, i) => g.fillText(l, x, top + i * lh));
    const last = show[show.length - 1]; g.fillStyle = '#1d6fd8'; g.fillRect(x + g.measureText(last).width + 1, top + (show.length - 1) * lh - f * .85, 2, f * 1.1);
  }
  o.paint = () => {
    if (!W) return;
    if (o.m && o.showing === 'live' && o.pose) return sky(o.pose, o.world);
    if (o.m && o.showing === 'page') return page();
    g.fillStyle = '#0b0f13'; g.fillRect(0, 0, W, H); g.fillStyle = '#a9b6bf'; g.font = "18px 'Atkinson Hyperlegible',sans-serif"; g.textAlign = 'center'; g.fillText(o.off, W / 2, H / 2 + 6); g.textAlign = 'left';
  };
  o.start = (slots, job) => { o.m = Model.machine(slots, job); o.showing = ''; o.off = 'Starting'; o.pose = null; letters = ''; o.world = job === 'essay' ? null : Terrain.world(job.startsWith('giant') ? 'peaks' : 'coast'); o.typed = ''; fig.classList.toggle('fly', job !== 'essay'); o.paint(); if (job === 'essay') { o.showing = 'page'; o.paint(); } };
  o.stop = text => { o.m = null; o.showing = ''; o.off = text; fig.classList.remove('fly'); o.paint(); };
  // Advance the machine. The picture uses the flight as it was when the picture was begun, so slow pictures are also late.
  o.run = (ticks, got) => {
    if (!o.m) return; let fresh = false, begun = o.begun;
    for (let i = 0; i < ticks; i++) o.m.tick(got, () => { begun = Pilot.pose(); }, () => { fresh = true; o.pose = begun; });
    o.begun = begun;
    if (fresh) { if (o.m.jobName === 'essay') { letters = o.typed.slice(0, o.m.letters); o.showing = 'page'; } else o.showing = 'live'; o.paint(); }
  };
  o.key = ch => { if (o.m) { o.typed += ch; o.m.press(ch.length); } };
  new ResizeObserver(size).observe(cv);
  return o;
}
