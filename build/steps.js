(() => {
  // For the arrow. Parts sit on the page in this order.
  const IDS = ['gpu', 'ssd', 'cpu', 'ram1', 'ram2'], KIND = { processor: ['cpu'], memory: ['ram1', 'ram2'], storage: ['ssd'], 'graphics card': ['gpu'] };
  const P = () => window.__lab.state.parts, el = id => document.querySelectorAll('.hit')[IDS.indexOf(id)], loose = () => IDS.filter(k => !P()[k].at), seated = () => IDS.filter(k => P()[k].at);
  const card = word => [...document.querySelectorAll('[data-card] button')].find(b => b.textContent.trim() === word);
  const lights = () => [...document.querySelectorAll('div')].filter(d => !d.children.length && /^(CPU|DRAM|VGA|BOOT)$/.test(d.textContent.trim())).map(d => d.parentElement);
  const LIGHTS = () => [lights()[0], 'Watch the lights', 'look'];
  // Every empty slot this kind of part could go in. They all glow, so nobody is told which one.
  const slots = id => { const D = window.__lab.D, used = IDS.map(k => P()[k].at), all = document.querySelectorAll('.sock'); return Object.keys(D.sockets).map((k, i) => D.sockets[k].acc === D.parts[id].kind && !used.includes(k) ? all[i] : null).filter(Boolean); };
  // What a hand has to do next with the part it's holding, or with one that went in crooked.
  const hand = () => { const st = window.__lab.state, sel = st.selected; if (st.dragging) return ['.brd', 'Drop it where it fits'];
    const bad = IDS.find(k => P()[k].at && P()[k].rest); if (bad) return card('Rotate') ? [card('Rotate'), 'Turn it until it lines up'] : [el(bad), "This isn't lined up. Tap it"];
    return IDS.includes(sel) && !P()[sel].at ? [slots(sel), 'Tap a place that lights up'] : null; };
  const setup = () => IDS.map(k => P()[k].at ? 1 : 0).join('');
  const inn = (L, id) => !!L.state.parts[id].at && !L.state.parts[id].rest;
  Guide({
    mission: "Put all the parts in and press Power. Then take out one kind of part at a time and press Power again. Which kinds can't it start without?",
    state: () => { const L = window.__lab; if (!L || !L.state) return null; const r = L.state.power === 'on' && L.state.result; return { off: L.state.power === 'off', post: L.state.power === 'post', crooked: Object.values(L.state.parts).some(p => p.at && p.rest), ok: r && r.kind === 'ok', stop: r && r.kind === 'fail' ? r.key : '', light: r && r.kind === 'fail' ? { CPU: 'CPU (processor)', DRAM: 'DRAM (memory)', BOOT: 'BOOT (storage)' }[r.key] : '', cpu: inn(L, 'cpu'), ram: ['ram1', 'ram2'].filter(k => inn(L, k)).length, ssd: L.state.parts.ssd.at === 'm2', gpu: L.state.parts.gpu.at === 'x16' }; },
    steps: [
      { do: 'Put all the parts in, then press Power.', look: 'Drag a part to where it fits, or tap the part and then tap the place.',
        fits: () => seated().length > 0,
        point: S => { if (hand()) return hand(); if (S.post) return LIGHTS(); if (loose().length) return [loose().map(el), 'Pick a part to add']; return S.off ? ['.pwr', 'All the parts are in. Press Power'] : LIGHTS(); },
        hints: ["If a part won't go in, tap it and press Rotate. Then look closely at its edges and corners.", 'Tap any part to read what it does and where it goes.'],
        near: S => S.crooked ? "A part is in, but it isn't lined up. Tap it, then press Rotate." : S.stop ? `It stopped at the ${S.light} light, because that part is missing. Add the rest of the parts.` : S.ok && loose().length ? 'It started already! Put the rest of the parts in too.' : '',
        done: S => S.ok && !loose().length, found: 'It started, and every part is in. The four small lights check the processor (CPU), the memory (DRAM), the graphics (VGA) and the storage (BOOT), one at a time.' },
      { do: "Take out one kind of part, press Power, then put it back. Do that for all four kinds.", look: 'The four kinds are processor, memory, storage and graphics card.',
        guess: { ask: 'There are four kinds of part. How many of them does it need to start?', options: ['1', '2', '3', '4'], answer: () => 2 },
        point: (S, mem) => { if (hand()) return hand(); if (S.post) return LIGHTS(); const t = mem.t || {}, st = window.__lab.state;
          const out = Object.keys(KIND).filter(k => KIND[k].every(i => !P()[i].at)), one = out.length === 1 ? out[0] : '';
          if (!loose().length) mem.full = true;
          if (!mem.full || out.length > 1) return [loose().map(el), mem.full ? 'Put these back in' : 'Put every part in first'];
          if (one && !t[one]) return S.off ? ['.pwr', 'Test it. Press Power'] : LIGHTS();
          if (one) return [KIND[one].map(el), 'Put it back in'];
          if (card('Take out') && !t[Object.keys(KIND).find(k => KIND[k].includes(st.selected))]) return [card('Take out'), 'Take it out'];
          if (loose().length) return t.memory ? [loose().map(el), 'Put it back in'] : [seated().filter(k => /ram/.test(k)).map(el), 'Take out this memory too'];
          return ['.brd', "Tap a part you haven't tested"]; },
        hints: ['Tap a part to see a button that takes it out.', 'There are two memory sticks. For that turn, take out both of them.'],
        near: (S, mem) => {
          const t = mem.t = mem.t || {}, out = [!S.cpu && 'processor', !S.ram && 'memory', !S.ssd && 'storage', !S.gpu && 'graphics card'].filter(Boolean);
          if (out.length === 1 && (S.ok || S.stop)) t[out[0]] = S.ok ? 'starts' : 'stops at ' + S.stop;
          if (out.length > 1) return 'More than one kind of part is out. Put the others back.';
          if (S.crooked) return "A part is in, but it isn't lined up. Tap it, then press Rotate.";
          return mem.full && S.ok && S.ram === 1 ? 'One memory stick is still in. Take out both.' : '';
        },
        track: (S, mem) => ['processor', 'memory', 'storage', 'graphics card'].map(k => { const r = mem.t && mem.t[k]; return [`No ${k}${r ? ': ' + r : ''}`, !!r]; }),
        done: (S, mem) => mem.t && Object.keys(mem.t).length === 4, found: "No processor: nothing can follow the instructions. No memory: there's nowhere to put the program that's starting. No storage: there's no program to start. It can skip the graphics card, because this processor can draw simple pictures by itself." },
      { opt: true, do: 'What is the smallest computer that still starts? Use as few parts as you can.', look: 'Take one part out and press Power. If it still starts, leave that part out.',
        point: (S, mem) => { if (hand()) return hand(); if (S.post) return LIGHTS(); const need = { CPU: ['cpu'], DRAM: ['ram1', 'ram2'], BOOT: ['ssd'] }; if (S.stop) { mem.was = setup(); mem.bad = [setup(), need[S.stop]]; }
          if (mem.bad && mem.bad[0] === setup()) return [mem.bad[1].filter(k => !P()[k].at).map(el), 'It needs this. Put it back'];
          if (S.ok) mem.was = setup(); if (S.off && mem.was !== setup()) return ['.pwr', 'Test it. Press Power']; return card('Take out') ? [card('Take out'), 'Take it out'] : ['.brd', 'Tap a part to take out']; },
        hints: ['Does it need both memory sticks?', 'You can take out two parts and it will still start.'],
        near: S => S.ok && S.cpu && (S.ram > 1 || S.gpu) ? `It starts with ${1 + S.ram + 1 + (S.gpu ? 1 : 0)} parts in the board. Can you use fewer?` : '',
        done: (S) => S.ok && S.ram === 1 && !S.gpu, found: 'Three parts in the board: the processor, one memory stick and the storage. Everything else makes it better at some jobs.' }
    ],
    whatif: 'What if someone wants to play big 3D games on this computer? Which parts would you put back, and why?'
  });
})();
