// Counts visits to each page, using GoatCounter: https://prism-sims.goatcounter.com
// No cookies. To stop counting, delete this file. The pages work the same without it.
//
// Made for classrooms, where many laptops share one internet connection:
// - each browser tab counts once per page, so refreshing does not add visits
// - GoatCounter takes 4 visits a second from one connection, so a turned-away visit waits and tries again
(function () {
  var page = location.pathname.replace(/^\/prism\//, '').replace(/index\.html$/, '').replace(/\/$/, '');
  var link = /[?&]w=([\w,]+)/.exec(location.search);
  if (!page) page = link ? 'home page, link for workshop ' + link[1] : 'home page';

  var key = 'prism-counted-' + page;
  try { if (sessionStorage.getItem(key)) return; } catch (e) {}

  window.goatcounter = { path: page, no_onload: true };
  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.setAttribute('data-goatcounter', 'https://prism-sims.goatcounter.com/count');
  script.onload = function () {
    if (!window.goatcounter.filter || window.goatcounter.filter()) return;
    var tries = 0;
    (function send() {
      fetch(window.goatcounter.url({ no_session: true }), { keepalive: true }).then(function (answer) {
        if (answer.ok) { try { sessionStorage.setItem(key, '1'); } catch (e) {} }
        else if (answer.status === 429 && ++tries < 8) setTimeout(send, 1000 + Math.random() * 1500 * tries);
      }).catch(function () {});
    })();
  };
  document.head.appendChild(script);
})();
