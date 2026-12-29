/* Synchronicity Solutions: Business Check-Up chat bubble.
   A business owner chats with our AI assistant about their business. At the end they leave their details, and we
   prepare their numbers and a recommendation for a free call. Talks to our HQ web app (action "checkup").
   Add to a page: <script src="js/checkup.js" async></script>
   Open it full screen: <script>window.SS_CHECKUP_OPEN = true</script> before it. */
(function () {
  var HQ = 'https://script.google.com/macros/s/AKfycbyxy96XJXRfvXE3WrWD5ei_wBE7VhmZlfn1mjmvIdEhE7jopmtkarysCGhL_Yuq1f-d/exec';
  var BOOKING = 'https://calendly.com/thaelorgroup/15min';
  var GOLD = '#e2b85e', INK = '#f3eee2', BG = '#0f0d09', LINE = '#2e2716', SOFT = '#b3a98f';
  var KEY = 'ss_checkup_v1';
  if (window.__ssCheckup) return; window.__ssCheckup = true;

  var st = load() || { sid: rid(), chat: [], ready: false, progress: 0, done: null };
  // Where they came from (?src=fb-ad on our ad links). Just a short label kept with the chat: no cookies, no tracking pixels.
  try { var src = (new URLSearchParams(location.search).get('src') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30); if (src) { st.src = src; save(); } } catch (e) { /* old browser */ }
  var FIRST = 'Hi! I\'m the Synchronicity Solutions assistant (automated). Answer a few questions about your business and we\'ll prepare a free breakdown of your numbers and what we\'d recommend, ready for a call with us. Rough guesses are fine, and you can skip anything.\n\nTo start: what kind of business do you run, and what\'s the biggest headache right now?';

  function rid() { var c = 'abcdefghijklmnopqrstuvwxyz0123456789', s = ''; for (var i = 0; i < 20; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
  function load() { try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.sid && Date.now() - (v.t || 0) < 7 * 864e5 ? v : null; } catch (e) { return null; } }
  function save() { try { st.t = Date.now(); localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ } }
  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function post(body) {
    return fetch(HQ, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }

  var full = !!window.SS_CHECKUP_OPEN;
  var css = document.createElement('style');
  css.textContent = '.ssc *{box-sizing:border-box;font-family:inherit}.ssc-in{width:100%;border:1px solid ' + LINE + ';background:#050505;color:' + INK + ';border-radius:12px;padding:11px 12px;font-size:16px}' +
    '.ssc-in:focus{outline:2px solid ' + GOLD + ';border-color:transparent}.ssc-b{border:0;border-radius:999px;background:' + GOLD + ';color:#1a1205;font-weight:700;padding:11px 18px;font-size:15px;cursor:pointer}' +
    '.ssc-b[disabled]{opacity:.6}.ssc-g{background:transparent;border:1px solid ' + GOLD + ';color:' + GOLD + '}@keyframes sscd{0%,80%,100%{opacity:.25}40%{opacity:1}}';
  document.head.appendChild(css);

  var btn = el('button', 'position:fixed;right:18px;bottom:18px;z-index:9998;border:0;border-radius:999px;background:' + GOLD + ';color:#1a1205;font-weight:800;font-size:15px;padding:14px 18px;box-shadow:0 8px 30px rgba(0,0,0,.45);cursor:pointer;display:flex;align-items:center;gap:9px', null);
  btn.classList.add('cku'); // hidden while the opening story is on screen (css/hook.css)
  var ICON = (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/js\/checkup\.js.*$/, '') : '/') + 'img/syncsense-icon.png';
  function icon(px) { var i = el('img', 'width:' + px + 'px;height:' + px + 'px;border-radius:50%;flex:none;display:block;box-shadow:0 0 10px rgba(226,184,94,.45)'); i.src = ICON; i.alt = ''; return i; }
  btn.style.padding = '7px 18px 7px 7px'; btn.style.background = '#000'; btn.style.color = GOLD; btn.style.border = '1px solid ' + GOLD;
  btn.appendChild(icon(38)); btn.appendChild(el('span', '', 'Free Business Check-Up'));
  btn.setAttribute('aria-label', 'Open the free Business Check-Up chat');
  var box = el('div', 'position:fixed;z-index:9999;background:' + BG + ';color:' + INK + ';border:1px solid ' + LINE + ';display:none;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.6)');
  box.className = 'ssc'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Business Check-Up chat');
  function place() {
    var phone = window.innerWidth < 640;
    box.style.cssText += full || phone ? ';inset:0;width:auto;height:auto;border-radius:0' : ';right:18px;bottom:84px;width:400px;height:min(640px,calc(100vh - 110px));border-radius:18px;inset:auto 18px 84px auto';
  }
  var head = el('div', 'display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid ' + LINE);
  var title = el('div', 'flex:1'); title.appendChild(el('div', 'font-weight:800;color:' + GOLD, 'Business Check-Up'));
  var sub = el('div', 'font-size:12.5px;color:' + SOFT, 'Free · about 5 minutes · automated assistant'); title.appendChild(sub);
  var x = el('button', 'background:none;border:0;color:' + SOFT + ';font-size:24px;cursor:pointer;line-height:1', '×'); x.setAttribute('aria-label', 'Close');
  head.appendChild(icon(34)); head.appendChild(title); head.appendChild(x);
  var bar = el('div', 'height:4px;background:' + LINE); var fill = el('i', 'display:block;height:100%;width:0;background:' + GOLD + ';transition:width .4s'); bar.appendChild(fill);
  var log = el('div', 'flex:1;overflow-y:auto;padding:14px 14px 6px;display:flex;flex-direction:column;gap:10px');
  var foot = el('div', 'padding:10px 12px 12px;border-top:1px solid ' + LINE);
  box.appendChild(head); box.appendChild(bar); box.appendChild(log); box.appendChild(foot);

  function bubble(from, text) {
    var me = from === 'owner';
    var b = el('div', 'max-width:85%;white-space:pre-wrap;padding:10px 13px;border-radius:16px;font-size:15px;line-height:1.45;' +
      (me ? 'align-self:flex-end;background:' + GOLD + ';color:#1a1205;border-bottom-right-radius:5px' : 'align-self:flex-start;background:#1c1810;border:1px solid ' + LINE + ';border-bottom-left-radius:5px'), text);
    log.appendChild(b); log.scrollTop = log.scrollHeight; return b;
  }
  function typing() {
    var t = el('div', 'align-self:flex-start;background:#1c1810;border:1px solid ' + LINE + ';padding:10px 14px;border-radius:16px;letter-spacing:3px');
    for (var i = 0; i < 3; i++) { var d = el('span', 'animation:sscd 1.2s infinite ' + (i * .2) + 's', '•'); t.appendChild(d); }
    log.appendChild(t); log.scrollTop = log.scrollHeight; return t;
  }
  function owners() { return st.chat.filter(function (m) { return m.from === 'owner'; }).length; }

  function notice() {
    var n = el('div', 'align-self:stretch;font-size:12px;line-height:1.45;color:' + SOFT + ';border:1px dashed ' + LINE + ';border-radius:12px;padding:8px 10px');
    n.appendChild(el('span', '', 'Your privacy: we save nothing until you finish and leave your details. Until then this chat stays only in this browser, for up to 7 days, so you can come back to it. '));
    var c = el('a', 'color:' + GOLD + ';cursor:pointer', 'Clear my chat'); c.onclick = clearAll; n.appendChild(c);
    n.appendChild(el('span', '', ' · ')); var pv = el('a', 'color:' + GOLD, 'Privacy'); pv.href = '/privacy.html#checkup'; pv.target = '_blank'; pv.rel = 'noopener'; n.appendChild(pv);
    log.appendChild(n);
  }
  function clearAll() {
    try { localStorage.removeItem(KEY); } catch (e) { /* private mode */ }
    st = { sid: rid(), chat: [], ready: false, progress: 0, done: null }; drawChat();
  }
  function drawChat() {
    log.innerHTML = ''; notice(); bubble('assistant', FIRST);
    st.chat.forEach(function (m) { bubble(m.from, m.text); });
    fill.style.width = Math.max(st.progress, 4) + '%';
    if (st.done) return drawDone();
    if (st.ready) return drawForm();
    drawInput();
  }
  function drawInput() {
    foot.innerHTML = '';
    var row = el('div', 'display:flex;gap:8px;align-items:flex-end');
    var ta = el('textarea'); ta.className = 'ssc-in'; ta.rows = 1; ta.maxLength = 800; ta.placeholder = 'Type your answer…'; ta.style.resize = 'none'; ta.style.maxHeight = '120px';
    ta.oninput = function () { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    var send = el('button', '', 'Send'); send.className = 'ssc-b';
    row.appendChild(ta); row.appendChild(send); foot.appendChild(row);
    var small = el('div', 'display:flex;justify-content:space-between;gap:8px;margin-top:7px;font-size:12px;color:' + SOFT);
    small.appendChild(el('span', '', 'Please don\'t share customer names, card numbers or passwords.'));
    if (owners() >= 3) { var fin = el('a', 'color:' + GOLD + ';cursor:pointer;white-space:nowrap', 'Finish now'); fin.onclick = function () { st.ready = true; save(); drawForm(); }; small.appendChild(fin); }
    foot.appendChild(small);
    var go = function () {
      var text = ta.value.trim(); if (!text) return;
      ta.value = ''; ta.style.height = 'auto'; send.disabled = true; ta.disabled = true;
      bubble('owner', text);
      var prior = st.chat.slice(); st.chat.push({ from: 'owner', text: text }); save();
      var t = typing();
      post({ action: 'checkup', sid: st.sid, chat: [{ from: 'assistant', text: FIRST }].concat(prior), now: text }).then(function (r) {
        t.remove();
        if (!r.ok) { bubble('assistant', r.error || 'Sorry, something went wrong.'); if (r.off) offerCall(); send.disabled = false; ta.disabled = false; return; }
        st.chat.push({ from: 'assistant', text: r.reply }); st.progress = r.progress || st.progress; st.ready = !!r.ready; save();
        bubble('assistant', r.reply); fill.style.width = Math.max(st.progress, 4) + '%';
        if (st.ready) drawForm(); else drawInput();
      }).catch(function () {
        t.remove(); st.chat.pop(); save();
        bubble('assistant', 'Sorry, I couldn\'t reach us just now. Please try again in a moment.');
        send.disabled = false; ta.disabled = false; ta.value = text;
      });
    };
    send.onclick = go;
    ta.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } };
    setTimeout(function () { ta.focus(); }, 60);
  }
  function drawForm() {
    foot.innerHTML = '';
    var f = el('form', 'display:grid;gap:8px'); f.noValidate = true;
    f.appendChild(el('div', 'font-weight:700;color:' + GOLD, 'Where should we send your breakdown?'));
    var mk = function (ph, type, auto) { var i = el('input'); i.className = 'ssc-in'; i.placeholder = ph; i.type = type || 'text'; if (auto) i.autocomplete = auto; i.maxLength = 120; f.appendChild(i); return i; };
    var name = mk('Your name', 'text', 'name'), biz = mk('Business name', 'text', 'organization'), email = mk('Email', 'email', 'email'), phone = mk('Phone (optional)', 'tel', 'tel');
    var hp = el('input', 'position:absolute;left:-9999px;width:1px;height:1px'); hp.tabIndex = -1; hp.autocomplete = 'off'; hp.name = 'website'; f.appendChild(hp);
    var lab = el('label', 'display:flex;gap:8px;align-items:flex-start;font-size:13px;color:' + SOFT);
    var cb = el('input'); cb.type = 'checkbox'; cb.style.marginTop = '3px';
    lab.appendChild(cb); lab.appendChild(el('span', '', 'Synchronicity Solutions can contact me about my Check-Up. We save this chat and these details in our private business records, which only our two founders can open, and use them only to prepare for our call. Check-Ups are deleted after 6 months unless you become a client, or sooner if you ask. See our privacy page.'));
    f.appendChild(lab);
    var err = el('div', 'color:#f87171;font-size:13px;min-height:16px'); f.appendChild(err);
    var row = el('div', 'display:flex;gap:8px');
    var ok = el('button', 'flex:1', 'Get my breakdown'); ok.className = 'ssc-b'; ok.type = 'submit';
    var more = el('button', '', 'Keep chatting'); more.className = 'ssc-b ssc-g'; more.type = 'button';
    more.onclick = function () { st.ready = false; save(); drawInput(); };
    row.appendChild(ok); row.appendChild(more); f.appendChild(row); foot.appendChild(f);
    setTimeout(function () { log.scrollTop = log.scrollHeight; }, 30);
    f.onsubmit = function (e) {
      e.preventDefault(); err.textContent = '';
      if (!biz.value.trim()) { err.textContent = 'Please add your business name.'; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { err.textContent = 'Please add a valid email.'; return; }
      if (!cb.checked) { err.textContent = 'Please tick the box so we can contact you.'; return; }
      ok.disabled = true; ok.textContent = 'Working out your numbers…';
      post({ action: 'checkup', step: 'finish', sid: st.sid, website: hp.value, chat: [{ from: 'assistant', text: FIRST }].concat(st.chat),
        contact: { name: name.value.trim(), business: biz.value.trim(), email: email.value.trim(), phone: phone.value.trim(), consent: true, src: st.src || '' } })
        .then(function (r) {
          if (!r.ok) { err.textContent = r.error || 'Something went wrong.'; ok.disabled = false; ok.textContent = 'Get my breakdown'; return; }
          st.done = { summary: r.summary || '', booking: r.booking || BOOKING }; st.progress = 100; st.chat = []; save(); drawChat(); // the chat is now in our records: this browser keeps only the thank-you
        }).catch(function () { err.textContent = 'Couldn\'t reach us. Please try again.'; ok.disabled = false; ok.textContent = 'Get my breakdown'; });
    };
  }
  function drawDone() {
    fill.style.width = '100%'; foot.innerHTML = '';
    bubble('assistant', 'Thank you! ' + (st.done.summary || '') + '\n\nWe\'ll have your breakdown and recommendation ready for a free 15-minute call. Pick a time that suits you:');
    var a = el('a', 'display:block;text-align:center;text-decoration:none', 'Book my free call'); a.className = 'ssc-b'; a.href = st.done.booking || BOOKING; a.target = '_blank'; a.rel = 'noopener';
    foot.appendChild(a);
    var again = el('a', 'display:block;text-align:center;margin-top:8px;font-size:12.5px;color:' + SOFT + ';cursor:pointer', 'Start a new Check-Up');
    again.onclick = function () { st = { sid: rid(), chat: [], ready: false, progress: 0, done: null }; save(); drawChat(); };
    foot.appendChild(again);
    setTimeout(function () { log.scrollTop = log.scrollHeight; }, 30);
  }
  function offerCall() {
    foot.innerHTML = '';
    var a = el('a', 'display:block;text-align:center;text-decoration:none', 'Book a free call instead'); a.className = 'ssc-b'; a.href = BOOKING; a.target = '_blank'; a.rel = 'noopener'; foot.appendChild(a);
  }

  function open() { place(); box.style.display = 'flex'; btn.style.display = 'none'; if (!log.children.length) drawChat(); }
  function close() { box.style.display = 'none'; btn.style.display = full ? 'none' : ''; if (full) location.href = 'index.html'; }
  btn.onclick = open; x.onclick = close;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.style.display === 'flex' && !full) close(); });
  Array.prototype.forEach.call(document.querySelectorAll('.js-checkup'), function (a) { a.addEventListener('click', function (e) { e.preventDefault(); open(); }); });
  function mount() { document.body.appendChild(btn); document.body.appendChild(box); if (full) open(); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
