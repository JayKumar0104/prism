// The steps strip. Each sim has a steps.js that calls Guide({...}). All student-facing step text lives in those files.
//   mission    the workshop goal, shown first
//   steps[]    { do (text, or a function that returns it), look, guess:{ask, options, answer(S,mem,all), closed(S,mem,all) once it's too late to guess}, hints:[...], done(S,mem,all), near(S,mem), found(S,mem) }
//              opt: true      an optional extension, for students with time left (these come last)
//              task           a short name shown above the step number, when a sim has separate tasks
//              track(S,mem,all) returns [[text, ticked], ...], a list of things to test that ticks off as they go
//              point(S,mem,all) returns [target, words, 'look'] for the arrow: the one thing to use next, or with 'look' the thing to watch.
//                             target is a selector, an element, or an array of them. It must never single out a right answer.
//              fits(S,mem,all) true while the student is doing this step. If they do it early, it's ticked off quietly and its result is
//                             saved for when they get there. The strip never jumps ahead.
//              late: true     work out the result again on arrival, because it compares with other steps
//              passed: true   the step makes no sense once a later one has started, so the strip moves past it
//              count(S,mem)   a short line that changes every second, like a countdown
//              show           { text, open() } a button offered once the step is done
//   whatif     an open question for the end, never marked done
//   tryit(S)   the arrow for the open question: [target, words], or null once they've set it up
//   next       { href, text } link to another sim. Leave it out when the video comes next.
//   state()    returns what the sim is doing now. done() is asked four times a second.
function Guide(o) {
  const kept = v => { try { return v === undefined ? sessionStorage.getItem('prism-steps') === 'off' : sessionStorage.setItem('prism-steps', v ? 'off' : 'on'); } catch (e) { return false; } }; // Hide steps survives a refresh, for filming
  const nav = performance.getEntriesByType('navigation')[0]; if (!nav || nav.type !== 'reload') kept(false); // but every sim you open starts with its steps showing
  const need = o.steps.filter(s => !s.opt).length;
  let trackText = '', look, count = '', fresh = 0;
  let at = -1, guess = null, shut = false, hint = 0, done = false, spot = null, words = '', since = 0, acted = false, before = '', mems = {}, armed = new Set(), early = {}, got = new Set(), fin = new Set(), mem = {}, all = {}, off = kept(), near = '', doText = '', box = null, foundText = '', outcome = '';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const val = (f, ...a) => typeof f === 'function' ? f(...a) : f || '';
  const go = n => { at = Math.max(-1, Math.min(o.steps.length, n)); guess = null; shut = false; hint = 0; done = false; spot = null; words = ''; since = fresh = Date.now(); acted = false; near = ''; before = ''; mem = mems[at] = (!got.has(at) && mems[at]) || {}; const s = o.steps[at]; trackText = ''; if (box && innerWidth <= 820) box.style.minHeight = ''; doText = s ? val(s.do, box && o.state() || {}, mem, all) : ''; if (early[at]) { done = true; foundText = s.late ? val(s.found, o.state(), mem, all) : early[at]; outcome = 'You already did this one. Here is what you saw.'; delete early[at]; } draw(); };
  // The earliest step that isn't finished, then the bonuses.
  const nextUp = () => { const left = i => (!got.has(i) || early[i]) && !o.steps[i].opt, k = o.steps.map((_, i) => i); const n = k.find(i => i !== at && left(i)); return n !== undefined ? n : k.find(i => i !== at && o.steps[i].opt && (!got.has(i) || early[i])); };
  // An optional extension that hasn't really been done, even if it was skipped. The last question still offers it.
  const ext = () => o.steps.findIndex((s, i) => s.opt && !fin.has(i));
  function draw() {
    if (!box) return; box.className = off ? 'off' : at < 0 || at === o.steps.length || done ? 'ready' : ''; box.classList.toggle('opt', !off && at >= need); document.documentElement.dataset.step = off ? 'all' : at < 0 ? 'start' : at === o.steps.length ? 'end' : at + 1; document.documentElement.classList.toggle('guided', !off); document.documentElement.classList.toggle('waiting', !off && at < 0);
    const s = o.steps[at], n = o.steps.length; const home = '<a class="plain" href="../index.html">All sims</a>', leave = o.next ? `<a class="b" href="${o.next.href}">${esc(o.next.text)}</a>` : ''; let where = '', txt = '', act = '';
    if (off) { box.innerHTML = '<div class="in"><button class="plain" data-a="show">Show steps</button></div>'; return size(); }
    if (at < 0) { where = 'Your mission'; txt = `<p class="do">${esc(o.mission)}</p><p class="more">${need} steps${n > need ? `, then ${n - need === 1 ? 'an optional extension' : 'optional extensions'} if you have time` : ''}. Blue arrows show you how to do it. What you find out is up to you.</p>`; act = '<button class="b next" data-a="next">Start step 1</button>'; }
    else if (at === n) { const k = ext(); where = '<em>Last question</em><button data-a="back">Back</button>'; txt = `<p class="do">What if?</p><p class="more">${esc(o.whatif)}</p>`; act = (k < 0 ? '' : `<button class="b bonus" data-a="ext">Optional extension${n - need > 1 ? ' ' + (k + 1 - need) : ''}</button>`) + (leave || `<b class="over">All done here. Go back to the video.</b>${home}`); }
    else {
      const name = s.opt ? `Optional extension${n - need > 1 ? ' ' + (at + 1 - need) : ''}` : `Step ${at + 1}`, more = o.steps[nextUp()];
      where = `${s.task ? `<em>${esc(s.task)}</em>` : ''}${s.opt ? name : `${name} of ${need}`}<button data-a="back">Back</button>`;
      if (done) { txt = `<p class="do">&#10003; ${name} done.${outcome ? ' ' + esc(outcome) : ''}</p><p class="more">${esc(foundText)}</p>${before ? `<p class="more was">&#10003; ${esc(before)}</p>` : ''}`; act = (s.show ? `<button class="b" data-a="see">${esc(s.show.text)}</button>` : '') + (more && !more.opt ? '<button class="b next" data-a="next">Next step</button>' : more ? (leave && !s.opt ? leave : '<button class="b next" data-a="end">Last question</button>') + '<button class="b bonus" data-a="next">Optional extension</button>' : '<button class="b next" data-a="next">Last question</button>'); }
      else {
        const ask = s.guess && guess === null && !shut;
        txt = (before ? `<p class="more was">&#10003; ${esc(before)}</p>` : '') + `<p class="do${words && !ask && spot && spot[2] === 'look' ? ' look' : ''}">${ask ? `Guess first: ${esc(s.guess.ask)}` : esc(words || doText)}</p>`;
        if (words || ask) txt += `<p class="more goal"><b>Goal:</b> ${esc(doText)}</p>`;
        if (ask) txt += `<div class="pick">${s.guess.options.map((t, i) => `<button class="b" data-g="${i}">${esc(t)}</button>`).join('')}</div>`;
        if (hint) txt += `<p class="more tip">Hint: ${esc(s.hints[hint - 1])}</p>`;
        if (near && !ask) txt += `<p class="more">${esc(near)}</p>`;
        if (count) txt += `<p class="more count">${esc(count)}</p>`;
        if (trackText && !ask) txt += `<ul class="track">${trackText}</ul>`;
        if (!ask && !hint && !near && spot && spot[2] === 'look') txt += `<p class="more">${esc(s.look)}</p>`;
        act = (hint < s.hints.length && !ask ? `<button class="b" data-a="hint">${hint ? 'Another hint' : 'Hint'}</button>` : '') + '<button class="plain" data-a="next">Skip</button>';
      }
    }
    const reading = document.activeElement && document.activeElement.className === 'txt'; // keep a keyboard user's place when the words change
    box.innerHTML = `<div class="in"><div class="where">${where}</div><div class="txt" aria-live="polite">${txt}</div><div class="act">${act}<button class="plain" data-a="hide">Hide steps</button></div></div>`; if (reading) { const t = box.querySelector('.txt'); t.tabIndex = -1; t.focus({ preventScroll: true }); } size();
  }
  // The strip only grows during a step, so the sim doesn't jump under a student's finger when a message appears.
  let last = 0, wide = 0; function size() { if (off || wide !== innerWidth) { wide = innerWidth; box.style.minHeight = ''; } else box.style.minHeight = Math.max(parseFloat(box.style.minHeight) || 0, box.offsetHeight) + 'px'; const h = box.offsetHeight; if (h !== last) { last = h; document.documentElement.style.setProperty('--gh', h + 'px'); dispatchEvent(new Event('resize')); } }
  let noteT; const note = t => { before = t; clearTimeout(noteT); noteT = setTimeout(() => { before = ''; draw(); }, 12000); draw(); };
  function click(e) {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a; if (e.detail && Date.now() - fresh < 600 && a !== 'hide') return; // a double tap must not answer the next question
    if (b.dataset.g) { guess = +b.dataset.g; if (innerWidth <= 820) box.style.minHeight = ''; draw(); }
    else if (a === 'next') { if (at >= 0 && !done) got.add(at); const n = at < 0 ? 0 : nextUp(); go(n === undefined || (!done && o.steps[n].opt && !o.steps[at].opt) ? o.steps.length : n); } else if (a === 'end') go(o.steps.length); else if (a === 'ext') go(ext()); else if (a === 'see') o.steps[at].show.open(); else if (a === 'back') go(at - 1); else if (a === 'hint') { hint++; draw(); } else if (a === 'hide') { off = true; kept(true); draw(); } else if (a === 'show') { off = false; kept(false); draw(); }
    if ((a === 'next' || a === 'back' || a === 'end' || a === 'ext') && box.getBoundingClientRect().top < 0) scrollTo({ top: 0, behavior: 'auto' }); // the next question is at the top
    if (a === 'next' || a === 'back' || a === 'ext' || b.dataset.g) poll();
    // Never land on Skip: pressing Enter twice would skip the step.
    const f = box.querySelector('.next') || (a === 'hide' ? box.querySelector('button') : box.querySelector('.txt')); if (f && a !== 'hint') { if (f.className === 'txt') f.tabIndex = -1; f.focus({ preventScroll: true }); }
  }
  function poll() {
    const g = document.getElementById('guide'); if (g && g !== box) { box = g; box.setAttribute('aria-label', 'Steps'); box.addEventListener('click', click); new ResizeObserver(size).observe(box); draw(); }
    const S = box && o.state(); if (!S) return;
    // Keep up with the student.
    if (acted && at < 0) go(0);
    // Work that belongs to a later step is ticked off quietly. The strip stays where it is, so it never jumps around.
    o.steps.forEach((x, i) => {
      if (i === at || got.has(i) || !x.fits) return; const m2 = mems[i] = mems[i] || {};
      if (x.fits(S, m2, all)) armed.add(i); if (!armed.has(i)) return;
      if (!done && at >= 0 && i > at && o.steps[at].passed && nextUp() === i) { got.add(at); return go(i); }
      if (x.near) x.near(S, m2, all); if (x.track) x.track(S, m2, all);
      if (x.done(S, m2, all)) { got.add(i); fin.add(i); early[i] = val(x.found, S, m2, all); note(`That's also ${x.opt ? o.steps.length - need > 1 ? `optional extension ${i + 1 - need}` : 'the optional extension' : `step ${i + 1}`}. It's ticked off for when you get there.`); }
    });
    const s = o.steps[at]; if (!s || done) { if (Date.now() - since > 2500 || at < 0) acted = false; return; }
    if (acted && guess === null) shut = true; acted = false;
    spot = s.point ? s.point(S, mem, all) : null; const c2 = s.count ? s.count(S, mem) || '' : '';
    if (c2 !== count) { const had = count; count = c2; const e = box.querySelector('.count'); if (e && c2 && had) e.textContent = c2; else draw(); }
    if (s.done(S, mem, all)) {
      done = true; got.add(at); fin.add(at); since = Date.now(); before = ''; foundText = val(s.found, S, mem, all); const r = s.guess && guess !== null ? s.guess.answer(S, mem, all) : null;
      outcome = r === null ? '' : r === guess ? 'Your guess was right.' : `You guessed "${s.guess.options[guess]}".`; draw();
    } else { const t = s.near ? s.near(S, mem, all) || '' : ''; const d = val(s.do, S, mem, all); const k = s.track ? s.track(S, mem, all).map(([x, on]) => `<li${on ? ' class="on"' : ''}>${on ? '&#10003; ' : ''}${esc(x)}</li>`).join('') : ''; const w = spot ? spot[1] : ''; const c = shut || guess === null && !!(s.guess && s.guess.closed && s.guess.closed(S, mem, all)); if (t !== near || d !== doText || c !== shut || k !== trackText || w !== words || (spot && spot[2]) !== look) {  look = spot && spot[2]; words = w; shut = c; trackText = k; near = t; doText = d; draw(); } }
  }
  // Start over (or Reset) in the title bar puts the steps back to the mission too, and shows them if they were hidden.
  function reset() { all = {}; mems = {}; got.clear(); fin.clear(); armed.clear(); early = {}; before = ''; off = false; kept(false); go(-1); }
  document.addEventListener('click', e => { const b = e.target.closest('header button'); if (b && /^(reset|start over)$/i.test(b.textContent.trim())) reset(); });
  // Using anything in the sim counts as doing something. Looking around, scrolling and the title bar don't.
  for (const type of ['pointerup', 'input', 'keyup']) document.addEventListener(type, e => { const t = e.target; if (t.closest && !t.closest('#guide,header,footer,details,dialog,#jump,.mon') && t.closest('button,input,label,canvas')) acted = true; }, true);
  window.PrismGuide = { go, reset, get at() { return at; }, get got() { return [...got]; }, get done() { return done; }, get spot() { return target(); } };
  // Phones held sideways are too short for these pages.
  const turn = document.createElement('div'); turn.id = 'turn'; turn.innerHTML = '<p><b>Turn your phone upright.</b></p><p>This sim needs the height.</p><button>Keep it sideways</button>'; turn.lastChild.onclick = () => turn.remove(); document.body.append(turn);

  // The arrow. It points at one thing at a time and moves on when the student has done it. Add ?arrows=off to the address to film without it.
  const quiet = /[?&]arrows=off/.test(location.search), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const arrow = document.createElement('div'); arrow.id = 'arrow'; arrow.hidden = true;
  arrow.innerHTML = '<div class="ring"></div><div class="tip"><svg viewBox="0 0 34 40" aria-hidden="true"><path d="M17 38 3 22h8V2h12v20h8z"/></svg><span></span></div>'; document.body.append(arrow);
  const ring = arrow.firstChild, tip = arrow.lastChild, say2 = tip.lastChild;
  const veil = document.createElement('div'); veil.id = 'veil'; document.body.append(veil);
  const jump = document.createElement('button'); jump.id = 'jump'; jump.hidden = true; document.body.append(jump);
  const find = t => [].concat(t).flatMap(x => typeof x === 'string' ? [...document.querySelectorAll(x)] : x ? [x] : []);
  function target() {
    if (off || !box) return null; const s = o.steps[at], b = q => box.querySelector(q);
    if (at < 0) return [b('.next'), 'Start here', 'strip'];
    if (!s) { const a = b('a.b'), S = o.tryit && o.state(), y = S && o.tryit(S); if (y) return y; return a ? [a, 'Go to the next sim', 'strip'] : null; }
    if (done) return [b('.act .b.next') || b('.act a.b'), 'Read this, then go on', 'strip'];
    if (s.guess && guess === null && !shut) return [[...box.querySelectorAll('.pick .b')], 'Guess first', 'guess'];
    return spot;
  }
  let seen = '', bar = null, spotKey = '', pickSide = 'up', slid = '';
  // Covering a button or some words with the arrow's label is worse than covering empty space. Look at what's under each place it could go.
  const cost = (l, t, w, h) => { let n = 0; for (const x of [.04, .27, .5, .73, .96]) for (const y of [.08, .5, .92]) { const e = document.elementFromPoint(l + w * x, t + h * y); if (!e || e === document.body || e === document.documentElement) continue; const c = e.closest('button,input,label,a'); n += c && !c.disabled ? 5 : e.closest('.do,.more') ? 5 : [...e.childNodes].some(k => k.nodeType === 3 && k.data.trim()) ? 4 : /^(canvas|img|svg|path)$/i.test(e.tagName) ? 2.2 : .2; } return n; };

  const stuck = e => { while (e && e.nodeType === 1 && e !== document.body) { if (/sticky|fixed/.test(getComputedStyle(e).position)) return true; e = e.parentElement; } return false; };
  let barH = 0; // a page whose bar is only painted on says how tall it is with --bar
  // A bar stuck to the bottom of the screen can hide the target. Find it, whatever the sim calls it.
  setInterval(() => { bar = null; barH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar')) || 0; for (let e of document.elementsFromPoint(innerWidth / 2, innerHeight - 6)) if (e.id !== 'jump') { while (e && e !== document.body && !/sticky|fixed/.test(getComputedStyle(e).position)) e = e.parentElement; if (e && e !== document.body) { bar = e; } break; } }, 200);
  function aim() {
    requestAnimationFrame(aim); const t = quiet || document.querySelector('dialog[open]') ? null : target(); let u = null;
    if (t) for (const e of find(t[0])) { const q = e.getBoundingClientRect(); if (q.width && q.height) u = u ? { l: Math.min(u.l, q.left), t: Math.min(u.t, q.top), r: Math.max(u.r, q.right), b: Math.max(u.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom }; }
    arrow.hidden = !u; if (!u) { jump.hidden = true; return; }
    const W = document.documentElement.clientWidth, H = innerHeight, kind = t[2] || 'do'; arrow.className = kind + (at < 0 ? ' first' : ''); say2.textContent = t[1];
    const first = find(t[0])[0], floor = stuck(first) ? H : Math.min(H - barH, bar ? bar.getBoundingClientRect().top : H), edge = box.getBoundingClientRect().bottom, mid = (u.t + u.b) / 2, tall = u.b - u.t > (floor - Math.max(0, edge)) * .8;
    // Off the screen, or mostly hidden behind the bar at the bottom.
    const away = mid < 0 ? 'up' : mid > floor - 8 || (!tall && u.b > floor + 8) ? 'down' : '', slide = () => first.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
    jump.hidden = !away; arrow.hidden = !!away;
    if (away) {
      // Something to watch is brought into view by itself. Something to press gets a button, so the page doesn't move under a finger.
      if (kind === 'look' && slid !== t[1]) { slid = t[1]; slide(); }
      jump.className = away; jump.style.bottom = away === 'down' ? H - floor + 12 + 'px' : ''; jump.textContent = (away === 'up' ? '\u2191 ' : '\u2193 ') + t[1]; jump.onclick = slide; return;
    }
    if (kind !== 'look') slid = '';
    u.b = Math.min(u.b, floor - 4);
    const p = 5; ring.style.cssText = `left:${Math.max(3, u.l - p)}px;top:${Math.max(3, u.t - p)}px;width:${Math.min(W - 3, u.r + p) - Math.max(3, u.l - p)}px;height:${Math.min(H - 3, u.b + p) - Math.max(3, u.t - p)}px`;
    if (seen !== t[1]) { seen = t[1]; tip.style.animation = 'none'; void tip.offsetWidth; tip.style.animation = ''; }
    // The words are already the big line at the top. On a phone, a box to watch or a row of guesses doesn't need them twice.
    const small = W < 700, bare = (kind === 'look' && (small || t[3] === 'low') && edge > 60) || (kind === 'guess' && small) || (kind === 'strip' && done); tip.style.visibility = bare ? 'hidden' : ''; if (bare) return;
    const key = [t[1], u.l, u.t, u.r, u.b, W, H, edge].map(x => typeof x === 'number' ? Math.round(x / 6) : x).join();
    const top = kind === 'strip' || kind === 'guess' ? 0 : Math.max(0, edge);
    // The point of the arrow has to land on the thing itself. If no place allows that, only the outline shows.
    const hits = (d, x, y, w, h) => d === 'left' || d === 'right' ? y + h / 2 >= u.t && y + h / 2 <= u.b : d === 'up' || d === 'down' ? x + Math.max(20, Math.min(w - 20, cx - x)) >= u.l - p && x + Math.max(20, Math.min(w - 20, cx - x)) <= u.r + p : u.r - u.l > w && u.b - u.t > h;
    const cx = Math.max(6, (u.l + u.r) / 2), at2 = (d, w, h) => { const x = Math.max(6, Math.min(W - w - 6, cx - w / 2)), y = Math.max(top + 4, Math.min(floor - h - 6, mid - h / 2)); return d === 'up' ? [x, u.t - p - h - 4] : d === 'down' ? [x, u.b + p + 4] : d === 'left' ? [u.l - p - w - 4, y] : d === 'right' ? [u.r + p + 4, y] : d === 'low' ? [x, u.b - h - 10] : [x, u.t + 12]; };
    const face = d => { tip.className = 'tip ' + ({ left: 'a-side', right: 'a-side a-right', low: 'a-in' }[d] || 'a-' + d); };
    if (key !== spotKey) {
      spotKey = key; let least = 1e9; tip.style.visibility = 'hidden';
      for (const d of kind === 'guess' ? ['right'] : ['up', 'down', 'left', 'right', 'low', 'in']) { face(d); const w = tip.offsetWidth, h = tip.offsetHeight, [x, y] = at2(d, w, h); if (x < 4 || x + w > W - 4 || y < top + 2 || y + h > H - 2 || !hits(d, x, y, w, h)) continue; const c = cost(x, y, w, h) + ({ up: 0, down: 1, left: 2, right: 2 }[d] ?? 14) - (d === t[3] ? 99 : 0) + (kind === 'strip' && d === 'left' ? 40 : 0); if (c < least - .01) { least = c; pickSide = d; } }
      if (least === 1e9) pickSide = ''; tip.style.visibility = '';
    }
    if (!pickSide) { tip.style.visibility = 'hidden'; return; }
    face(pickSide); const w = tip.offsetWidth, [x, y] = at2(pickSide, w, tip.offsetHeight); tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.style.setProperty('--ax', Math.max(20, Math.min(w - 20, cx - x)) + 'px');
  }
  requestAnimationFrame(aim);
  poll(); setInterval(poll, 250);
}
