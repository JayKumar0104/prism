const ICO = n => `.ico[aria-label$="${n}"]`, ON = ['.pwr', 'Press Power to turn it on'], BOXES = ['.pnl', 'Watch these two boxes', 'look'];
const NAME = { fish: 'Fish', rocket: 'Rocket', flower: 'Flower' };
let shown = '', cut = false; // the last picture that finished opening, and whether the power went off while one was open
Guide({
  mission: 'Find out what happens to a picture when you open it, and what happens when the power goes off.',
  state: () => { const L = window.__lab; if (!L || !L.state) return null; const s = L.state, open = s.win && s.win.pic, busy = !!s.op; if (s.power === 'on' && open && !busy) { shown = open; cut = true; } else if (s.power === 'on') cut = false; return { power: s.power, on: s.power === 'on', open, busy, cut, boot: busy && s.op.type === 'boot', name: NAME[open || shown] || 'Fish' }; },
  steps: [
    { do: 'Three pictures are saved in storage. Open one, and see where it goes.', look: 'Follow the little colored squares.',
      guess: { ask: 'When you open Fish, the saved picture will', options: ['Move from storage to memory', 'Get copied into memory'], answer: () => 1 },
      point: S => S.power === 'off' ? ON : S.busy ? BOXES : [ICO('Fish'), 'Tap Fish to open it'],
      hints: ['Tap the Fish picture on the screen. Is it still in the storage box after it opens?'],
      done: S => S.on && S.open && !S.busy, found: S => `Storage still has ${S.name}. Memory got a copy, because the processor can reach memory much faster than storage. It used that copy to make the picture on the screen.` },
    { do: 'Close the picture, and see which box changes.', look: 'Look at its squares in memory. Then look at storage.',
      guess: { ask: 'When you close it, which box will change?', options: ['Memory', 'Storage', 'Both'], answer: () => 0 },
      hints: ['The X is at the top corner of the picture. You can also press Close picture at the bottom.'],
      point: S => S.power === 'off' ? ON : S.busy ? BOXES : S.open ? ['.wx', 'Tap the X to close it'] : [ICO('Fish'), 'Open a picture first'],
      done: (S, m) => { if (S.open && !S.busy) m.seen = true; if (!S.on) m.seen = false; return m.seen && S.on && !S.open; }, found: S => `Only memory changed. Nothing is using ${S.name} anymore, so that space can hold something else now. The saved ${S.name} never moved.` },
    { do: 'Turn the computer off while a picture is open, and see what is left.', look: 'When the screen goes dark, check both boxes.',
      guess: { ask: 'With the power off, what will be left?', options: ['Only what is in memory', 'Only what is in storage', 'Both'], answer: () => 1 },
      hints: ['The round Power button is under the big screen.'],
      point: S => S.power === 'off' ? ON : S.busy ? BOXES : S.open ? ['.pwr', 'Press Power to turn it off'] : [ICO('Rocket'), 'Open a picture first'],
      fits: S => !S.on && S.cut, done: S => !S.on && S.cut, near: S => !S.on && !S.cut ? 'The power went off before a picture was open. Turn it back on, open one, and wait until you can see it.' : '', found: 'When the power went off, memory lost everything, because it needs power to hold on to anything. Storage kept all three pictures.' },
    { opt: true, do: 'Get your picture back on the screen.', look: 'Watch what fills memory first when the computer starts.',
      hints: ['The computer has to be on before it can open anything.'],
      point: S => S.power === 'off' ? ON : S.busy ? BOXES : ['.ico', 'Open your picture again'],
      done: S => S.on && S.open && !S.busy, found: 'It came back because it was saved in storage. When the computer started, it copied its own system into memory first. Your picture came after that.' }
  ],
  whatif: "What if you're writing homework and the power goes out before you save? Which box was your homework in? What could you do so you don't lose it next time?",
  next: { href: '../sim_build_a_computer/index.html', text: 'Next sim: Build a Computer' }
});
