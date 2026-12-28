(() => {
const two = S => /^\S+:8 \S+:8$/.test(S.key) && S.job === 'game' && S.gfx === 'built';
// What to change when a setting or a stick from another step is still in the way.
const setup = S => S.gfx !== 'built' ? 'Graphics is on Graphics card. Set it to Built in for this step.' : S.job !== 'game' ? 'Switch to Fly a game for this step.' : '';
const pair = S => setup(S) || (S.on && S.t > 6 && !two(S) ? /:16/.test(S.key) ? 'The 16 GB stick is still in. Use only the two 8 GB sticks.' : 'Only one stick is in. Put in both 8 GB sticks.' : '');
let slow = null; // the student's own two pairs, slower one first
// A stick in a slot is seen from its edge, so only the thin middle of its button shows.
const thin = e => ({ getBoundingClientRect() { const r = e.getBoundingClientRect(), c = r.x + r.width / 2; return { left: c - 9, right: c + 9, top: r.top, bottom: r.bottom, x: c - 9, y: r.top, width: 18, height: r.height }; }, scrollIntoView: o => e.scrollIntoView(o) });
// For the arrow. Sticks are always in this order: 16 GB, 8 GB, 8 GB.
const stick = i => { const e = document.querySelectorAll('#sticks button')[i]; return / in slot/.test(e.getAttribute('aria-label')) ? thin(e) : e; }, isIn = i => / in slot/.test(document.querySelectorAll('#sticks button')[i].getAttribute('aria-label')), GAME = ['.mon:not([hidden])', 'Watch how it moves', 'look'];
const usual = (S, job) => S.gfx !== 'built' ? ['#gfx label:nth-of-type(1)', 'Set this to Built in'] : S.job !== job ? [`#jobs label:nth-of-type(${{ game: 1, essay: 2, giant: 3 }[job]})`, job === 'essay' ? 'Switch to homework' : job === 'giant' ? 'Switch to Giant world' : 'Set this to Fly a game']  : S.boot ? ['#now', 'Starting up', 'look'] : document.querySelector('.picking') ? ['#names button', 'Now tap a slot'] : null;
const stickGB = () => [16, 8, 8].reduce((n, g, i) => n + (isIn(i) ? g : 0), 0);
const names = key => key.replace(/:\d+/g, '').replace(' ', ' and ');
Guide({
  mission: 'Find out if it matters which slots you use. Then make up a one-sentence rule for where two memory sticks should go. Write it down, or tell somebody.',
  state: () => window.Sim(),
  steps: [
    { do: 'Try the game with the 16 GB stick in any slot.', look: 'Watch the plane. Does it move smoothly, or in little jumps?',
      point: S => usual(S, 'game') || (isIn(1) ? [stick(1), 'Take this one out'] : isIn(2) ? [stick(2), 'Take this one out'] : !isIn(0) ? [stick(0), 'Tap this stick to pick it up'] : S.on ? GAME : ['#power', 'Turn the computer on']),
        hints: ['Drag the stick onto a slot. Or tap the stick, then tap the name of a slot.'],
      near: S => setup(S) || (isIn(1) || isIn(2) ? 'This step uses only the 16 GB stick.' : S.on && S.t > 4 && !/^\S+:16$/.test(S.key) ? 'Use only the 16 GB stick for this one.' : ''),
      done: S => S.on && /^\S+:16$/.test(S.key) && S.job === 'game' && S.gfx === 'built' && S.t > 4, found: S => `The game runs at ${S.fps} frames per second. That's how many new pictures you see each second.` },
    { do: 'Now use the two 8 GB sticks instead. Any two slots will do.', look: 'Compare Before and Now.',
      guess: { ask: 'Still 16 GB in total. The game will be', options: ['Slower', 'The same', 'Faster'], answer: S => S.fps > 22 ? 2 : 1 },
      fits: S => S.on && two(S),
        point: S => usual(S, 'game') || (isIn(0) ? [stick(0), 'Tap this stick to take it out'] : !isIn(1) ? [stick(1), 'Tap this stick to pick it up'] : !isIn(2) ? [stick(2), 'Now pick up the other one'] : S.on ? GAME : ['#power', 'Turn the computer on']),
        hints: ['If a stick is already in a slot, tap it to take it out. The power goes off by itself.'],
      near: pair,
      done: (S, m, all) => { if (S.on && two(S) && S.t > 4) { all.pair = S.key; all.fps = S.fps; return true; } }, found: S => `${S.fps} frames per second with your two sticks in ${names(S.key)}. Remember those two slots.` },
    { do: 'Same two sticks, different slots. Find two slots that give you a different speed.', look: 'Move one stick, press Power on, and compare. Then try another pair.',
      point: (S, m) => usual(S, 'game') || (isIn(0) ? [stick(0), 'Take this one out'] : !isIn(1) || !isIn(2) ? [stick(isIn(1) ? 2 : 1), 'Pick it up, then try a new slot'] : S.on && S.t <= 4 ? GAME : m.t && m.t[S.key] !== undefined ? [[stick(1), stick(2)], 'Take one stick out to move it'] : S.on ? GAME : ['#power', 'Test this pair']),
        hints: ['Look very closely at the board. What do the names of the slots have in common?', 'There are two paths drawn on the board. When is only one of them busy?'],
      track: (S, m, all) => { m.t = m.t || {}; if (all.pair) m.t[all.pair] = all.fps; if (S.on && two(S) && S.t > 4) m.t[S.key] = S.fps; return Object.entries(m.t).map(([k, f]) => [`${names(k)}: ${f}`, true]); },
      show: { text: 'See why in slow motion', open: () => SlowMo(slow) },
      near: (S, m, all) => S.on && two(S) && S.t > 4 && all.fps && S.key !== all.pair && Math.abs(S.fps - all.fps) < 4 ? `${names(S.key)} gives ${S.fps} too. Try another pair.` : pair(S),
      done: (S, m, all) => { if (!all.fps && S.on && two(S) && S.t > 4) { all.pair = S.key; all.fps = S.fps; } return S.on && two(S) && S.t > 4 && Math.abs(S.fps - all.fps) > 4 && (slow = S.fps > all.fps ? [names(all.pair), names(S.key)] : [names(S.key), names(all.pair)], true); },
      found: (S, m, all) => `${names(all.pair)}: ${all.fps}. ${names(S.key)}: ${S.fps}. Same sticks, so it's the slots. What's your rule, in one sentence? Write it down, or tell somebody. Would it work for every pair?` },
    { opt: true, do: (S, m) => m && m.fast && !m.slow ? 'Now type with your slowest slots. Can you tell the difference?' : m && m.slow && !m.fast ? 'Now type with your fastest slots. Can you tell the difference?' : 'Keep your two sticks in, and switch to Write homework.', look: 'Watch how fast the letters show up.',
      guess: { ask: 'With faster slots, typing will feel', options: ['Faster', 'Just the same'], answer: () => 1 },
      point: (S, m) => usual(S, 'essay') || (!isIn(1) || !isIn(2) ? [stick(isIn(1) ? 2 : 1), 'Pick it up, then choose a slot'] : !S.on ? ['#power', 'Turn the computer on'] : S.t <= 5 ? ['.mon:not([hidden])', 'Watch the letters show up', 'look'] : [[stick(1), stick(2)], `Move one stick to get your ${m.fast ? 'slowest' : 'fastest'} pair`]),
        hints: ['Which two pairs of slots did you compare before? Use the one you have not typed with yet.'],
      near: (S, m) => { if (S.on && S.job === 'essay' && S.t > 5) { const both = new Set(S.key.split(' ').map(k => k[0])).size > 1; const k = both ? 'fast' : 'slow'; if (!m[k]) m.now = S.key; m[k] = 1; if (S.key !== m.now && !(m.fast && m.slow)) return `Those slots are like your ${m.fast ? 'fastest' : 'slowest'} pair. Try your ${m.fast ? 'slowest' : 'fastest'} pair from before.`; } return ''; },
      done: (S, m) => m.fast && m.slow, found: 'You can\'t tell them apart. The computer spends nearly all its time waiting for the next key. Better memory only helps a job that needs a lot from memory.' },
    { opt: true, do: (S, m) => m && m.lo && !m.hi ? 'Now try your fastest slots with the graphics card.' : m && m.hi && !m.lo ? 'Now try your slowest slots with the graphics card.' : 'Add a graphics card. Do the slots still matter as much?', look: 'Compare this gap with the gap you found before.',
      guess: { ask: 'With a graphics card, the slots will matter', options: ['Less', 'The same', 'More'], answer: () => 0 },
      point: (S, m) => S.gfx === 'built' ? ['#gfx label:nth-of-type(2)', 'Set this to Graphics card'] : S.job !== 'game' ? ['#jobs label:nth-of-type(1)', 'Set this to Fly a game'] : S.boot ? ['#now', 'Starting up', 'look'] : document.querySelector('.picking') ? ['#names button', 'Now tap a slot'] : isIn(0) ? [stick(0), 'Take this one out'] : !isIn(1) || !isIn(2) ? [stick(isIn(1) ? 2 : 1), 'Pick it up, then choose a slot'] : !S.on ? ['#power', 'Turn the computer on'] : S.t <= 4 ? GAME : [[stick(1), stick(2)], `Move one stick to get your ${m.hi ? 'slowest' : 'fastest'} pair`],
        hints: ['Which two pairs of slots did you compare before? Try both of them again.'],
      near: (S, m) => { if (S.on && S.gfx !== 'built' && S.job === 'game' && S.t > 4 && /^\S+:8 \S+:8$/.test(S.key)) { const k = new Set(S.key.split(' ').map(x => x[0])).size > 1 ? 'hi' : 'lo'; m[k] = S.fps; if (!(m.hi && m.lo)) return `${S.fps} frames per second in these slots. Now try the other pair.`; } return ''; },
      done: (S, m) => m.hi && m.lo, found: (S, m) => `${m.lo} and ${m.hi} frames per second. That's a much smaller gap. A graphics card has its own memory, so the game asks a lot less from your RAM.` },
    { opt: true, do: 'Switch to Giant world. Make it run very slowly, then fix it. You can take sticks out.', look: 'This world needs 14 GB of memory.',
      point: (S, m) => usual(S, 'giant') || (!S.key || (m.slow && S.on && S.fps < 9 && S.t > 3) || (m.slow && !S.on && stickGB() < 14) ? [[0, 1, 2].filter(i => !isIn(i)).map(stick), m.slow ? 'Give it more memory' : 'Put a small stick in'] : !S.on ? ['#power', 'Turn the computer on'] : S.t <= 4 ? GAME : m.slow ? GAME : [[0, 1, 2].filter(isIn).map(stick), 'Take out some memory']),
        hints: ['What happens if the computer has less than 14 GB?', "Try it with just one small stick. Then give it enough room."],
      near: (S, m) => { if (S.on && S.job === 'giant' && S.t > 3 && S.fps < 9) m.slow = S.fps; if (S.gfx !== 'built') return setup(S); return m.slow ? `Only ${m.slow} frames per second. Now fix it.` : ''; },
      done: (S, m) => m.slow && S.on && S.job === 'giant' && S.t > 4 && S.fps > 15, found: S => `When the world didn't fit, part of it had to come from the SSD, and that's slow. Now it all fits, and you get ${S.fps} frames per second.` }
  ],
  whatif: 'What if the computer had only one 8 GB stick? Guess how fast the game will run, then try it. Would you pay for the second stick?'
});
})();
