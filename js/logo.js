// The moving S rests while it's off screen and carries on from the same spot when it's back.
(function () {
  if (!('IntersectionObserver' in window)) return;
  var o = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('rest', !e.isIntersecting); }); });
  document.querySelectorAll('.sslogo').forEach(function (l) { o.observe(l); });
})();
