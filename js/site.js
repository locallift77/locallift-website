/* Shared by the home page and every service page: links and contact form, the calculator, the menu and the gentle reveal as you scroll. */
{
// ===== Edit these once before you publish your real site =====
const CONFIG = {
  leadApi: 'https://script.google.com/macros/s/AKfycbynHcjNM2nMoLGyNzw7PGZdUCwew0FHwtxUwwmttaEampU85j4n7wZHts0YR6ReSzYL/exec',       // Synchronicity Solutions' own LeadFlow web app URL (FORM_PROFILE = demo). Blank = the form opens an email instead
  bookingUrl: 'https://calendly.com/thaelorgroup/15min', // "Book a demo" buttons open this. Blank = they scroll to the contact form
  tryUrl: '/demo/',        // your LeadFlow demo form web app URL
  email: 'marquanhelms@synchronicitysolutions.co',
  name: 'Marquan Helms, Founder',                           // shown above our email in "Prefer email?"
  partnerName: 'Julian Botello, Business Consultant | Bulldogs Premium Choice',                // shown above their email. Blank email = hidden
  partnerEmail: 'Julianbotello@bulldogspremiumchoice.com',
  address: '840 Jackson St #1004, Grand Haven, MI 49417'      // mailing address for the footer (the business mailbox, never a home address)
};
// ==============================================================

const set = (sel, url) => document.querySelectorAll(sel).forEach(a => { if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; } });
set('.js-try', CONFIG.tryUrl);
set('.js-demo', CONFIG.bookingUrl);
set('.js-book', CONFIG.bookingUrl);
if (!CONFIG.bookingUrl) document.querySelectorAll('.js-book').forEach(a => a.hidden = true);
if (!CONFIG.tryUrl) document.querySelectorAll('.cta .js-try').forEach(a => a.closest('.ctas').hidden = true);

// Contact form -> Synchronicity Solutions' own LeadFlow (or an email draft until it's connected)
const cform = document.getElementById('cform');
if (cform) cform.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, err = document.getElementById('c-err'), btn = document.getElementById('c-btn');
  const d = Object.fromEntries(new FormData(f).entries());
  err.textContent = '';
  if (window.SS_FROM) d.message = (d.message ? d.message + '\n\n' : '') + 'Came from: ' + window.SS_FROM; // our own campaign link (js/extras.js)
  if (!d.name.trim()) { err.textContent = 'Please enter your name.'; return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()) && d.phone.replace(/\D/g, '').length < 10) {
    err.textContent = 'Please enter your email (or a phone number) so we can reach you.'; return;
  }
  if (!CONFIG.leadApi) {
    const body = 'Name: ' + d.name + '\nBusiness: ' + d.company + '\nPhone: ' + d.phone + '\n\n' + d.message;
    location.href = 'mailto:' + CONFIG.email + '?subject=' + encodeURIComponent('Demo request: ' + (d.company || d.name)) + '&body=' + encodeURIComponent(body);
    return;
  }
  btn.disabled = true; btn.textContent = 'Sending…';
  try {
    const res = await fetch(CONFIG.leadApi, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: 'inquiry' }, d)) });
    const r = await res.json();
    if (!r.ok) throw new Error(r.error || 'Something went wrong.');
    f.hidden = true;
    const done = document.getElementById('cdone');
    if (!d.email.trim()) done.querySelector('p:last-child').textContent = 'Thanks! We\'ll call you shortly to set up your demo.';
    done.hidden = false; done.focus();
  } catch (ex) {
    err.textContent = (ex.message && !/fetch|network|json/i.test(ex.message) ? ex.message : 'We couldn\'t send that.') + ' You can also email ' + CONFIG.email + '.';
  } finally {
    btn.disabled = false; btn.textContent = 'Request my demo';
  }
});
// "Book a demo" buttons open CONFIG.bookingUrl (Calendly) in a new tab; with it blank they scroll to the contact form.
document.querySelectorAll('.js-mail').forEach(a => { a.textContent = CONFIG.email; a.href = 'mailto:' + CONFIG.email; });
document.querySelectorAll('.js-partner').forEach(a => { a.textContent = CONFIG.partnerEmail; a.href = 'mailto:' + CONFIG.partnerEmail; });
document.querySelectorAll('.js-partner-name').forEach(s => { s.textContent = CONFIG.partnerName; });
document.querySelectorAll('.js-me-name').forEach(s => { s.textContent = CONFIG.name; });
if (!CONFIG.partnerEmail) document.querySelectorAll('.js-partner-wrap').forEach(s => { s.hidden = true; });
document.querySelectorAll('.js-addr').forEach(a => { a.textContent = CONFIG.address; }); // stays empty (hidden) until you add one
document.querySelectorAll('.js-yr').forEach(a => { a.textContent = new Date().getFullYear(); });

