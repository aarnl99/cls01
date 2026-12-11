/* Limo Anywhere (ORES 4) charter booking widget for CLS, alias malimo.
   Code from CLS's Limo Anywhere admin: Online Reservations > ORES & Mobile > Widgets > QuickRes Form.
   It loads only when the Charter / One-Off tab is opened, so the page stays fast.
   Step 1 (QuickRes) sends the visitor back to this same page, where steps 2 and 3
   (vehicle and final details) open in the same card. */
(function () {
  'use strict';
  var ALIAS = 'malimo';
  var BASE = 'https://book.mylimobiz.com/v4/' + ALIAS;
  var LOADER = 'https://book.mylimobiz.com/v4/widgets/widget-loader.js';
  var FLAG = 'cbkOpen';
  var returning = location.href.indexOf('widget-booking-data=') !== -1;
  // Same test Limo Anywhere's loader uses. On these browsers the loader sends the visitor
  // to a one-time cookie page and back, so it should only start after a tap.
  var safariFirst = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) &&
                    document.cookie.indexOf('safari_fix_applied=') === -1;

  function box() { return document.querySelector('[data-cbk-widget]'); }

  function load(b, type) {
    if (!b || b.getAttribute('data-cbk-loaded')) return;
    b.setAttribute('data-cbk-loaded', '1');
    var start = b.querySelector('.cbk-start');
    if (start) start.parentNode.removeChild(start);
    if (safariFirst) {
      // Coming back from the cookie page: reopen the charter tab.
      try { sessionStorage.setItem(FLAG, '1'); } catch (e) {}
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#quote');
    }
    var a = document.createElement('a');
    a.href = BASE;
    a.textContent = 'Online Reservations';
    a.style.display = 'none';
    a.setAttribute('data-ores-widget', type);
    a.setAttribute('data-ores-alias', ALIAS);
    a.setAttribute('data-redirect-url', location.origin + location.pathname);
    b.appendChild(a);
    new MutationObserver(function (list, obs) {
      var f = b.querySelector('iframe');
      if (f) {
        obs.disconnect();
        f.setAttribute('title', 'CLS charter booking');
        f.addEventListener('load', function () { b.classList.add('is-loaded'); });
      }
    }).observe(b, { childList: true, subtree: true });
    var s = document.createElement('script');
    s.src = LOADER;
    s.async = true;
    document.body.appendChild(s);
  }

  function addTapButton(b) {
    if (b.querySelector('.cbk-start')) return;
    var wrap = document.createElement('div');
    wrap.className = 'cbk-start';
    wrap.innerHTML = '<button type="button">Start booking</button><p>Booking opens right here.</p>';
    wrap.querySelector('button').addEventListener('click', function () { load(b, 'quickres'); });
    b.appendChild(wrap);
  }

  function bookShown() {
    var p = document.querySelector('[data-cbk-pane="book"]');
    return !!p && !p.hidden;
  }

  // Called when the Charter / One-Off tab is shown. "Get a quote" is the default view,
  // so the booking widget only loads once the visitor picks "Book now".
  function open(fromTap) {
    var b = box();
    if (!b || !bookShown()) return;
    if (safariFirst && !fromTap) { addTapButton(b); return; }
    load(b, 'quickres');
  }

  // Get a quote / Book now choice inside the Charter tab.
  function showMode(mode) {
    var root = document.getElementById('charterBooking');
    if (!root) return;
    var btns = root.querySelectorAll('[data-cbk-mode]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-cbk-mode') === mode;
      btns[i].classList.toggle('is-active', on);
      btns[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    var panes = root.querySelectorAll('[data-cbk-pane]');
    for (var j = 0; j < panes.length; j++) panes[j].hidden = panes[j].getAttribute('data-cbk-pane') !== mode;
  }
  function setMode(mode) {
    showMode(mode);
    if (mode === 'book') open(true);
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-cbk-mode], [data-cbk-mode-link]');
    if (!t) return;
    e.preventDefault();
    setMode(t.getAttribute('data-cbk-mode') || t.getAttribute('data-cbk-mode-link'));
  });

  window.clsCharterBooking = { open: open, setMode: setMode };

  function init() {
    var b = box();
    if (!b) return;
    var reopen = false;
    try { reopen = sessionStorage.getItem(FLAG) === '1'; sessionStorage.removeItem(FLAG); } catch (e) {}
    if (returning || reopen) {
      // Load first, so opening the tab does not start a fresh step 1.
      load(b, returning ? 'website' : 'quickres');
      showMode('book');
      if (typeof window.switchQuoteTab === 'function') window.switchQuoteTab('charter');
      var q = document.getElementById('quote');
      if (q) setTimeout(function () { q.scrollIntoView({ block: 'start' }); }, 50);
      return;
    }
    // If the charter tab is already showing (charter page), load when it nears the screen.
    if (b.offsetParent === null) return;
    if (safariFirst) { addTapButton(b); return; }
    if (!('IntersectionObserver' in window)) { load(b, 'quickres'); return; }
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { io.disconnect(); load(b, 'quickres'); }
    }, { rootMargin: '500px 0px' });
    io.observe(b);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
