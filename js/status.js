/* Emergency shutdown: HQ sets status.json to {"down": true} and this page shows a "back soon" screen instead.
   Same-site file only: no cookies, no tracking, nothing sent anywhere. */
(function () {
  if (!window.fetch) return;
  fetch('/status.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
    if (!s || s.down !== true) return;
    var show = function () {
      var msg = String(s.message || 'We\'re doing some maintenance and will be back soon.');
      var mail = /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(String(s.email || '')) ? String(s.email) : '';
      document.title = 'Back soon · Synchronicity Solutions';
      document.body.innerHTML = '';
      var w = document.createElement('main');
      w.setAttribute('style', 'min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;font:18px/1.5 system-ui,sans-serif;background:#0b0b0b;color:#f3eee2');
      var h = document.createElement('h1'); h.textContent = 'Back soon'; h.setAttribute('style', 'color:#f0c75e;margin:0 0 12px');
      var p = document.createElement('p'); p.textContent = msg; p.setAttribute('style', 'max-width:520px;margin:0 0 8px');
      w.appendChild(h); w.appendChild(p);
      if (mail) { var q = document.createElement('p'); q.appendChild(document.createTextNode('For anything urgent, email ')); var a = document.createElement('a'); a.href = 'mailto:' + mail; a.textContent = mail; a.setAttribute('style', 'color:#f0c75e'); q.appendChild(a); q.appendChild(document.createTextNode('.')); w.appendChild(q); }
      document.body.appendChild(w);
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }).catch(function () { /* can't check: leave the page as it is */ });
})();