const rows = [
  ['Jenna P.', 'Deck extension', 'Ready to book', 'p-ready', '9:14 PM'],
  ['Devon R.', 'Interior painting', 'Booked', 'p-booked', 'Yesterday'],
  ['Priya S.', 'Deep clean', 'Awaiting details', 'p-wait', 'Follow-up 1 sent'],
  ['Tom W.', 'Lawn care', 'New', 'p-new', '2 min ago'],
  ['Alicia M.', 'Water heater', 'Booked', 'p-booked', 'Mon']
];
if (document.getElementById('rows')) document.getElementById('rows').innerHTML = rows.map(r =>
  `<tr><td>${r[0]}</td><td>${r[1]}</td><td><span class="pill ${r[3]}">${r[2]}</span></td><td>${r[4]}</td></tr>`).join('');


const $ = id => document.getElementById(id);
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const calc = () => {
  const inq = +$('inq').value, job = +$('job').value, won = +$('won').value;
  const extraJobs = inq * won / 100;
  const gain = extraJobs * job;
  $('inqV').textContent = inq;
  $('jobV').textContent = money(job);
  $('wonV').textContent = won + '%';
  $('gain').textContent = money(gain);
  const max = Math.max(gain, 299);
  $('b1').style.width = (gain / max * 100) + '%';
  $('b2').style.width = (299 / max * 100) + '%';
  $('pays').textContent = gain >= 299
    ? `About ${extraJobs.toFixed(1)} extra jobs a month. That covers a $299 plan ${(gain / 299).toFixed(1)}x over.`
    : `About ${extraJobs.toFixed(1)} extra jobs a month. At this volume even a $299 plan may not pay for itself yet.`;
};
if ($('inq')) { ['inq', 'job', 'won'].forEach(id => $(id).addEventListener('input', calc)); calc(); }
}

/* Smooth reveal as you scroll, a soft glow that follows the pointer on cards, and the giant words sliding in. Content shows normally without JavaScript. */
(function () {
  var d = document.documentElement; d.classList.add('js');
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = [].slice.call(document.querySelectorAll('.band h2, .band .lead, .five > div, .steps li, .three > div, .sheet, .strip, .crd, .ft'));
  items.forEach(function (el) {
    if (!el.classList.contains('strip')) el.classList.add('rv');
    var sib = el.parentNode ? [].indexOf.call(el.parentNode.children, el) : 0;
    if (/^(LI|DIV)$/.test(el.tagName) && !el.classList.contains('sheet') && !el.classList.contains('strip')) el.style.setProperty('--d', Math.min(sib, 5) * 0.08 + 's');
  });
  if (still || !('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('in'); }); }
  else {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  }
  document.addEventListener('pointermove', function (e) {
    var c = e.target.closest && e.target.closest('.five > div, .steps li'); if (!c) return;
    var r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });
})();

(function () {
  var nav = document.querySelector('nav'), btn = document.getElementById('menuBtn');
  btn.onclick = function () { var o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', o); btn.setAttribute('aria-label', o ? 'Close menu' : 'Menu'); };
  nav.querySelectorAll('.links a').forEach(function (a) { a.addEventListener('click', function () { if (nav.classList.contains('open')) btn.onclick(); }); });
  // Services list: opens on tap. On a phone it is already open inside the menu.
  var svc = nav.querySelector('.svc'), phone = matchMedia('(max-width:900px)');
  function fit() { svc.open = phone.matches; } fit(); phone.addEventListener('change', fit);
  document.addEventListener('click', function (e) { if (!phone.matches && svc.open && !svc.contains(e.target)) svc.open = false; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !phone.matches && svc.open) { svc.open = false; svc.querySelector('summary').focus(); } });
  var t = document.getElementById('toTop'), on = false;
  window.addEventListener('scroll', function () { var v = window.scrollY > 1200; if (v !== on) { on = v; t.classList.toggle('on', v); t.tabIndex = v ? 0 : -1; t.setAttribute('aria-hidden', !v); } }, { passive: true });
  t.onclick = function () { window.scrollTo({ top: 0 }); var f = document.querySelector('nav a'); if (f) f.focus({ preventScroll: true }); };
})();
