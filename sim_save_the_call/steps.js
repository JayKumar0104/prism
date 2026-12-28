(() => {
  const MID = ['a1', 'a2', 'b1', 'b2'], ALONE = ['friend', 'home', 'laptop'];
  const SHORT = { a1: 'Left, top', a2: 'Left, bottom', b1: 'Right, top', b2: 'Right, bottom', game: 'Game server', console: 'Console' };
  let was = 0;
  // mem.x counts seconds that something has stayed true
  const hold = (mem, k, yes, dt) => mem[k] = yes ? (mem[k] || 0) + dt : 0;
  // A cable cut earlier breaks the call by itself, so it has to be mended first.
  const mend = S => S.cut.length ? S.cut.length > 1 ? `${S.cut.length} cables are cut. Tap them to mend them first.` : 'A cable is cut. Tap it to mend it first.' : '';
  // For the arrow.
  const LINE = { getBoundingClientRect() { const r = document.querySelector('#net').getBoundingClientRect(), l = r.left + headX() - 14, t = r.top + BOX[1] * H, b = r.top + (BOX[1] + BOX[3]) * H; return { left: l, right: r.left + (BOX[0] + BOX[2]) * W, top: t, bottom: b, width: 9, height: b - t }; }, scrollIntoView(o) { document.querySelector('#c-home').scrollIntoView(o); } }; // the waiting line, which is drawn on the map
  const cab = k => '#c-' + k, CALL = ['.screen', "Watch your friend's picture", 'look'], STOP = ['#dl', 'Stop the download'];
  Guide({
    mission: "Task 1: get the call working while the download is still running. Task 2: stop the download, then find out which cables the call can't live without.",
    state: () => { const dt = Math.max(0, Math.min(1, m.t - was)); was = m.t; return { dt, dl: m.download, big: m.big, first: m.priority, stale: m.stale, cut: Object.keys(m.links).filter(k => !m.links[k].up) }; },
    steps: [
      { task: 'Task 1: save the call', do: "See what a big download does to your video call. It's a game, going to the console in your house.", look: 'Watch the waiting line at your internet provider, then the call. Each square or dot is a packet, a small piece of what is being sent.',
        guess: { ask: 'What will the call do?', options: ['Keep working fine', 'Break up'], answer: () => 1 },
        point: (S, mem) => S.cut.length ? [cab(S.cut[0]), 'Tap to mend this cable'] : S.big ? ['#big', 'Turn this off for now'] : S.first ? ['#first', 'Turn this off for now'] : S.dl ? S.stale > .1 || mem.bad > 0 ? CALL : [LINE, 'Watch the waiting line fill up', 'look'] : ['#dl', 'Start the download'],
        hints: ['Blue squares belong to the call. Orange dots belong to the download. Find the place where they both have to wait.'],
        near: S => mend(S) || (S.big ? 'Turn off Bigger connection for now.' : S.first ? 'Turn off Let the call go first for now.' : ''),
        done: (S, mem) => { mem.bad = (mem.bad || 0) + (S.dl && !S.cut.length && S.stale > .15 ? S.dt : 0); return mem.bad > 5; }, found: 'The call only needs a few packets, but they get stuck behind the download. Some get dropped. Others show up late, and a late one is no use, because that moment of the call has already gone by.' },
      { task: 'Task 1: save the call', do: 'Fix the call without stopping the download.', look: 'You have two buttons to try. Test one at a time, and give each about 15 seconds.',
        point: (S, mem) => S.cut.length ? [cab(S.cut[0]), 'Tap to mend this cable'] : !S.dl ? ['#dl', 'Start the download again'] : S.big && S.first ? [['#big', '#first'], 'Test one at a time. Turn one off'] : !S.big && !S.first ? [['#big', '#first'], 'Choose one to try'] : S.big && mem.b > 14 ? [['#big', '#first'], 'Now test the other one by itself'] : CALL,
        hints: ['Watch the waiting line. Does your fix make it stay short, or does it fill up again?', 'What if the blue squares did not have to wait their turn?'],
        track: (S, mem) => { const c = S.dl && !S.cut.length; if (c && S.big && !S.first) mem.b = (mem.b || 0) + S.dt; if (c && S.first && !S.big) mem.f = (mem.f || 0) + S.dt; return [['Bigger connection, by itself', mem.b > 12], ['Let the call go first, by itself', mem.f > 6]]; },
        near: (S, mem) => mend(S) ? mend(S) : S.dl && S.big && !S.first && hold(mem, 'only', true, S.dt) > 14 ? "It's better. Keep watching the line and the picture, though. Is it really fixed?"  : S.dl && S.big && S.first ? 'Both fixes are on. Turn off Bigger connection. Does the other one work alone?' : !S.dl ? 'The download has to keep running. Press Start a big download.' : '',
        done: (S, mem) => hold(mem, 'ok', S.dl && S.first && !S.big && S.stale < .03 && !S.cut.length, S.dt) > 6, found: 'Now call packets go to the front of the line. The download still runs, and the call hardly has to wait.' },
      { task: 'Task 2: cut the cables', do: 'With the download stopped, cut a cable the call is using, and see if the call survives.', look: 'Tap a cable to cut it. Then watch the blue packets.',
        guess: { ask: 'The call will', options: ['Freeze for good', 'Break up, then come back', 'Not change at all'], answer: () => 1 },
        fits: S => !S.dl && S.cut.length === 1 && MID.includes(S.cut[0]),
        point: (S, mem) => S.dl ? STOP : S.cut.length > 1 || (S.cut.length && (!MID.includes(S.cut[0]) || mem.miss)) ? [cab(S.cut[0]), 'Tap to mend it, then try another'] : S.cut.length ? CALL : [MID.map(cab), 'Tap a cable with blue squares in it'],
        hints: ["Blue squares go past one of the two small routers. Follow one of them through."],
        near: (S, mem) => S.dl ? 'First press Stop the download.' : S.cut.length > 1 ? 'More than one cable is cut. Mend them so only one is cut.' : S.cut.some(k => !MID.includes(k)) ? "Not that one. Tap it again to mend it, and look between your friend's router and your internet provider." : mem.miss ? "No blue packets were using that one, so nothing changed. Tap it to mend it, then try the other side." : '',
        done: (S, mem) => { const c = S.cut.length && S.cut.every(k => MID.includes(k)); if (c && S.stale > .15) mem.hit = true; hold(mem, 'cutFor', c && !mem.hit, S.dt); mem.miss = mem.cutFor > 4; return hold(mem, 'back', mem.hit && c && S.stale < .03, S.dt) > 1.5; }, found: 'The routers noticed and sent the packets the other way around. That took a couple of seconds, and the packets in between were lost.' },
      { task: 'Task 2: cut the cables', do: "Cut other cables, one at a time. Find one the call can't recover from.", look: 'After each cut, count to five and watch. Mend it before you try the next one.',
        fits: S => !S.dl && S.cut.length === 1 && !MID.includes(S.cut[0]),
        point: (S, mem) => { if (mem.from === undefined) mem.from = S.cut[0] || ''; if (!S.cut.length) mem.from = ''; return S.dl ? STOP : S.cut.length > 1 || (S.cut.length && (mem.from === S.cut[0] || (mem.ok && mem.ok[SHORT[S.cut[0]]]))) ? [cab(S.cut[0]), 'Tap to mend this cable'] : S.cut.length ? [['.screen'], 'Count to five. Does it come back?', 'look'] : ['.map', "Tap a cable you haven't tested"]; },
        hints: ["Tap a cut cable to mend it.", 'Look for a place where every blue packet has to go through the same cable.'],
        track: (S, mem) => { const a = mem.ok = mem.ok || {}, k = S.cut.length === 1 && SHORT[S.cut[0]]; mem.k = mem.k === k ? k : (mem.f = 0, k); if (k && !S.dl && hold(mem, 'f', S.stale < .03, S.dt) > 5) a[k] = 1; return [...Object.keys(a).map(x => [`${x}: call is fine`, true]), ...(Object.keys(a).length < 3 ? [['Another cable', false]] : [])]; },
        near: (S, mem) => S.dl ? 'First press Stop the download.' : S.cut.length > 1 ? 'More than one cable is cut. Mend them so only one is cut.' : hold(mem, 'fine', S.cut.length === 1 && S.stale < .03, S.dt) > 5 ? 'The call is fine without that one. Mend it and try another.' : '',
        done: (S, mem) => hold(mem, 'dead', S.cut.length === 1 && ALONE.includes(S.cut[0]) && S.stale > .8, S.dt) > 3, found: "There's no other way around that one, so the call stays frozen until you mend it. There are two more like it. Can you spot them?" }
    ],
    whatif: 'What if you could add one new cable to this map? Copy the map onto paper and draw it where it would help the call most. Then explain which cut it protects against.'
  });
})();
