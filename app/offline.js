/* Lead Inbox: offline mode.
 *
 * While the Lead Inbox is online it hands this page a copy of what the signed-in person can see (their leads, and
 * the price list and quote calculator if they can see prices). The copy is kept on this device only, locked:
 *   - The Lead Inbox sends a key made from the PIN (the PIN itself never comes here). It locks a private key;
 *     the matching public key locks each new copy, so a copy can be saved without the PIN, but only the PIN opens it.
 *   - 10 wrong PINs delete everything. "Sign out on this device" deletes everything.
 * With no signal, this page shows the copy: look up leads, call, text, add notes, mark booked / lost / done,
 * build quotes, add leads. Each change waits here (locked the same way) and goes to the Lead Inbox, which saves it
 * to the owner's sheet, as soon as the app is back online. Nothing is ever sent to us.
 */
(function () {
  'use strict';
  var K = '', FRAME = null, SRC = null, SRC_ORIGIN = '', LIVE = false, PRIV = null, SNAP = null, PENDING = [], SENDING = false, CALC = null, PV = '';
  var PRE = 'leadinbox_off_', MAX_TRIES = 10, KEYING = null, LATE = null;
  var subtle = window.crypto && window.crypto.subtle;
  var te = window.TextEncoder ? new TextEncoder() : null, td = window.TextDecoder ? new TextDecoder() : null;
  var RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
  var S = { view: 'list', q: '', f: 'todo', sel: '', job: null, jobLead: '', notes: {}, add: null, flash: '' };

  // ---------- storage (this device only) ----------
  function get(n) { try { return localStorage.getItem(PRE + n + ':' + K); } catch (e) { return null; } }
  function put(n, v) { try { if (v === null) localStorage.removeItem(PRE + n + ':' + K); else localStorage.setItem(PRE + n + ':' + K, v); return true; } catch (e) { return false; } }
  function json(n) { try { return JSON.parse(get(n) || 'null'); } catch (e) { return null; } }
  function queue() { return json('queue') || []; }
  function wipe() { ['keys', 'snap', 'queue', 'tries', 'draft'].forEach(function (n) { put(n, null); }); PRIV = null; SNAP = null; PENDING = []; S.job = null; S.notes = {}; S.add = null; state(); }

  // ---------- autosave: a half-built quote, note or new lead is kept (locked) until it's saved ----------
  var DRAFT_DAYS = 7, draftT = null;
  function draftNow() {
    clearTimeout(draftT); draftT = null;
    if (!SNAP) return;
    var notes = {}; Object.keys(S.notes).forEach(function (id) { if (S.notes[id]) notes[id] = S.notes[id]; });
    var d = { at: Date.now(), view: S.view, sel: S.sel, job: S.job, jobLead: S.jobLead, notes: notes, add: S.add };
    if (!S.job && !Object.keys(notes).length && !S.add) { put('draft', null); return; }
    seal(d).then(function (box) { put('draft', JSON.stringify(box)); }, function () { /* not locked: not kept */ });
  }
  function draft() { if (!draftT) draftT = setTimeout(draftNow, 300); }
  function restoreDraft(d) {
    if (!d || !(Date.now() - d.at < DRAFT_DAYS * 864e5)) { put('draft', null); return; }
    S.notes = d.notes || {}; S.add = d.add || null;
    if (d.job && lead(d.jobLead)) { S.job = d.job; S.jobLead = d.jobLead; }
    if ((d.view === 'quote' && S.job) || d.view === 'add' || (d.view === 'lead' && lead(d.sel))) { S.view = d.view; S.sel = d.view === 'quote' ? S.jobLead : d.sel; S.flash = '↩️ Picked up where you left off.'; }
  }

  // ---------- locking ----------
  function b64(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function unb64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function pinBits(pin) {
    return subtle.importKey('raw', te.encode(String(pin)), 'PBKDF2', false, ['deriveBits'])
      .then(function (km) { return subtle.deriveBits({ name: 'PBKDF2', salt: te.encode('leadinbox-offline|' + K), iterations: 150000, hash: 'SHA-256' }, km, 256); });
  }
  function pinKey(bits) { return subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']); }
  function unlock(bits, keys) {
    return pinKey(bits).then(function (k) { return subtle.decrypt({ name: 'AES-GCM', iv: unb64(keys.iv) }, k, unb64(keys.priv)); })
      .then(function (pk) { return subtle.importKey('pkcs8', pk, RSA, false, ['decrypt']); });
  }
  /** At PIN sign-in. Same PIN as before: keep what's here. New PIN or another person: start a fresh copy. */
  function setKeys(bitsB64) {
    // A slow phone can still be making the key when the first copy arrives: that copy waits for it (saveSnap).
    KEYING = setKeysNow(bitsB64).then(function () { KEYING = null; if (LATE) { var s = LATE; LATE = null; saveSnap(s); } });
    return KEYING;
  }
  function setKeysNow(bitsB64) {
    var bits = unb64(bitsB64), old = json('keys');
    return (old ? unlock(bits, old).then(function (p) { PRIV = p; return true; }, function () { return false; }) : Promise.resolve(false)).then(function (same) {
      if (same) { put('tries', null); return; }
      return subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']).then(function (kp) {
        return Promise.all([subtle.exportKey('spki', kp.publicKey), subtle.exportKey('pkcs8', kp.privateKey), pinKey(bits)]).then(function (r) {
          var iv = crypto.getRandomValues(new Uint8Array(12));
          return subtle.encrypt({ name: 'AES-GCM', iv: iv }, r[2], r[1]).then(function (ct) {
            wipe();
            put('keys', JSON.stringify({ pub: b64(r[0]), iv: b64(iv), priv: b64(ct) }));
            return subtle.importKey('pkcs8', r[1], RSA, false, ['decrypt']).then(function (p) { PRIV = p; });
          });
        });
      });
    }).then(state, function () { /* this browser can't lock: offline mode stays off */ });
  }
  function seal(obj) {
    var keys = json('keys');
    if (!keys) return Promise.reject(new Error('Offline mode isn\'t on.'));
    return Promise.all([subtle.importKey('spki', unb64(keys.pub), RSA, false, ['encrypt']), subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt'])]).then(function (r) {
      var iv = crypto.getRandomValues(new Uint8Array(12));
      return Promise.all([subtle.encrypt({ name: 'AES-GCM', iv: iv }, r[1], te.encode(JSON.stringify(obj))), subtle.exportKey('raw', r[1])]).then(function (x) {
        return subtle.encrypt({ name: 'RSA-OAEP' }, r[0], x[1]).then(function (ek) { return { ek: b64(ek), iv: b64(iv), ct: b64(x[0]) }; });
      });
    });
  }
  function openBox(box) {
    return subtle.decrypt({ name: 'RSA-OAEP' }, PRIV, unb64(box.ek))
      .then(function (raw) { return subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']); })
      .then(function (k) { return subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, k, unb64(box.ct)); })
      .then(function (b) { return JSON.parse(td.decode(b)); });
  }

  // ---------- talking to the Lead Inbox inside the app ----------
  function ours(src) {
    for (var w = src, i = 0; w && i < 6; i++) { if (w === FRAME.contentWindow) return true; if (w === w.parent) break; w = w.parent; }
    return false;
  }
  function tell(msg) { if (SRC) try { SRC.postMessage(msg, SRC_ORIGIN); } catch (e) { /* gone */ } }
  function state() {
    var snap = json('snap');
    tell({ type: 'leadinbox-offline-state', k: K, ready: !!(json('keys') && snap), pending: queue().length, at: snap ? snap.at : 0 });
    bar();
  }
  function saveSnap(snap) {
    if (KEYING) { LATE = snap; return; }
    if (!json('keys')) { state(); return; }
    var go = function (s) { return seal(s).then(function (box) { return put('snap', JSON.stringify({ at: s.at, who: s.me && s.me.name || '', box: box })); }); };
    go(snap).then(function (ok) { if (!ok) { snap.leads = snap.leads.slice(0, 120); return go(snap); } return true; }).then(state, function () { state(); });
  }
  /** Send what was done offline. Needs it unlocked (the PIN, once). */
  function flush() {
    var q = queue();
    if (!q.length || SENDING || !SRC || !LIVE) { bar(); return; }
    if (!PRIV) { bar(); return; }
    SENDING = true;
    Promise.all(q.map(function (x) { return openBox(x.box).catch(function () { return null; }); })).then(function (list) {
      var changes = list.filter(Boolean);
      if (!changes.length) { put('queue', null); SENDING = false; state(); return; }
      tell({ type: 'leadinbox-sync', k: K, changes: changes });
      setTimeout(function () { SENDING = false; }, 60000); // no answer: try again on the next refresh
    });
  }
  function synced(results) {
    var done = {}; (results || []).forEach(function (r) { if (r && r.id) done[r.id] = 1; });
    put('queue', JSON.stringify(queue().filter(function (x) { return !done[x.id]; })));
    PENDING = PENDING.filter(function (c) { return !done[c.id]; });
    SENDING = false; state();
  }
  function onMessage(e) {
    if (!/^https:\/\/[\w.-]+\.googleusercontent\.com$/.test(e.origin) && e.origin !== 'https://script.google.com') return;
    if (!FRAME || !ours(e.source)) return;
    var d = e.data || {};
    if (d.k !== K || !subtle || !te) return;
    SRC = e.source; SRC_ORIGIN = e.origin;
    if (d.type === 'leadinbox-offline-key' && typeof d.bits === 'string') setKeys(d.bits).then(flush);
    if (d.type === 'leadinbox-offline' && d.snap && Array.isArray(d.snap.leads)) { LIVE = true; saveSnap(d.snap); flush(); }
    if (d.type === 'leadinbox-offline-wipe') { wipe(); close(); }
    if (d.type === 'leadinbox-synced') synced(d.results);
  }

  // ---------- the bar at the top of the app ----------
  function el(id) { return document.getElementById(id); }
  function esc(v) { return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bar(force) {
    var b = el('offBar'); if (!b) return;
    var snap = json('snap'), q = queue().length, h = '';
    if (q && !PRIV && navigator.onLine) h = '<div><b>' + q + ' change' + (q > 1 ? 's' : '') + ' made offline</b><br><span class="muted">Enter your password (or PIN) to send ' + (q > 1 ? 'them' : 'it') + '.</span></div><input id="offBarPin" class="opin" type="password" autocomplete="current-password" maxlength="128" placeholder="Password or PIN" aria-label="Password or PIN"><button class="btn" id="offBarGo">Send</button>';
    else if (snap && (force || !navigator.onLine) && el('off').classList.contains('hide')) h = '<div><b>📴 No connection?</b><br><span class="muted">Your leads from ' + esc(ago(snap.at)) + ' are on this device.</span></div><button class="btn" id="offBarOpen">Open offline</button>';
    b.innerHTML = h; b.classList.toggle('hide', !h);
    if (el('offBarOpen')) el('offBarOpen').onclick = openOffline;
    if (el('offBarGo')) el('offBarGo').onclick = function () {
      var p = el('offBarPin').value; // a password or an older PIN, exactly as typed
      tryPin(p).then(function () { flush(); }, function (er) { el('offBarPin').value = ''; alert(er.message); });
    };
  }
  function ago(ms) { var m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' day' + (m >= 2880 ? 's' : '') + ' ago'; }

  // ---------- PIN ----------
  function tryPin(pin) {
    var keys = json('keys');
    if (!keys) return Promise.reject(new Error('Offline mode isn\'t on for this device.'));
    if (String(pin).length < 4) return Promise.reject(new Error('Enter your password (or PIN).'));
    return pinBits(pin).then(function (bits) { return unlock(bits, keys); }).then(function (p) { PRIV = p; put('tries', null); }, function () {
      var n = (Number(get('tries')) || 0) + 1;
      if (n >= MAX_TRIES) { wipe(); throw new Error('Too many wrong tries. The offline copy on this device was deleted. Your leads are safe in your lead sheet.'); }
      put('tries', String(n));
      throw new Error('That isn\'t right. ' + (MAX_TRIES - n) + ' tries left before the offline copy is deleted.');
    });
  }
  function loadCopy() {
    var snap = json('snap');
    if (!snap) return Promise.reject(new Error('No offline copy on this device yet.'));
    return Promise.all([openBox(snap.box), Promise.all(queue().map(function (x) { return openBox(x.box).catch(function () { return null; }); }))]).then(function (r) {
      SNAP = r[0]; PENDING = r[1].filter(Boolean);
      PENDING.forEach(applyLocal);
      S.view = 'list';
      var Q = SNAP.pack && SNAP.pack.quotes;
      CALC = null;
      if (Q && Q.code && can('money')) {
        try {
          PV = Q.perVisit || '';
          CALC = new Function('trade_', 'getPricing_', 'getSettings_', Q.code + '\nreturn { calc: quoteCalc_, money: quoteMoney_, unit: quoteUnitText_ };')(
            function () { return { perVisit: PV }; }, function () { return Q.pricing; }, function () { return Q.settings; });
        } catch (e) { CALC = null; }
      }
      var db = json('draft');
      return db ? openBox(db).then(restoreDraft, function () { put('draft', null); }) : null;
    });
  }

  // ---------- what was changed offline ----------
  var CALLS = { talked: '📞 Called and talked', voicemail: '📞 Called, left a voicemail', noanswer: '📞 Called, no answer', texted: '💬 Sent a text' };
  function me() { return (SNAP && SNAP.me) || { owner: false, perms: {} }; }
  function can(p) { var m = me(); return !!(m.owner || (m.perms && m.perms[p])); }
  function lead(id) { return (SNAP.leads || []).filter(function (l) { return l.id === id; })[0]; }
  function rid() { var a = crypto.getRandomValues(new Uint8Array(9)); return 'off-' + Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function stamp(at) { return new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  function applyLocal(c) {
    if (c.type === 'add') {
      var f = c.form || {};
      SNAP.leads.unshift({ id: c.tmp, name: f.name, phone: f.phone || '', tel: String(f.phone || '').replace(/[^\d+]/g, ''), email: f.email || '', status: 'Ready to book',
        source: 'Added offline', created: c.at, service: f.service || '', message: '', details: [], notes: f.note ? '(offline) 📝 ' + f.note : '', quote: '', offline: true });
      return;
    }
    var l = lead(c.lead); if (!l) return;
    var add = function (t) { l.notes = (l.notes ? l.notes + '\n' : '') + stamp(c.at) + ' (offline) · ' + t; };
    if (c.type === 'note') add('📝 ' + c.text);
    if (c.type === 'call') add(CALLS[c.val] || 'Call');
    if (c.type === 'status') { if (c.val === 'lost') l.status = 'Lost'; else { l.status = 'Booked'; if (c.val === 'done') l.jobDone = c.at; } add(c.val === 'done' ? '🏁 Job done' : c.val === 'lost' ? '❌ Lost' : '✅ Booked'); }
    if (c.type === 'quote') { l.quote = c.total; add('🧾 Quote built: ' + money(c.total)); }
  }
  function change(c) {
    c.id = rid(); c.at = Date.now();
    return seal(c).then(function (box) {
      var q = queue(); q.push({ id: c.id, box: box });
      if (!put('queue', JSON.stringify(q))) throw new Error('This device is out of space. Free some up and try again.');
      PENDING.push(c); applyLocal(c);
      if (c.type === 'note') delete S.notes[c.lead];
      if (c.type === 'quote') { S.job = null; S.jobLead = ''; }
      if (c.type === 'add') S.add = null;
      draftNow(); state(); render();
      if (navigator.onLine && LIVE) flush();
    }).catch(function (e) { alert(e.message); });
  }
  function money(n) { n = Number(n) || 0; return (n < 0 ? '-' : '') + '$' + Math.abs(n).toFixed(2).replace(/\.00$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  // ---------- the offline screens ----------
  function openOffline() {
    var o = el('off'); o.classList.remove('hide'); el('offBar').classList.add('hide');
    if (PRIV && SNAP) { S.view = 'list'; render(); return; }
    var snap = json('snap');
    o.innerHTML = '<div class="ocenter"><div class="ocard"><div style="font-size:40px">📴</div><h1>' + esc(snap && snap.who ? 'Hi ' + snap.who : 'Offline') + '</h1>' +
      '<p class="muted">Your leads from ' + esc(snap ? ago(snap.at) : '') + '. Enter your password (or PIN) to open them.</p>' +
      '<input id="oPin" class="opin big" type="password" autocomplete="current-password" maxlength="128" placeholder="Password or PIN" aria-label="Password or PIN"><div class="oerr" id="oErr"></div>' +
      '<button class="btn wide" id="oGo">Open</button><button class="obtn wide" id="oLive">Back to the live inbox</button></div></div>';
    var go = function () {
      var b = el('oGo'); b.disabled = true; b.textContent = 'Opening…';
      tryPin(el('oPin').value).then(loadCopy).then(function () { render(); window.scrollTo(0, 0); }, function (er) {
        b.disabled = false; b.textContent = 'Open'; el('oPin').value = ''; el('oErr').textContent = er.message;
        if (!json('snap')) setTimeout(close, 2500);
      });
    };
    el('oGo').onclick = go; el('oPin').onkeydown = function (e) { if (e.key === 'Enter') go(); };
    el('oLive').onclick = function () { close(); FRAME.src = FRAME.src; };
    setTimeout(function () { if (el('oPin')) el('oPin').focus(); }, 60);
  }
  function close() { var o = el('off'); if (o) { o.classList.add('hide'); o.innerHTML = ''; } bar(); }
  function stageOf(l) { return l.jobDone ? 'done' : l.status === 'Lost' ? 'lost' : l.status === 'Booked' ? 'booked' : 'todo'; }
  function render() {
    var o = el('off'); if (!o || o.classList.contains('hide') || !SNAP) return;
    if (S.view === 'lead') return renderLead();
    if (S.view === 'quote') return renderQuote();
    if (S.view === 'add') return renderAdd();
    var q = S.q.toLowerCase(), all = SNAP.leads || [];
    var shown = all.filter(function (l) { return (S.f === 'all' || stageOf(l) === S.f) && (!q || (l.name + ' ' + l.phone + ' ' + l.service + ' ' + l.message).toLowerCase().indexOf(q) !== -1); });
    var chips = [['todo', 'To do'], ['booked', 'Booked'], ['done', 'Done'], ['all', 'All']];
    o.innerHTML = head('') +
      '<div class="owrap"><input id="oQ" class="oin" type="search" placeholder="🔎 Search name, phone, job…" value="' + esc(S.q) + '">' +
      '<div class="ochips">' + chips.map(function (c) { var n = all.filter(function (l) { return c[0] === 'all' || stageOf(l) === c[0]; }).length; return '<button class="ochip' + (S.f === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + c[1] + ' ' + n + '</button>'; }).join('') + '</div>' +
      (shown.length ? shown.map(function (l) {
        return '<button class="olead" data-id="' + esc(l.id) + '"><b>' + esc(l.name) + '</b>' + (l.offline ? ' <span class="opill">added offline</span>' : '') +
          '<span class="muted">' + esc([l.service, l.status, l.quote !== '' && l.quote !== undefined && typeof l.quote === 'number' ? money(l.quote) : ''].filter(String).join(' · ')) + '</span></button>';
      }).join('') : '<p class="muted" style="text-align:center;padding:30px 0">No leads here.</p>') +
      '</div>' + (can('edit') ? '<button class="ofab" id="oAdd">＋ Add lead</button>' : '');
    el('oQ').oninput = function () { S.q = this.value; var p = this.selectionStart; render(); var i = el('oQ'); i.focus(); try { i.setSelectionRange(p, p); } catch (e) { /* ok */ } };
    bindHead();
    Array.prototype.forEach.call(o.querySelectorAll('[data-f]'), function (b) { b.onclick = function () { S.f = b.getAttribute('data-f'); render(); }; });
    Array.prototype.forEach.call(o.querySelectorAll('[data-id]'), function (b) { b.onclick = function () { S.sel = b.getAttribute('data-id'); S.view = 'lead'; render(); window.scrollTo(0, 0); }; });
    if (el('oAdd')) el('oAdd').onclick = function () { S.view = 'add'; render(); };
  }
  function head(back) {
    var q = PENDING.length;
    return '<div class="ohead">' + (back ? '<button class="oicon" id="oBack" aria-label="Back">←</button>' : '') +
      '<div style="flex:1;min-width:0"><b>' + esc(back || SNAP.biz || 'Lead Inbox') + '</b><br><span class="opill">📴 Offline · leads from ' + esc(ago(SNAP.at)) + '</span>' +
      (q ? ' <span class="opill warn">' + q + ' to send</span>' : '') + '</div>' +
      (back ? '' : '<button class="obtn" id="oLive">' + (navigator.onLine ? 'Back online: live inbox' : 'Try live inbox') + '</button>') + '</div>' +
      (S.flash ? '<div class="oflash" id="oFlash">' + esc(S.flash) + '</div>' : '');
  }
  function bindHead() {
    if (S.flash) { var fl = S.flash; setTimeout(function () { if (S.flash === fl) { S.flash = ''; var x = el('oFlash'); if (x) x.remove(); } }, 4000); }
    if (el('oBack')) el('oBack').onclick = function () { S.view = S.view === 'quote' ? 'lead' : 'list'; S.flash = ''; draft(); render(); };
    if (el('oLive')) el('oLive').onclick = function () { close(); FRAME.src = FRAME.src; };
  }
  function renderLead() {
    var l = lead(S.sel); if (!l) { S.view = 'list'; return render(); }
    var o = el('off'), edit = can('edit');
    o.innerHTML = head(l.name) + '<div class="owrap">' +
      '<div class="oreach">' + (l.tel ? '<a class="obtn" href="tel:' + esc(l.tel) + '">📞 Call</a><a class="obtn" href="sms:' + esc(l.tel) + '">💬 Text</a>' : '') +
      (l.email ? '<a class="obtn" href="mailto:' + esc(l.email) + '">✉️ Email</a>' : '') + '</div>' +
      (!l.tel && !l.email && !can('contact') ? '<p class="muted">Phone numbers and emails are hidden for you.</p>' : '') +
      '<div class="ocardx"><div class="orow"><span>Status</span><b>' + esc(l.status) + (l.jobDone ? ' · job done' : '') + '</b></div>' +
      (l.phone ? '<div class="orow"><span>Phone</span><b>' + esc(l.phone) + '</b></div>' : '') + (l.email ? '<div class="orow"><span>Email</span><b>' + esc(l.email) + '</b></div>' : '') +
      (l.service ? '<div class="orow"><span>Job</span><b>' + esc(l.service) + '</b></div>' : '') +
      (typeof l.quote === 'number' ? '<div class="orow"><span>Quote</span><b>' + money(l.quote) + '</b></div>' : '') +
      (l.details || []).map(function (d) { return '<div class="orow"><span>' + esc(d[0]) + '</span><b>' + esc(d[1]) + '</b></div>'; }).join('') + '</div>' +
      (l.message ? '<div class="ocardx"><span class="muted">Their message</span><p style="margin:6px 0 0;white-space:pre-wrap">' + esc(l.message) + '</p></div>' : '') +
      (edit ? '<div class="ocardx"><span class="muted">Log what happened</span><div class="ogrid">' +
        [['call', 'talked', '🗣️ Talked'], ['call', 'voicemail', '📼 Voicemail'], ['call', 'noanswer', '🔕 No answer'], ['status', 'booked', '✅ Booked'], ['status', 'lost', '❌ Lost'], ['status', 'done', '🏁 Job done']]
          .map(function (a) { return '<button class="obtn" data-t="' + a[0] + '" data-v="' + a[1] + '">' + a[2] + '</button>'; }).join('') + '</div>' +
        '<textarea id="oNote" class="oin" rows="2" placeholder="Add a note…" style="margin-top:10px"></textarea><button class="btn wide" id="oNoteGo">Save note</button></div>' : '') +
      (edit && CALC ? '<button class="btn wide" id="oQuote" style="margin-bottom:12px">🧾 ' + (S.job && S.jobLead === l.id ? 'Finish the quote you started' : 'Build a quote') + '</button>' : '') +
      (l.notes ? '<div class="ocardx"><span class="muted">Notes</span><p style="margin:6px 0 0;white-space:pre-wrap;font-size:14px">' + esc(l.notes) + '</p></div>' : '') +
      '</div>';
    bindHead();
    Array.prototype.forEach.call(o.querySelectorAll('[data-t]'), function (b) {
      b.onclick = function () {
        var t = b.getAttribute('data-t'), v = b.getAttribute('data-v');
        change({ type: t, lead: l.id, val: v, what: b.textContent.replace(/^\S+\s/, '') + ': ' + l.name });
      };
    });
    if (el('oNote')) { el('oNote').value = S.notes[l.id] || ''; el('oNote').oninput = function () { S.notes[l.id] = this.value; draft(); }; }
    if (el('oNoteGo')) el('oNoteGo').onclick = function () {
      var t = el('oNote').value.trim(); if (!t) return;
      change({ type: 'note', lead: l.id, text: t.slice(0, 2000), what: 'Note on ' + l.name });
    };
    if (el('oQuote')) el('oQuote').onclick = function () { if (S.jobLead !== l.id) S.job = null; S.view = 'quote'; draft(); render(); window.scrollTo(0, 0); };
    if (S.view === 'lead') draft();
  }
  function renderAdd() {
    var o = el('off');
    o.innerHTML = head('Add a lead') + '<div class="owrap"><div class="ocardx">' +
      '<label>Name<input id="aN" class="oin" autocomplete="off"></label><label>Phone<input id="aP" class="oin" type="tel"></label>' +
      '<label>Email<input id="aE" class="oin" type="email"></label><label>What job?<input id="aS" class="oin"></label>' +
      '<label>How did they reach you?<select id="aH" class="oin"><option value="call">Phone call</option><option value="walkin">Walk-in</option><option value="referral">Referral</option><option value="event">Met at an event</option><option value="social">Social media</option><option value="other">Other</option></select></label>' +
      '<label>Note<textarea id="aO" class="oin" rows="2"></textarea></label><div class="oerr" id="aErr"></div>' +
      '<button class="btn wide" id="aGo">Add lead</button><p class="muted" style="font-size:13px">Saved to your lead sheet when you\'re back online. No email goes to them.</p></div></div>';
    bindHead();
    var A = { aN: 'name', aP: 'phone', aE: 'email', aS: 'service', aH: 'how', aO: 'note' };
    if (S.add) Object.keys(A).forEach(function (i) { if (S.add[A[i]]) el(i).value = S.add[A[i]]; });
    Object.keys(A).forEach(function (i) {
      el(i).oninput = el(i).onchange = function () {
        var v = {}, any = false; Object.keys(A).forEach(function (j) { v[A[j]] = el(j).value; if (j !== 'aH' && v[A[j]].trim()) any = true; });
        S.add = any ? v : null; draft();
      };
    });
    draft();
    el('aGo').onclick = function () {
      var f = { name: el('aN').value.trim(), phone: el('aP').value.trim(), email: el('aE').value.trim(), service: el('aS').value.trim(), how: el('aH').value, note: el('aO').value.trim() };
      if (!f.name) { el('aErr').textContent = 'Add their name.'; return; }
      if (!f.phone && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) { el('aErr').textContent = 'Add a phone number or an email.'; return; }
      var tmp = rid(); S.sel = tmp; S.view = 'lead';
      change({ type: 'add', tmp: tmp, form: f, what: 'New lead: ' + f.name });
    };
    setTimeout(function () { if (el('aN')) el('aN').focus(); }, 60);
  }

  // ---------- quotes (the same calculator as the sheet, with the price list from your last time online) ----------
  function renderQuote() {
    var l = lead(S.sel), Q = SNAP.pack.quotes, P = Q.pricing, o = el('off');
    if (!S.job || S.jobLead !== l.id) {
      S.jobLead = l.id;
      var svc = (P.service.filter(function (x) { return l.service && x.label.toLowerCase() === String(l.service).toLowerCase(); })[0] || P.service[0] || {}).label || '';
      S.job = { service: svc, servicePrice: null, answers: {}, set: {}, extras: [], notes: '' };
    }
    var job = S.job, c = CALC.calc(job, P, Q.settings), owner = me().owner;
    var opt = function (label) { return c.options.filter(function (x) { return x.label === label; })[0] || {}; };
    o.innerHTML = head('Quote: ' + l.name) + '<div class="owrap">' +
      '<div class="ocardx"><label>Type of job<select id="qS" class="oin">' + P.service.map(function (s) { return '<option' + (s.label === job.service ? ' selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') +
      '<option value=""' + (!job.service ? ' selected' : '') + '>Something else</option></select></label>' +
      (c.needsPrice || job.servicePrice !== null ? '<label>Your price for the job ($)<input id="qSP" class="oin" inputmode="decimal" value="' + esc(job.servicePrice === null ? '' : job.servicePrice) + '"></label>' : '') + '</div>' +
      (P.item.length ? '<div class="ocardx"><span class="muted">How much</span>' + P.item.map(function (r) {
        return '<label class="oqrow"><span>' + esc(r.label) + '<small class="muted"> ' + money(opt(r.label).unitPrice) + (r.unit ? ' / ' + esc(r.unit) : '') + '</small></span><input class="oin oqty" inputmode="decimal" data-i="' + esc(r.label) + '" value="' + esc(job.set[r.label] === undefined ? '' : job.set[r.label]) + '" placeholder="0"></label>';
      }).join('') + '</div>' : '') +
      (P.addon.length || P.percent.length ? '<div class="ocardx"><span class="muted">Extras</span>' + P.addon.concat(P.percent).map(function (r) {
        return '<label class="oqrow"><span>' + esc(r.label) + '<small class="muted"> ' + (r.kind === 'percent' ? (r.pct > 0 ? '+' : '') + r.pct + '%' : money(opt(r.label).unitPrice)) + '</small></span><input type="checkbox" data-a="' + esc(r.label) + '"' + (opt(r.label).value ? ' checked' : '') + '></label>';
      }).join('') + '</div>' : '') +
      '<div class="ocardx"><span class="muted">Something not on your list</span><div class="oqrow"><input id="qXL" class="oin" placeholder="What" value="' + esc(job.extras[0] ? job.extras[0].label : '') + '"><input id="qXP" class="oin" inputmode="decimal" placeholder="$" style="max-width:90px" value="' + esc(job.extras[0] ? job.extras[0].price : '') + '"></div></div>' +
      '<div class="ocardx">' + c.lines.map(function (x) { return '<div class="orow"><span>' + esc(x.label + CALC.unit(x)) + '</span><b>' + money(x.price) + '</b></div>'; }).join('') +
      c.adjustments.map(function (a) { return '<div class="orow"><span>' + esc(a.label) + ' (' + (a.pct > 0 ? '+' : '') + a.pct + '%)</span><b>' + money(a.amount) + '</b></div>'; }).join('') +
      (c.minimum ? '<div class="orow"><span>Your minimum</span><b>' + money(c.minimum) + '</b></div>' : '') +
      (c.tax ? '<div class="orow"><span>Tax</span><b>' + money(c.tax) + '</b></div>' : '') +
      '<div class="orow" style="font-size:20px"><span>Total</span><b>' + money(c.total) + '</b></div>' +
      (owner ? '<p class="muted" style="font-size:13px;margin:6px 0 0">' + c.hours + ' h · costs ' + money(c.laborCost + c.materials) + ' · profit ' + money(c.profit) + ' (' + c.margin + '%)</p>' : '') +
      (c.notes.length ? '<p class="oerr">' + esc(c.notes.join(' ')) + '</p>' : '') + '</div>' +
      '<button class="btn wide" id="qGo"' + (c.needsPrice ? ' disabled' : '') + '>Save quote ' + money(c.total) + '</button>' +
      '<button class="obtn wide" id="qOver">Start over</button>' +
      '<p class="muted" style="font-size:13px">Prices from your price list as of ' + esc(ago(SNAP.at)) + '. It\'s saved to your sheet when you\'re back online, and you send it to the customer from there. Nothing goes to them from here.</p></div>';
    bindHead();
    var redo = function () { var y = window.scrollY; draft(); render(); window.scrollTo(0, y); };
    draft();
    el('qOver').onclick = function () { if (confirm('Clear this quote and start again?')) { S.job = null; redo(); } };
    el('qS').onchange = function () { job.service = this.value; job.servicePrice = null; redo(); };
    if (el('qSP')) el('qSP').onchange = function () { job.servicePrice = this.value.trim() === '' ? null : this.value; redo(); };
    Array.prototype.forEach.call(o.querySelectorAll('[data-i]'), function (i) { i.oninput = function () { var v = i.value.trim(); if (v === '') delete job.set[i.getAttribute('data-i')]; else job.set[i.getAttribute('data-i')] = Number(v) || 0; draft(); }; });
    if (el('qSP')) el('qSP').oninput = function () { job.servicePrice = this.value.trim() === '' ? null : this.value; draft(); };
    el('qXL').oninput = el('qXP').oninput = function () { var lb = el('qXL').value.trim(); job.extras = lb ? [{ label: lb, price: Number(el('qXP').value) || 0, hours: 0, materials: 0 }] : []; draft(); };
    Array.prototype.forEach.call(o.querySelectorAll('[data-i]'), function (i) { i.onchange = function () { var v = i.value.trim(); if (v === '') delete job.set[i.getAttribute('data-i')]; else job.set[i.getAttribute('data-i')] = Number(v) || 0; redo(); }; });
    Array.prototype.forEach.call(o.querySelectorAll('[data-a]'), function (i) { i.onchange = function () { job.set[i.getAttribute('data-a')] = i.checked ? 1 : 0; redo(); }; });
    el('qXL').onchange = el('qXP').onchange = function () { var lb = el('qXL').value.trim(); job.extras = lb ? [{ label: lb, price: Number(el('qXP').value) || 0, hours: 0, materials: 0 }] : []; redo(); };
    el('qGo').onclick = function () {
      S.view = 'lead';
      change({ type: 'quote', lead: l.id, job: JSON.parse(JSON.stringify(job)), total: c.total, what: 'Quote for ' + l.name + ' (' + money(c.total) + ')' });
    };
  }

  // ---------- start ----------
  window.LeadInboxOffline = {
    init: function (key, frame) {
      K = key; FRAME = frame;
      if (!subtle || !te || !window.localStorage) return; // an old browser: the live inbox only
      var css = document.createElement('style');
      css.textContent = '#off{position:fixed;inset:0;z-index:20;overflow:auto;background:var(--obg);color:var(--oink);padding-bottom:90px;--obg:#050505;--ocard:#0f0d09;--oline:#2a2418;--oink:#f5f0e6;--oacc:#f0c75e}' +
        '.ohead{position:sticky;top:0;display:flex;gap:10px;align-items:center;padding:calc(10px + env(safe-area-inset-top)) 14px 10px;background:var(--ocard);border-bottom:1px solid var(--oline);z-index:2}' +
        '.owrap{max-width:640px;margin:0 auto;padding:12px 14px}.ocardx{background:var(--ocard);border:1px solid var(--oline);border-radius:16px;padding:12px 14px;margin-bottom:12px}' +
        '.oin{width:100%;font:inherit;padding:10px 12px;border-radius:12px;border:1px solid var(--oline);background:var(--obg);color:inherit;margin:4px 0 8px}.ocardx label{display:block;font-size:14px}' +
        '.olead{display:flex;flex-direction:column;align-items:flex-start;width:100%;text-align:left;background:var(--ocard);border:1px solid var(--oline);border-radius:14px;padding:12px 14px;margin:0 0 8px;color:inherit;font:inherit;cursor:pointer}' +
        '.ochips{display:flex;gap:6px;overflow:auto;margin:4px 0 10px}.ochip{border:1px solid var(--oline);background:var(--ocard);color:inherit;border-radius:99px;padding:6px 12px;font:inherit;font-size:14px;white-space:nowrap}.ochip.on{background:var(--oacc);color:#111;border-color:var(--oacc)}' +
        '.opill{display:inline-block;font-size:12px;border-radius:99px;padding:1px 8px;background:var(--oline)}.opill.warn{background:#f59e0b;color:#111}' +
        '.obtn{border:1px solid var(--oline);background:var(--ocard);color:inherit;border-radius:12px;padding:9px 12px;font:inherit;font-weight:600;text-decoration:none;cursor:pointer;text-align:center}.oicon{border:0;background:none;color:inherit;font-size:22px;padding:4px 8px}' +
        '.oreach{display:flex;gap:8px;margin-bottom:12px}.oreach .obtn{flex:1}.ogrid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:8px}.ogrid .obtn{font-size:14px;padding:9px 4px}' +
        '.orow{display:flex;justify-content:space-between;gap:12px;padding:4px 0;font-size:15px}.orow span{color:#a89f8c}.orow b{text-align:right}' +
        '.oqrow{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:4px 0}.oqrow .oin{margin:2px 0}.oqty{max-width:90px;text-align:right}.oqrow input[type=checkbox]{width:22px;height:22px}' +
        '.ofab{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));border:0;border-radius:99px;padding:14px 20px;font:inherit;font-weight:700;background:var(--oacc);color:#111}' +
        '.wide{width:100%;display:block;margin:6px 0}.oerr{color:#dc2626;min-height:20px;font-size:14px}.opin{font:inherit;padding:9px;border-radius:10px;border:1px solid var(--oline);width:150px;background:var(--obg);color:inherit}.opin.big{width:100%;font-size:20px;text-align:center;letter-spacing:.08em;margin:10px 0}' +
        '.ocenter{min-height:100%;display:grid;place-items:center;padding:24px}.ocard{background:var(--ocard);border:1px solid var(--oline);border-radius:22px;padding:26px 22px;max-width:400px;width:100%;text-align:center}.ocard h1{font-size:22px;margin:8px 0 4px}' +
        '.oflash{background:#dcfce7;color:#14532d;padding:8px 14px;font-size:14.5px}' +
        '#offBar{display:flex;gap:10px;align-items:center;padding:calc(8px + env(safe-area-inset-top)) 14px 8px;background:#fef3c7;color:#111;font-size:14.5px}#offBar div{flex:1;line-height:1.3}#offBar .muted{color:#555!important}';
      document.head.appendChild(css);
      var b = document.createElement('div'); b.id = 'offBar'; b.className = 'hide';
      frame.parentNode.insertBefore(b, frame);
      var o = document.createElement('div'); o.id = 'off'; o.className = 'hide'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Offline mode');
      document.body.appendChild(o);
      window.addEventListener('message', onMessage);
      window.addEventListener('offline', function () { bar(true); });
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && draftT) draftNow(); });
      window.addEventListener('pagehide', function () { if (draftT) draftNow(); });
      window.addEventListener('online', function () { bar(); if (!el('off').classList.contains('hide')) render(); else FRAME.src = FRAME.src; });
      if (!navigator.onLine && json('snap')) openOffline();
      else setTimeout(function () { if (!LIVE && json('snap')) bar(true); }, 12000); // the live inbox didn't come up
      bar();
    },
    _test: { tryPin: tryPin, wipe: wipe, queue: queue, open: openOffline, draftNow: draftNow }
  };
})();
