(() => {
// Upgrades belong to later steps. They would change the speed this step is about.
const plain = S => S.ai !== 'big' ? 'Set AI to Big, 40 GB for this step.' : S.memory !== 'normal' || S.math !== 'normal' ? 'Set Memory speed and Math speed to Normal for this step.' : '';
// For the arrow.
const pad = re => [...document.querySelectorAll('#pads button')].find(b => re.test(b.getAttribute('aria-label'))), opt = (f, n) => `#${f} label:nth-of-type(${n})`, ASK = S => S.told ? null : S.asking ? ['#cv', 'Watch where the numbers come from', 'look', 'low'] : ['#go', 'Press Ask to test it'];
const big = S => S.ai !== 'big' ? [opt('ai', 2), 'Set this to the big AI'] : null, slowBoth = S => S.memory !== 'normal' ? [opt('memory', 1), 'Set this back to Normal'] : S.math !== 'normal' ? [opt('math', 1), 'Set this back to Normal'] : null, more = S => S.over ? [pad(/^Empty/), 'Add more memory here'] : null;
Guide({
  mission: 'Get the big AI answering at 20 words a second or more, for as few coins as you can.',
  state: () => window.Sim(),
  steps: [
    { do: 'To pick each word, the AI reads every one of its numbers. The big AI is 40 GB, and this graphics card has room for 24 GB. See what happens.', look: "The blue blocks are the numbers the AI is made of. Watch where the ones that didn't fit have to come from.",
      guess: { ask: 'What will happen?', options: ["It won't answer", 'It answers slowly', 'It answers fast'], answer: S => S.rate > 0 ? S.rate < 6 ? 1 : 2 : 0 },
      point: S => big(S) || slowBoth(S) || (S.over ? ASK(S) : [pad(/Take it off/), 'Take one off']),
        hints: ['The Ask button is at the bottom.'],
      near: S => plain(S) || (!S.over ? 'The whole AI fits already. Take memory off until the card holds 24 GB.' : ''),
      done: S => S.told && !plain(S) && S.over > 0, found: S => `It works, but only ${S.rate} words per second. The leftover ${S.over} GB has to come from the computer's RAM, and that road is slow.` },
    { do: 'Make the whole AI fit on the card.', look: 'Keep the big AI. How much room does it need?',
      fits: S => S.ai === 'big' && !S.over && S.asking,
        point: S => big(S) || slowBoth(S) || more(S) || ASK(S),
        hints: ['Tap an empty space marked + 8 GB.', 'You need room for 40 GB, and each space holds 8.'],
      near: S => plain(S) || (S.told && S.over ? `${S.over} GB still doesn't fit. Add more memory.` : ''),
      done: S => S.told && !plain(S) && !S.over, found: S => `${S.rate} words per second. Now look at the math part. How much of the time is it waiting? (You can't add memory to a real graphics card later, so people have to choose before they buy.)` },
    { do: 'Get to 20 words a second or more. Each upgrade costs 4 coins, so test them one at a time.', look: 'The upgrades are Memory speed and Math speed. Press Ask after each change.',
      guess: { ask: 'Which one will help more?', options: ['Faster math', 'Faster memory', 'Both the same'], answer: (S, m) => m.math > m.memory * 1.1 ? 0 : m.memory > m.math * 1.1 ? 1 : 2 },
      point: (S, m) => { const o = big(S) || more(S); if (o) return o; if (S.memory === 'fast' && S.math === 'fast') return [[opt('memory', 1), opt('math', 1)], 'One at a time. Set one back']; if (S.memory === 'normal' && S.math === 'normal') return m.math && m.memory ? [[opt('memory', 2), opt('math', 2)], 'Turn the better one back on'] : m.math && !m.memory ? [opt('memory', 2), 'Now try this one'] : m.memory && !m.math ? [opt('math', 2), 'Now try this one'] : [[opt('memory', 2), opt('math', 2)], 'Pick one upgrade to try']; if (!S.told) return ASK(S); return m.math && m.memory && S.rate >= 20 && S.price > 9 ? ['#pads button', 'Do you need all of this?'] : slowBoth(S); },
        hints: ['Watch the math part while the AI answers. Is it busy, or is it waiting?', 'Set one of them to 4 times as fast and leave the other on Normal. Press Ask, then swap them.'],
      track: (S, m) => [[`Faster math${m.math ? `: ${m.math}` : ''}`, !!m.math], [`Faster memory${m.memory ? `: ${m.memory}` : ''}`, !!m.memory]],
      near: (S, m) => {
        if (S.told && S.ai === 'big' && !S.over) { if (S.math === 'fast' && S.memory === 'normal') m.math = S.rate; if (S.memory === 'fast' && S.math === 'normal') m.memory = S.rate; }
        return S.ai !== 'big' ? 'Use the big AI for this one.' : S.over ? 'Part of the AI is off the card again. Make it fit first.' : S.math === 'fast' && S.memory === 'fast' ? 'Both upgrades are on. Try just one at a time.' : m.math && m.memory && S.memory === 'fast' && !S.told ? 'Now test this machine.' : m.math && m.memory && !(S.told && S.rate >= 20) ? `Faster math got ${m.math}. Faster memory got ${m.memory}. Which one do you want in your machine?` : m.math && m.memory && S.price > 9 ? `${S.rate} words per second for ${S.price} coins. Is there anything on the card you aren't using?` : m.memory && !m.math ? `Faster memory gets ${m.memory} words per second, so that passes. Would faster math have worked for the same price? Swap them and see.` : m.math && !m.memory ? `Faster math gets ${m.math} words per second. You need 20 or more. What else could you try?` : '';
      },
      done: (S, m) => m.math && m.memory && S.told && S.ai === 'big' && !S.over && S.rate >= 20 && S.price <= 9, found: (S, m) => `Faster math: ${m.math}. Faster memory: ${m.memory}. They cost the same, but the math part was waiting for numbers. Faster memory gets you to 20 for the fewest coins.` },
    { do: "See what both upgrades do together. Coins don't count for this one.", look: 'Watch the math part again, and compare this speed with your best one so far.',
      guess: { ask: 'With fast memory already on, faster math will', options: ['Still not help', 'Help a lot now'], answer: (S, m, all) => S.rate > 30 ? 1 : 0 },
      point: S => big(S) || more(S) || (S.memory !== 'fast' ? [opt('memory', 2), 'Turn this on'] : S.math !== 'fast' ? [opt('math', 2), 'Turn this on too'] : ASK(S)),
        hints: ['Set Memory speed and Math speed to 4 times as fast. Keep all 40 GB on the card.'],
      near: (S, m) => S.ai !== 'big' ? 'Use the big AI for this one.' : S.over ? 'Part of the AI is off the card. Make it fit first.' : (m.was = m.was || S.memory + S.math) !== S.memory + S.math && S.told && (S.memory !== 'fast' || S.math !== 'fast') ? 'Only one upgrade is on. Set both to 4 times as fast.' : '',
      done: S => S.told && S.ai === 'big' && !S.over && S.memory === 'fast' && S.math === 'fast', found: S => `${S.rate} words per second. With only fast memory, the numbers came in quicker than the math part could use them. Faster math fixed that, and now it's waiting for memory again. Fix one wait, and you may find the next one.` },
    { opt: true, do: 'Now switch to the small AI. Build the cheapest machine that still gets 20 words a second or more.', look: 'The small AI is 8 GB. Take off everything it does not need.',
      point: S => S.ai !== 'small' ? [opt('ai', 1), 'Switch to the small AI'] : S.told || S.price > 1 ? [S.memory === 'fast' || S.math === 'fast' ? ['#memory', '#math'] : '#pads button', 'What can you take away?'] : ASK(S),
        hints: ['How much memory does an 8 GB AI need?', 'Does it still need the faster upgrades?'],
      near: S => S.ai !== 'small' ? 'Set AI to Small, 8 GB.' : S.told && S.over ? "It doesn't fit on the card now." : S.told && S.rate < 20 ? `${S.rate} words per second. You need 20.` : S.told && S.price > 1 ? `${S.rate} words per second for ${S.price} coins. Can you spend less?` : '',
      done: S => S.told && S.ai === 'small' && !S.over && S.rate >= 20 && S.price <= 1, found: S => `${S.rate} words per second for ${S.price} coin. There are fewer numbers to read for each word. The catch is that small AIs usually get more answers wrong.` }
  ],
  whatif: "When would you pick a small AI, and when would you pay for the big one? Think of one job for each."
});
// The two speed upgrades belong to step 3. Until then they stay out of the way, unless they're already on.
setInterval(() => { const S = window.Sim(); document.body.classList.toggle('early', document.documentElement.classList.contains('guided') && PrismGuide.at < 2 && S.memory === 'normal' && S.math === 'normal'); }, 100);
})();
