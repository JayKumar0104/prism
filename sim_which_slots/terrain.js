// A height map and a colour map, flown over by casting one ray per screen column (the 1990s "voxel space" method).
// Everything here is generated on this page. Two worlds: a sunrise coast, and a bigger range of snowy mountains.
const Terrain = (() => {
  const N = 1024, K = N - 1, SKYW = 2048, SKYH = 256;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

  const GRIT = new Float32Array(16384); { let r = 77; for (let i = 0; i < 16384; i++) { r = (r * 16807) % 2147483647; GRIT[i] = (r / 2147483647 - .5) * .42; } }

  // Tiling value noise. Lattice period must divide the map size so the world wraps without a seam.
  function lattice(seed) {
    const a = new Float32Array(65536); let r = seed;
    for (let i = 0; i < a.length; i++) { r = (Math.imul(r, 1664525) + 1013904223) | 0; a[i] = (r >>> 0) / 4294967296; }
    return (x, y, px, py = px) => {
      let xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
      fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
      const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = (((yi % py) + py) % py) * 256, y1 = (((yi + 1) % py + py) % py) * 256;
      return mix(mix(a[y0 + x0], a[y0 + x1], fx), mix(a[y1 + x0], a[y1 + x1], fx), fy);
    };
  }

  const LOOK = {
    coast: { seed: 41, sunAz: 0.35, sunEl: 0.085, sky: [[255, 214, 150], [255, 178, 128], [214, 158, 160], [122, 142, 178], [62, 98, 150]],
      sea: [16, 74, 98], light: [1.22, 1.0, .78], shade: [.40, .46, .62], far: 620, cloud: [255, 206, 170] },
    peaks: { seed: 90, sunAz: 0.5, sunEl: 0.16, sky: [[246, 226, 214], [226, 212, 222], [168, 188, 218], [96, 140, 196], [44, 88, 158]],
      sea: [26, 88, 112], light: [1.16, 1.03, .92], shade: [.42, .50, .70], far: 900, cloud: [255, 240, 232] }
  };

  // Built a row at a time so the page never freezes while a world is made.
  function* build(kind) {
    const L = LOOK[kind], noise = lattice(L.seed), grain = lattice(L.seed + 5), H = new Float32Array(N * N), C = new Uint32Array(N * N), W = new Uint8Array(N * N);
    const peaks = kind === 'peaks', sea = peaks ? 14 : 26;
    // Shape of the land
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { if (!x && !(y & 7)) yield;
      const u = x / N, v = y / N;
      const wx = noise(u * 4, v * 4, 4) * .35, wy = noise(u * 4 + 9, v * 4 + 3, 4) * .35;
      let base = 0, ridge = 0, amp = 1, sum = 0, f = peaks ? 5 : 4;
      for (let o = 0; o < 6; o++, f *= 2, amp *= .5) {
        const n = noise((u + wx * .25) * f + o * 17, (v + wy * .25) * f + o * 29, f);
        base += n * amp; const r = 1 - Math.abs(2 * n - 1); ridge += r * r * amp; sum += amp;
      }
      base /= sum; ridge /= sum;
      let h;
      if (peaks) h = -14 + 215 * Math.pow(ridge, 1.75) * smooth(.22, .62, base) + 60 * base;
      else { const land = smooth(.43, .74, base); h = 6 + 42 * smooth(.28, .5, base) + land * (28 + 150 * ridge * ridge); }
      H[i] = h;
    }
    // Trees: small bumps that stand up from the ground
    const tree = new Uint8Array(N * N);
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { if (!x && !(y & 7)) yield;
      const h = H[i], slope = Math.abs(H[y * N + ((x + 2) & K)] - h) + Math.abs(H[((y + 2) & K) * N + x] - h);
      const wood = grain(x / 32, y / 32, 32), dot = grain(x / 2, y / 2, 256);
      const low = sea + 7, high = peaks ? 82 : 112;
      if (h > low && h < high && slope < 5.5 && wood > .46 && dot > .56) tree[i] = 1 + Math.round((dot - .56) * 14);
    }
    // Sunlight: sweep from the sun's side (+x) and carry the shadow line down as it goes
    const lit = new Float32Array(N * N), fall = peaks ? .62 : .42;
    for (let y = 0; y < N; y++) { if (!(y & 31)) yield; let s = 0; for (let k = 2 * N - 1; k >= 0; k--) { const x = k & K, i = y * N + x, h = H[i] + tree[i]; s -= fall; if (h >= s) { s = h; lit[i] = 1; } else lit[i] = 1 - clamp((s - h) / 5); } }
    // Colour
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { if (!x && !(y & 7)) yield;
      const h = H[i], g = grain(x / 4, y / 4, 256), g2 = grain(x / 16 + 5, y / 16, 64);
      if (h <= sea) {
        W[i] = 1; const depth = clamp((sea - h) / 13), c = mix3([92, 176, 168], L.sea, Math.sqrt(depth)), foam = h > sea - .9 && g > .35 ? .75 : 0, q = mix3(c, [250, 244, 232], foam);
        C[i] = q[0] | q[1] << 8 | q[2] << 16 | (Math.round(depth * 255) << 24); H[i] = sea; continue;
      }
      const dx = H[y * N + ((x + 1) & K)] - H[y * N + ((x - 1) & K)], dy = H[((y + 1) & K) * N + x] - H[((y - 1) & K) * N + x], slope = Math.hypot(dx, dy) / 2;
      let c;
      if (peaks) {
        c = mix3([104, 124, 70], [122, 112, 98], smooth(50, 88, h + g2 * 26));
        c = mix3(c, [116, 108, 108], smooth(.8, 1.7, slope));
        c = mix3(c, [246, 247, 252], smooth(76, 98, h + g2 * 34 - 9) * (1 - .8 * smooth(1.5, 2.7, slope)));
      } else {
        c = mix3([146, 164, 78], [108, 142, 66], g2); c = mix3(c, [186, 170, 102], smooth(.62, .85, grain(x / 32 + 3, y / 32, 32)) * .7);
        c = mix3(c, [150, 122, 104], smooth(1.0, 2.0, slope)); c = mix3(c, [172, 150, 132], smooth(118, 160, h) * .7);
      }
      c = mix3([238, 212, 160], c, smooth(sea + 2.2, sea + 5, h + g * 1.5));
      if (tree[i]) c = mix3(peaks ? [38, 72, 58] : [44, 84, 46], peaks ? [66, 98, 66] : [104, 124, 48], g);
      const facing = clamp(.52 - dx * .30 + dy * .06, .08, 1.15), sun = facing * lit[i], k = .88 + g * .24;
      for (let j = 0; j < 3; j++) c[j] = clamp(c[j] * k * (L.shade[j] + sun * L.light[j]), 0, 255);
      C[i] = c[0] | c[1] << 8 | c[2] << 16;
      if (tree[i]) H[i] += tree[i];
    }
    // Sky, baked as a picture that wraps all the way round
    const S = new Uint32Array(SKYW * SKYH), rim = new Uint8Array(SKYW * 3);
    for (let y = 0; y < SKYH; y++) for (let x = 0; x < SKYW; x++) { if (!x && !(y & 3)) yield;
      const e = y / SKYH, az = x / SKYW * 2 * Math.PI; let da = Math.abs(az - L.sunAz); if (da > Math.PI) da = 2 * Math.PI - da;
      const el = e * .9, t = Math.pow(e, .62) * 4, k = Math.min(3, t | 0); let c = mix3(L.sky[k], L.sky[k + 1], t - k);
      const away = smooth(.5, 2.6, da); c = mix3(c, mix3([176, 170, 196], L.sky[4], smooth(0, .8, e)), away * .55);
      const d = Math.hypot(da, el - L.sunEl); c = mix3(c, [255, 226, 160], .75 * Math.exp(-d * d / .045)); c = mix3(c, [255, 206, 140], .35 * Math.exp(-d * d / .5));
      let n = 0, a = .55, f = 16; for (let o = 0; o < 4; o++, a *= .5, f *= 2) n += a * noise(x / SKYW * f, e * f * .55 + o * 11 + 2, f, 256);
      const cl = smooth(.50, .72, n) * smooth(.02, .16, e) * (1 - smooth(.6, 1, e) * .5); c = mix3(c, mix3(L.cloud, [255, 250, 236], Math.exp(-d * d / .2)), cl * .72);
      if (d < .043) c = mix3([255, 252, 232], c, smooth(.034, .043, d));
      S[y * SKYW + x] = 255 << 24 | c[2] << 16 | c[1] << 8 | c[0];
      if (y === 3) { rim[x * 3] = c[0]; rim[x * 3 + 1] = c[1]; rim[x * 3 + 2] = c[2]; }
    }
    return { kind, L, H, C, W, S, rim, sea };
  }
  const made = {};
  function world(kind) { if (!made[kind]) { const g = build(kind); let r; do r = g.next(); while (!r.done); made[kind] = r.value; } return made[kind]; }
  // Build in slices of about 10 ms, then call ready().
  const busy = {};
  function prepare(kind, ready) {
    if (made[kind]) return ready && ready();
    if (busy[kind]) { ready && busy[kind].push(ready); return; }
    busy[kind] = ready ? [ready] : []; const g = build(kind);
    (function go() { const t = performance.now(); let r; do r = g.next(); while (!r.done && performance.now() - t < 10); if (r.done) { made[kind] = r.value; busy[kind].forEach(f => f()); } else setTimeout(go, 0); })();
  }

  function heightAt(w, x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, a = (yi & K) * N, b = ((yi + 1) & K) * N, x0 = xi & K, x1 = (xi + 1) & K, H = w.H;
    return mix(mix(H[a + x0], H[a + x1], fx), mix(H[b + x0], H[b + x1], fx), fy);
  }

  // One picture. px is a Uint32Array of W*Ht pixels. cam: x, y, z, dir, roll, t (seconds, for the ripples).
  function draw(w, px, W, Ht, cam) {
    const { H, C, S, rim, L, W: wet } = w, focal = Ht * 1.02, sin = Math.sin(cam.dir), cos = Math.cos(cam.dir), hor0 = Ht * .40 + (cam.pitch || 0) * Ht, tan = Math.tan(cam.roll), far = L.far, fog2 = 1 / (far * far * .30), ph = cam.t * 2.1;
    for (let i = 0; i < W; i++) {
      const u = (i + .5 - W / 2) / focal, rx = cos - sin * u, ry = sin + cos * u, hor = hor0 + (i - W / 2) * tan;
      let az = Math.atan2(ry, rx); const saz = Math.abs(Math.atan2(Math.sin(az - L.sunAz), Math.cos(az - L.sunAz))); if (az < 0) az += Math.PI * 2;
      const sx = (az / (Math.PI * 2) * SKYW) & (SKYW - 1), fr = rim[sx * 3], fg = rim[sx * 3 + 1], fb = rim[sx * 3 + 2], gl = Math.exp(-saz * saz / .05), len = Math.sqrt(1 + u * u);
      let top = Ht, d = 3, dd = .55 * Math.min(1, 640 / W);          // a sharper picture needs finer steps
      while (d < far && top > 0) {
        const x = cam.x + rx * d, y = cam.y + ry * d, xi = Math.floor(x), yi = Math.floor(y); let h;
        const idx = (yi & K) * N + (xi & K);
        if (d < 170) { const fx = x - xi, fy = y - yi, i2 = (yi & K) * N + ((xi + 1) & K), i3 = ((yi + 1) & K) * N + (xi & K), i4 = ((yi + 1) & K) * N + ((xi + 1) & K); h = (H[idx] * (1 - fx) + H[i2] * fx) * (1 - fy) + (H[i3] * (1 - fx) + H[i4] * fx) * fy; } else h = H[idx];
        const sy = Math.ceil(hor + (cam.z - h) / d * focal);
        if (sy < top) {
          let c = C[idx], r = c & 255, g = c >> 8 & 255, b = c >> 16 & 255; const y0 = sy < 0 ? 0 : sy;
          if (wet[idx]) {                         // water: its own colour, the sky's reflection, and sparkle under the sun
            const deep = (c >>> 24) / 255, gr = clamp(d / 260, .12, .8) * (.35 + .65 * deep), rp = (Math.sin(x * .83 + y * .31 + 2.2 * Math.sin(y * .19 + ph * .2) + ph) + Math.sin(y * 1.07 - x * .52 + 2 * Math.sin(x * .13) - ph * 1.2) + Math.sin(x * .29 + y * .41 + 1.7 * Math.sin(x * .07 - y * .11) + ph * .7)) * (d < 90 ? 1 : 90 / d), m = clamp(gr + rp * .035);
            const el = Math.min(SKYH - 1, ((cam.z - h) / d * 160 + 6 + rp * 5) | 0), s = S[(el < 0 ? 0 : el) * SKYW + sx];
            r = mix(r, s & 255, m); g = mix(g, s >> 8 & 255, m); b = mix(b, s >> 16 & 255, m);
            const k = gl * (.18 + .7 * smooth(.6, 2.2, rp)) * clamp((d - 25) / 110); r = mix(r, 255, k); g = mix(g, 226, k); b = mix(b, 168, k);
          } else if (d < 90) {                    // close by: blend neighbouring colours so the ground isn't square
            const fx = x - xi, fy = y - yi, c2 = C[(yi & K) * N + ((xi + 1) & K)], c3 = C[((yi + 1) & K) * N + (xi & K)], c4 = C[((yi + 1) & K) * N + ((xi + 1) & K)], a1 = (1 - fx) * (1 - fy), a2 = fx * (1 - fy), a3 = (1 - fx) * fy, a4 = fx * fy;
            r = r * a1 + (c2 & 255) * a2 + (c3 & 255) * a3 + (c4 & 255) * a4; g = g * a1 + (c2 >> 8 & 255) * a2 + (c3 >> 8 & 255) * a3 + (c4 >> 8 & 255) * a4; b = b * a1 + (c2 >> 16 & 255) * a2 + (c3 >> 16 & 255) * a3 + (c4 >> 16 & 255) * a4;
          }
          if (d < 150 && !wet[idx]) {             // fine speckle on the ground close by, fading out with distance
            const k = 1 + (GRIT[(((y * 3) | 0) & 127) << 7 | ((x * 3) | 0) & 127] * .7 + GRIT[(((y * .9) | 0) & 127) << 7 | ((x * .9) | 0) & 127] * .3) * (1 - d / 150); r = Math.min(255, r * k); g = Math.min(255, g * k); b = Math.min(255, b * k);
          }
          const f = 1 - Math.exp(-d * d * len * len * fog2);
          const p = -16777216 | (b + (fb - b) * f) << 16 | (g + (fg - g) * f) << 8 | (r + (fr - r) * f);
          for (let q = y0 * W + i, e = top * W + i; q < e; q += W) px[q] = p;
          top = y0;
        }
        d += dd; dd *= d < 120 ? 1.008 : 1.012;
      }
      const lift = 1 / focal / .9 * SKYH;
      for (let y = top - 1; y >= 0; y--) { let e = ((hor - y) * lift) | 0; if (e < 0) e = 0; else if (e >= SKYH) e = SKYH - 1; px[y * W + i] = S[e * SKYW + sx]; }
    }
  }
  return { world, prepare, ready: k => !!made[k], heightAt, draw, N };
})();
if (typeof module !== 'undefined') module.exports = Terrain;
