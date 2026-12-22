/* Home page extras. No cookies, no tracking pixels, nothing sent anywhere by this file.
   1. Scroll progress: a thin gold line at the top that fills as you read down the page.
   2. Where a visitor came from: if they arrived from one of our own links with utm_source / utm_medium / utm_campaign
      (for example a Facebook post or an email), it's remembered for this visit only (sessionStorage, gone when the tab closes)
      and added to their demo request and their calendar booking, so we know which posts bring in demos.
   3. Copy buttons next to our email addresses. */
(function () {
  // 1. scroll progress
  var bar = document.createElement('div');
  bar.className = 'fx-progress'; bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  var ticking = false;
  function paint() {
    ticking = false;
    var h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, Math.max(0, scrollY / h)) : 0) + ')';
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }, { passive: true });
  addEventListener('resize', paint); paint();

  // 2. where they came from (our own campaign links only)
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign'], from = {};
  var clean = function (v) { return String(v || '').replace(/[^\w .\-]/g, '').trim().slice(0, 40); };
  try {
    var q = new URLSearchParams(location.search), got = false;
    KEYS.forEach(function (k) { var v = clean(q.get(k)); if (v) { from[k] = v; got = true; } });
    if (got) sessionStorage.setItem('ss_from', JSON.stringify(from));
    else from = JSON.parse(sessionStorage.getItem('ss_from') || '{}') || {};
  } catch (e) { from = {}; }
  var label = KEYS.map(function (k) { return from[k]; }).filter(Boolean).join(' / ');
  window.SS_FROM = label; // read by the demo form on submit
  if (label) {
    document.querySelectorAll('a[href*="calendly.com"]').forEach(function (a) {
      try { var u = new URL(a.href); KEYS.forEach(function (k) { if (from[k]) u.searchParams.set(k, from[k]); }); a.href = u.toString(); } catch (e) { /* leave it */ }
    });
  }

  // 3. copy buttons
  document.querySelectorAll('.js-mail, .js-partner').forEach(function (a) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'fx-copy'; b.textContent = 'Copy';
    b.setAttribute('aria-label', 'Copy email address');
    b.onclick = function () {
      var text = a.textContent.trim(), done = function (ok) {
        b.textContent = ok ? 'Copied' : 'Press Ctrl+C'; b.classList.toggle('ok', ok);
        setTimeout(function () { b.textContent = 'Copy'; b.classList.remove('ok'); }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      else {
        var r = document.createRange(); r.selectNodeContents(a); var s = getSelection(); s.removeAllRanges(); s.addRange(r);
        var ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* no */ } done(ok);
      }
    };
    a.insertAdjacentElement('afterend', b);
  });
})();
