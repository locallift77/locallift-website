/* Fresh Start Giveaway welcome screen (home page only): fireworks whose sparks spell the new year, then the sign-up button.
   Opens when they scroll to the giveaway part, once per browser (a small note in localStorage; no cookies, nothing sent anywhere) and stops by itself
   when entries close at the end of January 31, 2027. People who ask their device for less motion get a still picture.
   To take it off early, delete the js/event.js line in index.html. */
(function () {
  var ENDS = Date.parse('2027-02-01T00:00:00-05:00'), KEY = 'ss_event_seen';
  if (Date.now() >= ENDS || location.hash.length > 1 || /\/new-year/.test(document.referrer)) return;
  function had(k) { try { return !!window[k].getItem(KEY); } catch (e) { return false; } } // private mode: show it
  if (had('localStorage') || had('sessionStorage')) return;
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;

  var css = document.createElement('style');
  css.textContent =
    '.ev{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:radial-gradient(90% 60% at 50% 100%,#2b210b,transparent 70%),#050505;color:#f3eee2;overflow:hidden auto;opacity:0;transition:opacity .35s}' +
    '.ev.on{opacity:1}.ev::backdrop{background:#050505}.ev canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}' +
    '.ev-in{position:relative;min-height:100%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:64px 22px 36px;font:17px/1.55 Inter,system-ui,sans-serif}' +
    '.ev-yr{width:min(86vw,600px,72vh);aspect-ratio:2.5;margin-bottom:clamp(10px,3vh,30px);font:800 italic clamp(90px,25vw,220px)/1 "Exo 2",sans-serif;color:transparent}' +
    '.ev-in>*:not(.ev-yr){opacity:0;transform:translateY(14px);transition:opacity .6s,transform .6s}.ev.show .ev-in>*{opacity:1;transform:none}' +
    '.ev.show .ev-in h2{transition-delay:.1s}.ev.show .ev-in p{transition-delay:.2s}.ev.show .ev-in .ev-go{transition-delay:.3s}.ev.show .ev-in .ev-no{transition-delay:.45s}' +
    '.ev .ev-tag{margin:0 0 10px;color:#f0c75e;font-weight:700}' +
    '.ev h2{font:800 italic clamp(34px,8.5vw,56px)/1.02 "Exo 2",sans-serif;letter-spacing:-.02em;color:#fff;margin:0 0 16px;outline:0;text-wrap:balance}' +
    '.ev p{margin:0 0 24px;max-width:500px;color:#d8cfb8;text-wrap:pretty}' +
    '.ev .ev-go{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:0 34px;border-radius:999px;background:#f0c75e;color:#1a1205;font-weight:700;font-size:19px;text-decoration:none;box-shadow:0 0 44px rgba(240,199,94,.4)}' +
    '.ev .ev-go:hover{filter:brightness(1.08)}.ev .ev-no{margin-top:14px;min-height:44px;padding:0 14px;border:0;background:none;color:#d8cfb8;font:inherit;text-decoration:underline;text-underline-offset:4px;cursor:pointer}' +
    '.ev .ev-x{position:fixed;z-index:2;top:14px;right:14px;width:46px;height:46px;border-radius:50%;border:1px solid #6b5d3c;background:rgba(5,5,5,.7);color:#f3eee2;font:26px/1 Arial,sans-serif;cursor:pointer}' +
    '.ev a:focus-visible,.ev button:focus-visible{outline:3px solid #fff;outline-offset:3px}' +
    '@media(max-width:480px){.ev .ev-go{width:100%;box-sizing:border-box;padding:0 12px}}@media(max-height:600px){.ev-in{padding:18px 18px 14px;font-size:15px}.ev-yr{width:min(74vw,38vh);margin-bottom:8px}.ev h2{font-size:30px;margin-bottom:8px}.ev .ev-tag{margin-bottom:6px}.ev p{margin-bottom:14px}.ev .ev-go{min-height:48px;font-size:17px}.ev .ev-no{margin-top:4px}}@media(max-height:600px) and (min-width:600px){.ev p{max-width:640px}}' +
    '@media(prefers-reduced-motion:reduce){.ev,.ev-in>*:not(.ev-yr){transition:none!important}}';
  document.head.appendChild(css);

  var d = document.createElement('dialog');
  d.className = 'ev'; d.setAttribute('aria-labelledby', 'ev-h'); d.setAttribute('aria-describedby', 'ev-p');
  d.innerHTML = '<canvas aria-hidden="true"></canvas><button class="ev-x" type="button" aria-label="Close and go to the website">&times;</button>' +
    '<div class="ev-in"><div class="ev-yr" aria-hidden="true"></div><p class="ev-tag">We\'re hosting an event: the Fresh Start Giveaway</p>' +
    '<h2 id="ev-h" tabindex="-1">Start the year with a month on us.</h2>' +
    '<p id="ev-p">Two West Michigan businesses will win our whole system, free for a month. Any kind of business can enter, with no card and no obligation. Enter by January 31.</p>' +
    '<a class="ev-go" href="/new-year.html#apply">Sign up for the giveaway</a><button class="ev-no" type="button">No thanks, take me to the website</button></div>';

  var still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var cv = d.querySelector('canvas'), g = cv.getContext('2d'), yr = d.querySelector('.ev-yr');
  var W, H, dpr, box, dots = [], sparks = [], rockets = [], glows = [], ms = 16, raf = 0, last = 0, t0 = 0, next = 0, formed = false, overflow = '';
  var GOLD = ['#f0c75e', '#ffe6a3', '#e2b85e', '#fff6dc', '#c98f2b'];
  var G = 1500; // how hard rockets slow down on the way up (px/s2)
  var rnd = function (a, b) { return a + Math.random() * (b - a); }, pick = function () { return GOLD[Math.random() * GOLD.length | 0]; };

  // where each spark has to land to spell the year
  function targets() {
    var w = Math.round(box.width), h = Math.round(box.height), o = document.createElement('canvas'), c = o.getContext('2d'), out = [];
    o.width = w; o.height = h;
    c.font = 'italic 800 100px "Exo 2",sans-serif';
    c.font = 'italic 800 ' + Math.floor(100 * Math.min(w * .94 / c.measureText('2027').width, h / 78)) + 'px "Exo 2",sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('2027', w / 2, h / 2);
    var px = c.getImageData(0, 0, w, h).data, step = Math.max(3.4, w / 105);
    for (var y = 0; y < h; y += step) for (var x = 0; x < w; x += step) if (px[((y | 0) * w + (x | 0)) * 4 + 3] > 130) out.push([x, y]);
    return out;
  }
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; box = yr.getBoundingClientRect();
    var t = targets(), old = dots; dots = t.map(function (p, i) {
      var q = old[i] || {}; return { tx: p[0], ty: p[1], x: q.x, y: q.y, vx: q.vx || 0, vy: q.vy || 0, c: q.c || pick(), r: rnd(1.1, 2.1) * Math.max(1, box.width / 420), ph: rnd(0, 6.3), wait: q.wait === undefined ? rnd(.25, .6) : q.wait };
    });
  }
  function launch(x, top, big) { // once the words are up, rockets start above them on a phone so nothing crosses the text
    var from = formed && W < 900 ? box.bottom - 10 : H + 10;
    rockets.push({ x: x, y: from, vy: -Math.sqrt(2 * G * (from - top)), big: big, top: top }); }
  function burst(x, y, big) {
    var m = W < 600 ? .62 : 1, n = Math.round((big ? 170 : 110) * (W < 600 ? .7 : 1) * (ms > 28 ? .5 : 1)), sp = rnd(330, 500) * m * (big ? 1.35 : 1), c = pick(), kind = Math.random();
    for (var i = 0; i < n; i++) { // round shell, ring, or shell with a bright core
      var a = i / n * 6.283 * (kind < .25 ? 1 : 7) + rnd(-.04, .04), v = kind < .25 ? sp : sp * Math.sqrt(rnd(.04, 1)) * (kind > .7 && i % 3 === 0 ? .4 : 1);
      sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(1, 2.1), c: i % 3 ? c : pick(), r: rnd(1.2, 2.4), tail: [] });
    }
    glows.push({ x: x, y: y, r: sp * .5, life: 0 });
  }
  function form(x, y) { // the big one: its sparks become the year
    formed = true;
    dots.forEach(function (p) { var a = rnd(0, 6.283), v = rnd(60, 520); p.x = x; p.y = y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; });
    d.classList.add('show');
  }
  function drawDots(t) {
    var top = yr.getBoundingClientRect(); // follows the page if it scrolls on a small screen
    dots.forEach(function (p) {
      var tw = still ? 1 : .72 + .28 * Math.sin(t * 2.4 + p.ph);
      g.globalAlpha = tw; g.fillStyle = p.c; g.beginPath(); g.arc(still ? top.left + p.tx : p.x, still ? top.top + p.ty : p.y, p.r, 0, 6.283); g.fill();
      p.hx = top.left + p.tx; p.hy = top.top + p.ty;
    });
    g.globalAlpha = 1;
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    ms += (Math.min(100, now - last) - ms) * .05; // average frame time: slower devices get fewer sparks
    var dt = Math.min(.033, (now - last) / 1000 || .016), t = (now - t0) / 1000; last = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    if (t > next) { // busy at first, then calm so the words are easy to read
      next = t + (t < 5 ? rnd(.28, .55) : rnd(1.3, 2.4));
      var edge = Math.random() < .5 ? rnd(.03, .16) : rnd(.84, .97); // beside the words on a wide screen
      launch(W * (W < 900 ? rnd(.06, .94) : t < .9 ? rnd(.08, .92) : edge), W < 900 ? rnd(H * .05, Math.max(H * .08, box.top + box.height * .35)) : H * rnd(.08, .6));
    }
    rockets = rockets.filter(function (r) {
      r.vy += G * dt; r.y += r.vy * dt;
      var len = Math.min(70, -r.vy * .06); g.strokeStyle = '#ffe6a3'; g.globalAlpha = .85; g.lineWidth = r.big ? 3.2 : 1.8;
      g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + Math.max(0, len)); g.stroke(); g.globalAlpha = 1;
      if (r.vy > -40 || r.y <= r.top) { if (r.big) { form(r.x, r.y); burst(r.x, r.y, true); } else burst(r.x, r.y); return false; }
      return true;
    });
    glows = glows.filter(function (o) { // a soft glow in the sky, never a full-screen flash
      o.life += dt; var a = 1 - o.life / .55; if (a <= 0) return false;
      var q = g.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r); q.addColorStop(0, 'rgba(255,214,120,' + .32 * a + ')'); q.addColorStop(1, 'rgba(240,199,94,0)');
      g.fillStyle = q; g.fillRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2); return true;
    });
    var words = formed ? box.bottom + 6 : 1e9; // sparks fade out before they reach the words
    sparks = sparks.filter(function (s) {
      s.life += dt; if (s.life > s.max) return false;
      s.tail.push(s.x, s.y); if (s.tail.length > 14) s.tail.splice(0, 2);
      var k = Math.pow(.16, dt); s.vx *= k; s.vy = s.vy * k + 95 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      var a = 1 - s.life / s.max, out = W >= 900 && (s.x < W * .19 || s.x > W * .81) ? 1 : Math.max(0, Math.min(1, (words - s.y) / 36));
      if (a < .45) a *= rnd(.5, 1.2); // crackle as they die
      g.globalAlpha = Math.min(1, a * 1.25) * out; if (g.globalAlpha < .02) return true;
      g.strokeStyle = s.c; g.lineWidth = s.r; g.beginPath(); g.moveTo(s.tail[0], s.tail[1]);
      for (var i = 2; i < s.tail.length; i += 2) g.lineTo(s.tail[i], s.tail[i + 1]);
      g.lineTo(s.x, s.y); g.stroke(); return true;
    });
    g.globalAlpha = 1;
    if (formed) {
      drawDots(t);
      dots.forEach(function (p) {
        p.wait -= dt;
        if (p.wait > 0) { var k = Math.pow(.05, dt); p.vx *= k; p.vy *= k; }
        else { p.vx += (p.hx - p.x) * 60 * dt; p.vy += (p.hy - p.y) * 60 * dt; var f = Math.pow(.0004, dt); p.vx *= f; p.vy *= f; }
        p.x += p.vx * dt; p.y += p.vy * dt;
      });
    }
    g.globalCompositeOperation = 'source-over';
  }
  function paintStill() { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); drawDots(0); }
  function go() { if (!still && !raf && d.open) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function resize() { size(); if (still) paintStill(); else dots.forEach(function (p) { if (p.x === undefined) { p.x = box.left + p.tx; p.y = box.top + p.ty; } }); }
  function seen() { ['localStorage', 'sessionStorage'].forEach(function (k) { try { window[k].setItem(KEY, '1'); } catch (e) { /* fine */ } }); }

  function open() {
    if (!document.body || d.isConnected || had('localStorage') || had('sessionStorage')) return; // also seen in another tab meanwhile
    document.body.appendChild(d); overflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    d.showModal(); d.querySelector('#ev-h').focus({ preventScroll: true }); seen(); size();
    requestAnimationFrame(function () { d.classList.add('on'); });
    if (still) { d.classList.add('show'); paintStill(); d.addEventListener('scroll', paintStill); }
    else { t0 = performance.now(); next = .15; burst(W * .2, H * .24); burst(W * .82, H * .34); launch(W / 2, box.top + box.height / 2, true); go(); setTimeout(function () { d.classList.add('show'); }, 1400); }
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', vis);
  }
  function vis() { if (document.hidden) stop(); else go(); }
  d.addEventListener('close', function () {
    stop(); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', vis);
    document.documentElement.style.overflow = overflow; d.remove();
  });
  d.querySelector('.ev-x').onclick = d.querySelector('.ev-no').onclick = function () { d.close(); };

  var fonts = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('italic 800 100px "Exo 2"', '2027'), new Promise(function (r) { setTimeout(r, 900); })]) : Promise.resolve();
  // On the home page the opening story comes first; this opens when they scroll down to the giveaway.
  var spot = document.getElementById('hkPlay') && document.getElementById('new-year');
  if (spot && window.IntersectionObserver) {
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); open(); } }, { rootMargin: '0px 0px -45% 0px' });
    io.observe(spot);
  } else fonts.then(open, open);
})();
