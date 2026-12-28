// The two pairs a student just tested, side by side and slowed down. The times come from Model.JOBS, the same numbers the game runs on.
function SlowMo(pairs) {
  const { blocks, work } = Model.JOBS.game, SHOW = 12, each = blocks / SHOW, END = 2 * (blocks + work), RATE = 24; // ticks per second of watching
  const rows = [{ name: pairs[0], paths: 1 }, { name: pairs[1], paths: 2 }];
  const d = document.createElement('dialog'); d.className = 'slowmo';
  d.innerHTML = `<h2>The same game, about ${Math.round(Model.TICKS / RATE / 10) * 10} times slower</h2><p>Each picture needs the same ${SHOW} loads from memory. Then the processor draws it.</p><canvas></canvas><label>Drag to move time <input type="range" min="0" max="${END}" step="1" value="0"></label><div class="ends"><button class="btn" data-a="play">Pause</button><button class="btn go" data-a="close" autofocus>Done</button></div>`;
  document.body.append(d); const cv = d.querySelector('canvas'), bar = d.querySelector('input'), play = d.querySelector('[data-a=play]'); let t = 0, on = !calm, last = 0, w = 0, h = 0;
  const g = cv.getContext('2d'); play.textContent = on ? 'Pause' : 'Play';
  const fit = () => { const k = devicePixelRatio || 1; w = cv.clientWidth; h = cv.clientHeight; cv.width = w * k; cv.height = h * k; g.setTransform(k, 0, 0, k, 0, 0); };
  function draw() {
    g.clearRect(0, 0, w, h); const H = h / 2, small = w < 560, cpu = small ? 84 : 120, L = 8, far = w - (small ? 46 : 60);
    rows.forEach((r, i) => {
      const y = i * H, fetch = blocks / r.paths, whole = fetch + work, done = Math.floor(t / whole + 1e-9), u = Math.min(t, END) - done * whole, got = Math.min(SHOW, Math.floor(u / each * r.paths + 1e-9)), mid = y + H * .6;
      g.fillStyle = '#1B1D21'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = "700 17px 'Atkinson Hyperlegible',sans-serif"; g.fillText(`${r.name}: ${r.paths === 1 ? 'one path' : 'two paths'}`, L, y + 16);
      g.textAlign = 'right'; g.fillText(small ? `${done} done` : `${done} picture${done === 1 ? '' : 's'} finished`, w - L, y + 16);
      g.fillStyle = '#D99A00'; g.beginPath(); g.roundRect(L, mid - 34, cpu, 68, 8); g.fill(); g.fillStyle = '#fff'; g.fillRect(L + 8, mid + 8, cpu - 16, 14);
      g.fillStyle = '#1B1D21'; g.textAlign = 'center'; g.font = "700 14px 'Atkinson Hyperlegible',sans-serif"; g.fillText(u < fetch ? 'Waiting' : 'Drawing', L + cpu / 2, mid - 20); g.fillText(`${got} of ${SHOW}`, L + cpu / 2, mid - 3);
      g.fillStyle = '#17924A'; g.fillRect(L + 8, mid + 8, (cpu - 16) * Math.max(0, u - fetch) / work, 14);
      // two 8 GB sticks either way. With one path, they share it.
      for (const py of [mid - 19, mid + 19]) { g.fillStyle = '#7A4FD0'; g.beginPath(); g.roundRect(far + 4, py - 14, w - L - far - 4, 28, 5); g.fill(); g.fillStyle = '#fff'; g.fillText('8 GB', (far + 4 + w - L) / 2, py + 1); }
      for (let p = 0; p < r.paths; p++) { const py = mid + (r.paths === 1 ? 0 : p ? 19 : -19), x0 = L + cpu + 6;
        g.fillStyle = '#2C3843'; g.beginPath(); g.roundRect(x0, py - 9, far - x0, 18, 6); g.fill(); 
        if (u < fetch) { const f = u % each / each; g.fillStyle = '#b99bff'; g.beginPath(); g.roundRect(far - 13 - f * (far - x0 - 13), py - 6, 12, 12, 3); g.fill(); } }
    });
  }
  function frame(now) { if (!d.isConnected) return; const dt = Math.min(.1, (now - last) / 1000); last = now; if (on) { t += dt * RATE; if (t >= END) { t = END; on = false; play.textContent = 'Play again'; } bar.value = t; } draw(); requestAnimationFrame(frame); }
  bar.oninput = () => { t = +bar.value; on = false; play.textContent = 'Play'; };
  play.onclick = () => { if (t >= END) t = 0; on = !on; play.textContent = on ? 'Pause' : 'Play'; };
  d.querySelector('[data-a=close]').onclick = () => d.close(); d.onclose = () => d.remove();
  d.showModal(); fit(); addEventListener('resize', () => d.isConnected && fit()); requestAnimationFrame(n => { last = n; frame(n); });
}
