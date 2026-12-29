/* The opening story on the home page. One tap picks who answers, then it plays out: too late, or in seconds with their own
   business name on it. Everything stays on the visitor's screen: nothing they tap or type here is sent or saved. */
(function () {
  var box = document.getElementById('hkPlay'); if (!box) return;
  var card = box.parentNode, dots = card.querySelectorAll('.hk-dots i'), note = document.getElementById('hkNote');
  var still = matchMedia('(prefers-reduced-motion:reduce)').matches, run = 0, name = '';
  var MAIL = 'marquanhelms@synchronicitysolutions.co', BOOK = 'https://calendly.com/thaelorgroup/15min';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function add(e) { e.classList.add('hk-in2'); box.appendChild(e); return e; }
  function step(n) { dots.forEach(function (d, i) { d.classList.toggle('on', i < n); }); }
  function clear() { run++; box.textContent = ''; return run; }
  // plays the lines one after another; stops if they tapped something else
  function play(list) {
    var me = run, at = 0;
    list.forEach(function (x) { at += still ? 0 : x[0]; setTimeout(function () { if (me === run) x[1](); }, at); });
  }
  function time(t, right) { add(el('p', 'hk-t' + (right ? ' r' : ''), t)); }
  function msg(cls, t) { return add(el('p', 'hk-m ' + cls, t)); }
  function ask(q, focus) { var h = add(el('p', 'hk-q', q)); h.tabIndex = -1; if (focus) h.focus({ preventScroll: true }); return h; }
  function btn(parent, text, cls, go) { var b = el('button', cls, text); b.type = 'button'; b.onclick = go; parent.appendChild(b); return b; }
  function customer() { time('9:14 PM · from your website'); msg('them', 'Hi! Do you have anything open this week? And about how much is it?'); }
  function keep() { var r = card.getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * .6) card.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); }

  function late() {
    clear(); step(2); customer(); keep();
    play([
      [900, function () { time('9:31 PM'); msg('them gone', 'They haven\'t heard back, so they write to someone else.'); }],
      [1500, function () { time('7:40 AM · you', true); msg('you', 'Good morning! Yes, we have Thursday open. Want it?'); }],
      [1500, function () { time('7:52 AM'); msg('them', 'Thanks, but I found someone last night.'); }],
      [1100, function () { ask('You did nothing wrong. You were asleep.', true); var o = add(el('div', 'hk-o')); btn(o, 'Rewind to 9:14 PM', 'btn', named); }]
    ]);
  }
  function named() {
    clear(); step(2); customer(); keep();
    var f = add(el('form')); f.noValidate = true; f.style.marginTop = '18px';
    var l = el('label', '', 'What\'s your business called?'); l.htmlFor = 'hkName'; f.appendChild(l);
    var i = el('input'); i.id = 'hkName'; i.maxLength = 40; i.autocomplete = 'organization'; i.placeholder = 'Your business name'; i.value = name; f.appendChild(i);
    var o = el('div', 'hk-o'); f.appendChild(o); var b = btn(o, 'Now watch what happens', 'btn'); b.type = 'submit';
    f.onsubmit = function (e) { e.preventDefault(); name = i.value.replace(/\s+/g, ' ').trim(); i.blur(); fast(); };
  }
  function fast() {
    clear(); step(3); customer(); keep();
    var who = name || 'your business', dotsMsg;
    var c = document.getElementById('c-company'); if (c && name && !c.value) c.value = name; // saves them typing it again in the form below
    play([
      [700, function () { time('9:14 PM · ' + (name || 'Your business'), true); dotsMsg = msg('you hk-type', ''); for (var k = 0; k < 3; k++) dotsMsg.appendChild(el('i')); dotsMsg.setAttribute('aria-hidden', 'true'); }],
      [1300, function () { dotsMsg.remove(); msg('you', 'Hi! Thanks for reaching out' + (name ? ' to ' + name : '') + '. We got your message. What do you need done, and is there a day that works best?'); }],
      [1500, function () { time('9:16 PM'); msg('them', 'Wow, that was quick! Thursday works.'); }],
      [1300, function () { var a = add(el('div', 'hk-al')); a.appendChild(el('i', '', 'S')); var d = el('div'); d.appendChild(el('b', '', 'Waiting on your phone')); d.appendChild(el('span', '', 'New customer · wants Thursday · asked for a price')); a.appendChild(d); }],
      [1300, function () {
        ask('You slept through it. ' + (name ? name + ' didn\'t.' : 'Your business didn\'t.'), true);
        var o = add(el('div', 'hk-o')), m = el('a', 'btn', 'Ask how it would work for me');
        m.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent('How would this work for ' + who.replace(/^your business$/, 'my business') + '?') +
          '&body=' + encodeURIComponent('Hi Marquan,\n\nI tried the example on your website and I\'d like to know more.\n\nMy business: ' + name + '\nWhat I do: \n\nThanks!');
        o.appendChild(m);
        var k = el('a', 'btn ghost', 'See it live in 15 minutes'); k.href = BOOK; k.target = '_blank'; k.rel = 'noopener'; o.appendChild(k);
        add(el('p', 'hk-n', 'Goes to Marquan, the owner: ' + MAIL)).style.textAlign = 'center';
        var n = el('a', 'hk-l', 'What if they call instead?'); n.href = 'receptionist.html'; add(n);
      }]
    ]);
  }
  function start() {
    clear(); step(1); customer();
    ask('Who answers?');
    var o = add(el('div', 'hk-o'));
    btn(o, 'Me, in the morning', 'btn ghost', late);
    btn(o, 'Someone, right now', 'btn', named);
  }
  start(); note.hidden = false;
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { document.documentElement.classList.toggle('hk-on', es[es.length - 1].isIntersecting); }, { rootMargin: '-40% 0px -25% 0px' }).observe(card);
})();
