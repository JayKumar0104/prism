// Counts visits to each page, using GoatCounter: https://prism-sims.goatcounter.com
// No cookies. To stop counting, delete this file. The pages work the same without it.
(function () {
  function name() {
    var p = location.pathname.replace(/^\/prism\//, '').replace(/index\.html$/, '').replace(/\/$/, '');
    var w = /[?&]w=([\w,]+)/.exec(location.search);
    return p || (w ? 'home page, link for workshop ' + w[1] : 'home page');
  }
  window.goatcounter = { path: name };
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://prism-sims.goatcounter.com/count');
  document.head.appendChild(s);
})();
