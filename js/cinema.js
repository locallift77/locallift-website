// Home page opening scenes (css/cinema.css). Works out how far each scene has scrolled and hands it to the CSS.
// Phones, small screens and people who turned on "reduce motion" get the scenes standing still.
(function () {
  var box = document.querySelector('.cx');
  if (!box) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 820px)');
  var scenes = [].slice.call(box.querySelectorAll('.cx-scene')), ticking = false;
  var nav = document.querySelector('nav');
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function still() { return reduce.matches || small.matches; }
  function update() {
    ticking = false;
    if (still()) return;
    var navh = nav ? nav.offsetHeight : 0, vh = innerHeight - navh;
    box.style.setProperty('--navh', navh + 'px');
    scenes.forEach(function (s, i) {
      var r = s.getBoundingClientRect(), run = s.offsetHeight - vh;
      var p = clamp((navh - r.top) / (run || 1));
      var enter = i === 0 ? 1 : clamp((innerHeight - r.top) / (vh * .75));
      var out = clamp((p - .85) / .15);
      s.style.setProperty('--p', p.toFixed(4));
      s.style.setProperty('--p2', clamp(p / .7).toFixed(4));
      s.style.setProperty('--in', enter.toFixed(4));
      s.style.setProperty('--out', out.toFixed(4));
    });
  }
  function mode() {
    box.classList.toggle('cx-still', still());
    update();
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  [reduce, small].forEach(function (m) { m.addEventListener ? m.addEventListener('change', mode) : m.addListener(mode); });
  mode();
})();
