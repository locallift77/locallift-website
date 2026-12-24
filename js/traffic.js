/* Our own visit counter. It adds one to a daily total in our own Google account: the page, the link or site someone came from,
   and how long the page was in use. No cookies, no outside analytics company, and no name, IP address or ID is saved.
   A small note in this tab (sessionStorage, gone when the tab closes) stops us counting the same visit twice.
   Devices that have opened our HQ page aren't counted, so the numbers are visitors and not us. */
(function () {
  var HQ = 'https://script.google.com/macros/s/AKfycbyxy96XJXRfvXE3WrWD5ei_wBE7VhmZlfn1mjmvIdEhE7jopmtkarysCGhL_Yuq1f-d/exec';
  if (!/^(www\.)?synchronicitysolutions\.co$/.test(location.hostname) || !window.fetch) return; // never from a copy or a test
  if (navigator.webdriver || /bot|crawl|spider|slurp|preview|headless|lighthouse/i.test(navigator.userAgent)) return;
  try { if (localStorage.getItem('ss_ours')) return; } catch (e) { /* fine */ }

  var KEY = 'ss_visit', path = location.pathname, seen = null, total = 0;
  try { seen = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { /* private mode */ }
  var pages = seen && seen.p instanceof Array ? seen.p : [];
  total = seen && Number(seen.t) || 0;
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ p: pages.slice(0, 40), t: total })); } catch (e) { /* fine */ } }
  function send(o) {
    o.action = 'visit'; o.p = path;
    try { fetch(HQ, { method: 'POST', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(o) }).catch(function () { /* offline: skip it */ }); } catch (e) { /* skip it */ }
  }

  function start() {
    var from = '', link = '', nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    try { from = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch (e) { /* none */ }
    try { var q = new URLSearchParams(location.search); link = (q.get('utm_source') || q.get('src') || '').slice(0, 40); } catch (e) { /* none */ }
    var inside = from === 'synchronicitysolutions.co', first = !seen && !inside, fresh = pages.indexOf(path) < 0;
    var click = !!link && !inside && (!nav.type || nav.type === 'navigate'); // a reload or the back button isn't another click
    if (fresh) pages.push(path);
    save();
    if (first || fresh || click) send({ v: first ? 1 : 0, n: fresh ? 1 : 0, c: click ? 1 : 0, l: link, r: inside ? '' : from });

    // time on the site: only while the page is showing and someone has touched, scrolled or typed in the last minute
    var secs = 0, active = Date.now(), touch = function () { active = Date.now(); };
    ['scroll', 'pointerdown', 'pointermove', 'keydown', 'touchstart'].forEach(function (k) { addEventListener(k, touch, { passive: true }); });
    setInterval(function () { if (!document.hidden && Date.now() - active < 60000 && total < 1800) { secs++; total++; } }, 1000);
    var flush = function () { if (secs < 1) return; var s = secs; secs = 0; save(); send({ s: s }); };
    document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); else touch(); });
    addEventListener('pagehide', flush);
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', start, { once: true }); else start();
})();
