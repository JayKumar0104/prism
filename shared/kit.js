// PRISM sim kit: small helpers shared by every sim. Plain script, no build step.
const $ = (s, r = document) => r.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Segmented radio control. seg('#where','Label','name',[[value,text],...],startValue,onChange)
function seg(where, legend, name, opts, start, onChange) {
  const f = $(where); f.className = 'seg';
  f.innerHTML = `<legend>${legend}</legend><div class="set">` + opts.map(([v, t]) =>
    `<label><input type="radio" name="${name}" id="${name}-${v}" value="${v}" ${v == start ? 'checked' : ''}><span>${t}</span></label>`).join('') + '</div>';
  f.addEventListener('change', e => onChange(e.target.value));
}
// Dock message: a bold line and one plain line.
function say(bold, plain = '') { $('.say strong').textContent = bold; $('.say span').textContent = plain; }
// Crisp canvas sized to its CSS box; calls draw(w,h) in CSS pixels on resize.
function crisp(cv, draw) {
  const g = cv.getContext('2d');
  const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (!r.width) return; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); g.setTransform(d, 0, 0, d, 0, 0); draw(r.width, r.height); };
  new ResizeObserver(fit).observe(cv); return g;
}
