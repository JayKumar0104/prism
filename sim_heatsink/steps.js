(() => {
  // Which starting shape is on the chip, or 'own' for something drawn by hand.
  const sig = s => s.join(''), known = Object.fromEntries(['block', 'few', 'many'].map(k => [sig(Array.from(HS.presets[k]())), k]));
  for (let n = FINS[0]; n <= FINS[1]; n++) known[sig(Array.from(HS.fins(n, 2)))] = 'fins';
  // Paste or fan left off from another try, or the wrong shape.
  const back = (S, shape, button) => !S.full ? `Turn ${!S.paste && !S.fan ? 'Thermal paste and Fan' : S.paste ? 'Fan' : 'Thermal paste'} back on for this step.` : S.on && shape && S.shape !== shape && S.ready ? `This step needs a different shape. Press ${button}.` : '';
  let was = -1, lastSig = '', name = 'block';
  // For the arrow.
  const btn = t => [...document.querySelectorAll('.shape')].find(b => b.textContent === t), SPEED = ['.meters', 'Wait for the speed to settle', 'look'], tog = (id, n) => `#${id} label:nth-of-type(${n})`;
  const full = S => !S.paste ? [tog('paste', 1), 'Turn the paste back on'] : !S.fan ? [tog('fan', 1), 'Turn the fan back on'] : null, work = S => S.on ? SPEED : ['#go', 'Start the work'];
  const shape = (S, k, t) => full(S) || (S.shape !== k ? [btn(t), `Press ${t}`] : work(S));
  // The fin slider belongs to step 4 and the close-up to step 6. With the steps hidden, the shape buttons show.
  setInterval(() => { const at = document.documentElement.classList.contains('guided') ? PrismGuide.at : -1; document.body.classList.toggle('counting', at === 3 || at === 6); if (at !== was) { was = at; graph(); if (at === 3 && countOf()) nIn.value = countOf(); }; document.body.classList.toggle('closeup', at === 5); }, 100);
  Guide({
    mission: 'A heatsink is metal that carries heat away from a chip. Shape it so the chip runs as close to full speed as you can.',
    state: () => { const s = sig(Array.from(HS.shape(m))); if (s !== lastSig) { lastSig = s; name = known[s] || (m.used ? 'own' : 'bare'); } return { sig: s, on: m.on, ready: m.on && settled, p: Math.round(m.speed * 100), shape: name, paste: m.paste, fan: m.fan, full: m.paste && m.fan, left: Math.round((1 - m.used / HS.BUDGET) * 100), counts, top: bestCount() }; },
    steps: [
      { do: 'See how fast the chip runs under a solid block of metal.', look: 'Watch Chip speed for about 10 seconds.',
        guess: { ask: 'With this block on top, the chip will', options: ['Stay at full speed', 'Slow down'], answer: (S) => S.p > 97 ? 0 : 1 },
        fits: S => S.on && S.full && S.shape === 'block',
        point: S => shape(S, 'block', 'Solid block'),
        hints: ['The button is at the bottom right. On a phone it is under the picture.'],
        near: S => back(S, 'block', 'Solid block'),
        done: S => S.ready && S.shape === 'block' && S.full, found: S => `The chip got too hot, so it slowed itself down to ${S.p}% to stay at the red line. Bright yellow is the hottest.` },
      { do: 'Test a few thick fins, made from the same amount of metal.', look: 'Leave the chip running and watch the speed settle.',
        guess: { ask: 'The chip will run', options: ['Slower', 'The same', 'Faster'], answer: () => 2 },
        fits: S => S.on && S.full && S.shape === 'few',
        point: S => shape(S, 'few', 'A few fins'),
        hints: ['Fins are the thin walls of metal. The button is in the list with Solid block. The chip needs to be working.'],
        near: S => !S.full ? back(S) : '',
        done: (S, mem, all) => { if (S.ready && S.shape === 'few' && S.full) { all.few = S.p; return true; } }, found: S => `${S.p}%. Same metal, new shape. Look at where the moving air can reach now.` },
      { do: 'Test many thin fins. Same amount of metal again.', look: 'Look at the air between the fins.',
        guess: { ask: 'Compared with a few fins, the chip will run', options: ['Slower', 'The same', 'Faster'], answer: (S, mem, all) => S.p < (all.few || 74) - 2 ? 0 : S.p > (all.few || 74) + 2 ? 2 : 1 },
        fits: S => S.on && S.full && S.shape === 'many',
        point: S => shape(S, 'many', 'Many thin fins'),
        hints: ['The little lines are moving air. Shorter lines mean slower air.'],
        near: S => !S.full ? back(S) : '',
        done: S => S.ready && S.shape === 'many' && S.full, found: S => `${S.p}%. There's lots of metal for the air to touch, but look how hard it is for air to move in those tiny gaps.` },
      { do: 'Find the number of fins that lets the chip run fastest.', look: "More fins means smaller gaps. There's only so much metal, so a lot of fins have to be shorter too. Each test puts a dot on the graph.",
        guess: { ask: 'The best number of fins will be', options: ['As few as possible', 'Somewhere in between', 'As many as possible'], answer: () => 1 },
        point: S => full(S) || (S.shape !== 'fins' && S.counts[countOf()] === undefined ? ['#n', 'Slide to pick a number of fins', 'do', 'left'] : !S.on ? work(S) : !S.ready ? ['#graph', 'Wait for the dot to show up', 'look'] : ['#n', S.top && S.counts[S.top - 1] !== undefined && S.counts[S.top + 1] !== undefined ? 'Now try a number far away' : S.p >= 100 ? 'Now test the numbers beside it' : 'Now test a different number', 'do', 'left']),
        hints: ['Test numbers that are far apart first. Between which two dots does the graph go up and then come back down?', 'Test the number just below your best one, and the number just above it.'],
        near: (S, mem) => { if (!S.full) return back(S); if (!S.on) return 'The chip is stopped. Press Start the work.'; const t = S.counts, k = Object.keys(t).map(Number); if (!k.length) return ''; if (S.top && t[S.top - 1] !== undefined && t[S.top + 1] !== undefined) return `${S.top} fins beats the numbers on both sides. Try one far away too, so you can see the whole graph.`; const n = k.reduce((x, y) => t[y] > t[x] ? y : x), lo = k.some(x => x < n), hi = k.some(x => x > n); return t[n] >= 100 && !(k.includes(n - 1) && k.includes(n + 1)) ? `${n} fins gives you full speed! Is that the only number that works? Try the ones beside it.` : k.length < 3 ? '' : `Your best so far is ${n} fins, at ${t[n]}%. ${!hi ? 'Do more fins keep helping?' : !lo ? 'What about fewer fins?' : "How do you know there isn't a better number close by?"}`; },
        done: S => S.full && S.top && S.counts[S.top - 1] !== undefined && S.counts[S.top + 1] !== undefined && Object.keys(S.counts).length >= 4,
        found: S => `${S.top} fins is the best you found, at ${S.counts[S.top]}%. With only a few fins, there isn't much metal for the air to touch. With too many, the gaps get so small that the air slows down, and the fins get shorter, so there's no extra metal to touch.` },
      { do: 'Change the metal by hand. Stay above 74% speed with at least 25% of your metal left over.', look: "Take fins out, make them shorter, bend them, or draw something nobody's tried.",
        fits: S => S.full && S.shape === 'own',
        point: S => full(S) || ((bestCount() ? S.shape !== 'own' && S.shape !== 'fins' : S.shape === 'bare' || S.shape === 'block') || (S.shape === 'fins' && countOf() !== bestCount()) || (S.shape === 'own' && S.ready && S.p < 45) ? bestCount() ? ['#best', 'Load your best fins'] : ['#shapes', 'Pick a shape with fins to start from'] : !S.on ? work(S) : S.shape !== 'own' && tool === 'draw' ? ['#tool label:nth-of-type(2)', 'Pick Erase to cut metal away'] : S.shape === 'own' && !S.ready ? SPEED : ['#view', S.shape !== 'own' ? 'Tap a fin, or drag across the tops' : 'Keep changing your shape']),
        hints: ['Pick Erase. Tap a fin to take it off, or drag across the tops to make them shorter.', 'Which parts stay dark and cool? That metal is hardly carrying any heat.'],
        track: (S, mem) => { mem.t = mem.t || []; if (S.ready && S.full && S.shape === 'own') { const k = `${S.p}% speed, ${S.left}% left`; if (!mem.t.some(x => x[0] === k)) mem.t.push([k, S.p > 74 && S.left >= 25]); } return mem.t.length ? mem.t.slice(-2) : [['Your last two tries show up here', false]]; },
        near: (S, mem) => S.shape !== 'own' ? back(S) : !S.full ? back(S) : !S.ready ? '' : S.p < 45 ? `${S.p}% is far too slow. It's easier to start again from a shape with fins.` : S.p <= 74 ? `${S.p}% is too slow. Try the metal in a different place, or start again from your best fins.` : S.left < 25 ? `${S.p}% is fast enough, but only ${S.left}% of the metal is left over. Save a little more.` : '',
        done: S => S.ready && S.shape === 'own' && S.full && S.p > 74 && S.left >= 25, found: S => `${S.p}% with ${S.left}% of the metal left over. Real designers do this too, because extra metal costs money and makes a heatsink heavier. You can keep going and save even more.` },
      { do: 'Find out what the thermal paste and the fan each do. Turn off one at a time.', look: 'Look at the zoomed-in picture of where the chip meets the heatsink.',
        guess: { ask: 'Which one matters more?', options: ['Thermal paste', 'The fan'], answer: (S, mem) => mem.paste < mem.fan ? 0 : 1 },
        fits: S => S.on && S.paste !== S.fan,
        point: (S, mem) => !S.on ? work(S) : !S.paste && !S.fan ? full(S) : !S.paste ? mem.paste === undefined ? [['.zoom', '.meters'], 'Watch the gaps and the speed', 'look'] : full(S) : !S.fan ? mem.fan === undefined ? SPEED : full(S) : mem.paste === undefined ? [tog('paste', 2), 'Turn the paste off'] : [tog('fan', 2), 'Now turn the fan off'],
        hints: ['Change only one thing at a time, and wait for the speed to stop moving.'],
        track: (S, mem) => [[`Without paste${mem.paste === undefined ? '' : `: ${mem.paste}%`}`, mem.paste !== undefined], [`Without the fan${mem.fan === undefined ? '' : `: ${mem.fan}%`}`, mem.fan !== undefined]],
        near: (S, mem) => { if (mem.sig !== S.sig) { mem.sig = S.sig; delete mem.paste; delete mem.fan; mem.n = 0; } // a test only counts for the shape that's on the chip now
          if (S.ready && !S.paste && S.fan) mem.paste = S.p; if (S.ready && S.paste && !S.fan) mem.fan = S.p; return !S.paste && !S.fan ? 'Both are off. Turn one of them back on, so you test one thing at a time.' : S.on && !S.ready && (!S.paste || !S.fan) ? 'Wait until the speed stops changing.' : mem.paste !== undefined && mem.fan === undefined ? 'Now put the paste back and turn off the fan.' : mem.fan !== undefined && mem.paste === undefined ? 'Now turn the fan on and the paste off.' : ''; },
        done: (S, mem) => mem.sig === S.sig && mem.paste !== undefined && mem.fan !== undefined && (mem.n = (mem.n || 0) + 1) > 5, found: (S, mem) => `Without paste: ${mem.paste}%. Without the fan: ${mem.fan}%. Up close, both surfaces are bumpy, like two mountain ranges. Paste fills the gaps between them, because trapped air carries heat badly. The fan keeps bringing in cool air.` }
    ],
    tryit: S => !S.paste ? [tog('paste', 1), 'Turn the paste on'] : S.fan ? [tog('fan', 2), 'Turn the fan off'] : !S.on ? ['#go', 'Start the work'] : null,
    whatif: "What if there's no fan at all, like in a phone? Turn the paste on and the fan off, and try some different numbers. Does the same number of fins still work best?"
  });
})();
