/* Client reviews: only the ones the owners approved in HQ, exactly as the client wrote them, first name and business only.
   HQ writes /reviews.json. Same-site file only: no cookies, no tracking, nothing sent anywhere. Nothing shows until there's at least one. */
(function () {
  var box = document.getElementById('reviews');
  if (!box || !window.fetch) return;
  fetch('/reviews.json?t=' + Math.floor(Date.now() / 300000), { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    var list = (d && Array.isArray(d.reviews) ? d.reviews : []).filter(function (x) { return x && x.text && x.stars >= 1 && x.stars <= 5; });
    if (!list.length) return;
    var css = document.createElement('style');
    css.textContent = '#reviews{margin:0 auto;padding:8px max(4vw,16px) 28px;max-width:1100px}#reviews h2{margin:0 0 6px}' +
      '#reviews .rv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-top:14px}' +
      '#reviews .rv{border:1px solid #2e2716;border-radius:14px;padding:16px;background:#0f0d09;color:#f3eee2}' +
      '#reviews .rv-s{color:#f0c75e;font-size:20px;letter-spacing:2px}#reviews .rv-s i{color:#3d3320;font-style:normal}' +
      '#reviews .rv-t{margin:8px 0;white-space:pre-wrap;line-height:1.55}#reviews .rv-n{color:#b3a98f;font-size:14px}' +
      '#reviews .rv-note{color:#b3a98f;font-size:13px;margin:12px 0 0}';
    document.head.appendChild(css);
    var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    box.appendChild(el('h2', '', 'What our clients say'));
    var grid = el('div', 'rv-grid');
    list.forEach(function (x) {
      var n = Math.round(x.stars), card = el('figure', 'rv');
      card.style.margin = '0';
      var s = el('div', 'rv-s', '★★★★★'.slice(0, n)); s.setAttribute('aria-label', n + ' out of 5 stars');
      if (n < 5) s.appendChild(el('i', '', '★★★★★'.slice(n)));
      card.appendChild(s);
      card.appendChild(el('blockquote', 'rv-t', '“' + String(x.text) + '”')).style.margin = '8px 0';
      card.appendChild(el('figcaption', 'rv-n', '— ' + String(x.name || '') + (x.month ? ' · ' + x.month : '')));
      grid.appendChild(card);
    });
    box.appendChild(grid);
    box.appendChild(el('p', 'rv-note', 'Reviews from our clients, shared with their permission and shown as they wrote them.'));
    box.hidden = false;
  }).catch(function () { /* no reviews file yet: show nothing */ });
})();
