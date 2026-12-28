(() => {
  const sec = w => best['picture/' + w], x = (a, b) => { const r = a.seconds / b.seconds; return r > .92 && r < 1.09 ? 'about the same speed' : r <= .92 ? 'slower' : `${r.toFixed(1)} times as fast`; };
  // A race finished, but not the one this step asks for.
  const other = (S, mem, w) => { if (mem.from === undefined) mem.from = S.no; if (S.busy || S.no === mem.from || !S.last || (job === 'picture' && who === w)) return ''; const [j, n] = S.last.split('/'); return j !== 'picture' ? 'That was the chain. Set Job to One big picture for this step.' : n !== w ? `That race used ${n === 'gpu' ? 'the GPU' : n === '1' ? '1 worker' : n + ' workers'}. Set Workers to ${w}, then press Start.` : ''; };
  // For the arrow: get the right job and workers, press Start, then watch.
  const race = (j, w) => !ready ? null : run ? ['.shot', 'Watch the squares', 'look'] : job !== j ? [`#job label:nth-of-type(${j === 'picture' ? 1 : 2})`, j === 'picture' ? 'Set the job to the picture' : 'Switch to the chain'] : who !== w ? [document.querySelector('#who-' + w).parentElement, `Choose ${w} worker${w === '1' ? '' : 's'}`] : ['#go', 'Start the race'];
  Guide({
    mission: 'This computer has two jobs to do. Find out what more workers do for each one.',
    state: () => ready ? { no: runNo, busy: !!run, last: newest } : null,
    steps: [
      { do: 'Time the picture with 1 worker.', look: 'Each square is one small piece of the picture. Watch the clock too.',
        late: true, fits: S => S.busy && job === 'picture' && who === '1',
        point: () => race('picture', '1'),
        hints: ['The Start button is at the bottom. If it is grey, wait a few seconds.'],
        near: (S, mem) => other(S, mem, '1'),
        done: S => !S.busy && S.last === 'picture/1', found: () => `One worker took ${secs(sec(1).seconds)} seconds. A worker is one program, called a thread, that can keep one core of your processor busy.` },
      { do: 'Time the same picture with 4 workers.', look: 'Watch the colored squares. How many are being worked on at once?',
        guess: { ask: 'Four workers will be', options: ['About the same', '2 or 3 times as fast', 'About 4 times as fast'], answer: () => { const r = sec(1) ? sec(1).seconds / sec(4).seconds : 4; return r < 1.4 ? 0 : r < 3.2 ? 1 : 2; } },
        late: true, fits: S => S.busy && job === 'picture' && who === '4',
        point: () => race('picture', '4'),
        hints: ['The Workers buttons are at the bottom, next to Start.'],
        near: (S, mem) => other(S, mem, '4'),
        done: S => !S.busy && S.last === 'picture/4', found: () => sec(1) ? `Four workers were ${x(sec(1), sec(4))}${/same/.test(x(sec(1), sec(4))) ? ' as one' : ''}. The clock says ${secs(sec(4).seconds)} seconds.` : `Four workers took ${secs(sec(4).seconds)} seconds.` },
      { do: 'Time the same picture with 8 workers.', look: "Is it twice as fast as 4? Look at the bars on the finished races.",
        guess: { ask: 'Compared with 4 workers, 8 will be', options: ['A lot faster', 'A little faster', 'No faster'], answer: () => { const r = sec(4) ? sec(4).seconds / sec(8).seconds : 1; return r > 1.6 ? 0 : r > 1.08 ? 1 : 2; } },
        late: true, fits: S => S.busy && job === 'picture' && who === '8',
        point: () => race('picture', '8'),
        hints: ['Change Workers to 8, then press Start.'],
        near: (S, mem) => other(S, mem, '8'),
        done: S => !S.busy && S.last === 'picture/8', found: () => (sec(4) ? `Eight workers were ${x(sec(4), sec(8))}${/slower/.test(x(sec(4), sec(8))) ? ' than' : ' as'} four. ` : '') + (cores ? `This device says it can run ${cores} things at once, and other programs want a turn too.` : 'Other programs on this device want a turn too.') },
      { do: 'Race the other job, a chain of steps, with 1 worker and then with 8.', look: 'A ball swings over some magnets. Each step of its path starts where the last step stopped.',
        guess: { ask: 'With 8 workers, the chain will finish', options: ['A lot sooner', 'At about the same time', 'Much later'], answer: () => { const r = best['chain/1'].seconds / best['chain/8'].seconds; return r > 1.4 ? 0 : r > .7 ? 1 : 2; } },
        late: true, fits: S => S.busy && job === 'chain',
        point: () => race('chain', best['chain/1'] ? '8' : '1'),
        hints: ['Do two races: one with Workers on 1 and one with Workers on 8.', 'Watch the colored strips beside the numbers. How many workers are busy at the same time?'],
        track: () => ['1', '8'].map(n => { const r = best['chain/' + n]; return [`${n} worker${n === '1' ? '' : 's'}${r ? `: ${secs(r.seconds)} s` : ''}`, !!r]; }),
        near: () => { const a = best['chain/1'], b = best['chain/8']; return a && !b ? 'One worker is done. Now run it with 8.' : b && !a ? 'Eight workers are done. Now run it with 1.' : ''; },
        done: S => !S.busy && best['chain/1'] && best['chain/8'], found: () => `1 worker took ${secs(best['chain/1'].seconds)} seconds and 8 took ${secs(best['chain/8'].seconds)}. Only one worker can have the latest answer, so the rest have to wait. Work like this is called sequential: one step after another. The picture was parallel: many pieces at the same time.` },
      { opt: true, do: 'Use your other times to predict how long the picture takes with 2 workers. Then check.', look: 'Is it close to what you wrote down?',
        late: true, fits: S => S.busy && job === 'picture' && who === '2',
        point: () => { const r = race('picture', '2'); return r && /^Choose/.test(r[1]) ? [r[0], 'Write your guess down, then choose 2 workers'] : r; },
        hints: ['How long did 1 worker take? If 2 workers shared the squares evenly, how long would that be?'],
        near: (S, mem) => other(S, mem, '2'),
        done: S => !S.busy && S.last === 'picture/2', found: () => `Two workers took ${secs(sec(2).seconds)} seconds.${sec(1) ? ` Half of your 1 worker time is ${secs(sec(1).seconds / 2)}.` : ''} How close was your prediction?` }
    ],
    whatif: "Ten kids can color ten squares of a poster at the same time. Ten kids can't bake one cake ten times as fast, because the batter has to be mixed before it goes in the oven. Think of one more job of each kind. If the GPU button works here, race the picture on that too."
  });
})();
