// Code that runs away from the page: the CPU workers, and the GPU shaders.
function workerMain() { // turned into text and started from a Blob, with the shared maths in front of it
  const now = () => performance.now();
  function tile(x0, y0, w, h, W, H, rays) {
    const px = new Uint8ClampedArray(w * h * 4); let k = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      dot1(x0 + x, y0 + y, W, H, rays);
      px[k++] = sumr * 255; px[k++] = sumg * 255; px[k++] = sumb * 255; px[k++] = 255;
    }
    return px;
  }
  function start(s) { bx = s[0]; by = s[1]; bu = s[2]; bv = s[3]; }
  // Run both jobs in small until the browser has finished speeding the code up.
  function warm(ms) {
    const t = now(); let draft;
    do { draft = tile(0, 0, 160, 100, 160, 100, 1); } while (now() - t < ms);
    start([0.9, 0.2, 0, 0]); for (let i = 0; i < 100; i++) swing(5000, 1e-6);
    return draft;
  }
  onmessage = e => {
    const m = e.data;
    if (m.t === 'warm') { warm(200); postMessage({ t: 'warm' }); }
    if (m.t === 'measure') {
      const draft = warm(350);
      let t = now(), n = 0; do { tile(0, 0, 160, 100, 160, 100, 1); n++; } while (now() - t < 350);
      const usPerRay = (now() - t) * 1000 / (n * 16000);
      t = now(); n = 0; do { swing(20000, 1e-6); n++; } while (now() - t < 250);
      postMessage({ t: 'measure', usPerRay, nsPerStep: (now() - t) * 1e6 / (n * 2e4), draft });
    }
    if (m.t === 'tile') { const px = tile(m.x, m.y, m.w, m.h, m.W, m.H, m.rays); postMessage({ t: 'tile', run: m.run, id: m.id, px }, [px.buffer]); }
    if (m.t === 'leg') {
      start(m.state); let part = [];
      for (let i = 1; i <= m.points; i++) {
        swing(m.K, m.dt); part.push(bx, by);
        if (part.length === 50 && i < m.points) { postMessage({ t: 'part', run: m.run, part }); part = []; }
      }
      postMessage({ t: 'leg', run: m.run, part, state: [bx, by, bu, bv] });
    }
  };
}
function makeWorkers(n, onMessage, onError) {
  const url = URL.createObjectURL(new Blob([`(function(){${toJS(FULL_SRC)};(${workerMain})();})()`], { type: 'text/javascript' }));
  return Array.from({ length: n }, (_, i) => { const w = new Worker(url); w.onmessage = e => onMessage(i, e.data); w.onerror = onError; return w; });
}

const HEAD = 'precision highp float; precision highp int;\n' + FULL_SRC;
const PICTURE_FS = HEAD + `
uniform vec2 size; uniform int rays;
void main(){ dot1(floor(gl_FragCoord.x), size.y-1.0-floor(gl_FragCoord.y), size.x, size.y, rays); gl_FragColor = vec4(sumr, sumg, sumb, 1.0); }`;
// One dot of this shader is one core moving the ball on. It reads where the last draw left the ball.
const CHAIN_FS = HEAD + `
uniform highp sampler2D last; uniform vec4 from; uniform float at; uniform int steps; uniform float dt;
void main(){ vec4 s = at < 0.0 ? from : texture2D(last, vec2(at, 0.5)); bx = s.x; by = s.y; bu = s.z; bv = s.w; swing(steps, dt); gl_FragColor = vec4(bx, by, bu, bv); }`;
const BATCH = 64;
// Gets the GPU ready without blocking the page. done(gpu) or done(null, reason).
function makeGpu(done) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const opt = { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' };
  let gl = null; try { gl = cv.getContext('webgl2', opt) || cv.getContext('webgl', opt); } catch (e) { }
  if (!gl) return done(null, 'This browser can\'t use a GPU here (WebGL is off), so that choice is switched off.');
  const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
  if (!hp || hp.precision < 23) return done(null, 'This GPU can\'t do sums fine enough for this picture, so that choice is switched off.');
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const floats = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext && !!gl.getExtension('EXT_color_buffer_float');
  const par = gl.getExtension('KHR_parallel_shader_compile');
  const build = fs => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); p.log = () => gl.getShaderInfoLog(s);
    }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return p;
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const pic = build(PICTURE_FS), ch = floats ? build(CHAIN_FS) : null;
  const U = (p, n) => gl.getUniformLocation(p, n);
  const one = new Uint8Array(4);
  let tex = [], fbo = [];
  const gpu = {
    cv, name, chain: !!ch, lost: false, fake: /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name),
    size(W, H) { if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } },
    // Draw these squares, then wait until the GPU has truly finished them.
    squares(list, P) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(pic); gl.viewport(0, 0, P.W, P.H); gl.enable(gl.SCISSOR_TEST);
      gl.uniform2f(U(pic, 'size'), P.W, P.H); gl.uniform1i(U(pic, 'rays'), P.rays);
      for (const [x, y] of list) { gl.scissor(x * P.k, P.H - (y + 1) * P.k, P.k, P.k); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); gl.disable(gl.SCISSOR_TEST);
    },
    // Move the ball on by `count` trail points. Each draw starts from the last draw's answer.
    links(state, count, K, dt) {
      if (!tex.length) for (let i = 0; i < 2; i++) {
        tex[i] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex[i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, BATCH, 1, 0, gl.RGBA, gl.FLOAT, null);
        for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST);
        for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
        fbo[i] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[i]);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[i], 0);
      }
      gl.useProgram(ch); gl.uniform4fv(U(ch, 'from'), state); gl.uniform1i(U(ch, 'steps'), K); gl.uniform1f(U(ch, 'dt'), dt); gl.uniform1i(U(ch, 'last'), 0);
      const at = U(ch, 'at');
      for (let i = 0; i < count; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[i % 2]); gl.bindTexture(gl.TEXTURE_2D, tex[1 - i % 2]); gl.viewport(i, 0, 1, 1);
        gl.uniform1f(at, i ? (i - 0.5) / BATCH : -1); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      const out = [0, 1].map(i => { const a = new Float32Array(BATCH * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[i]); gl.readPixels(0, 0, BATCH, 1, gl.RGBA, gl.FLOAT, a); return a; });
      return Array.from({ length: count }, (_, i) => Array.from(out[i % 2].subarray(i * 4, i * 4 + 4)));
    }
  };
  cv.addEventListener('webglcontextlost', () => { gpu.lost = true; });
  const check = () => {
    if (par && [pic, ch].some(p => p && !gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR)) && !gl.isContextLost()) return setTimeout(check, 60);
    if (!gl.getProgramParameter(pic, gl.LINK_STATUS)) { console.warn(pic.log()); return done(null, 'This GPU couldn\'t load the picture code, so that choice is switched off.'); }
    if (ch && !gl.getProgramParameter(ch, gl.LINK_STATUS)) { console.warn(ch.log()); gpu.chain = false; }
    // Untimed practice draws, so the first real race isn't slowed by setting up.
    try { gpu.size(320, 200); gpu.squares([[8, 5]], { W: 320, H: 200, k: 20, rays: 1 }); if (gpu.chain) { const s = gpu.links([0.93, 0.21, 0, 0], 2, 50, 1e-4); if (!s.every(a => a.every(Number.isFinite)) || !s[1][0]) gpu.chain = false; } } catch (e) { return done(null, 'The GPU stopped answering, so that choice is switched off.'); }
    done(gpu);
  };
  setTimeout(check, 30);
}
