/* CLS forms: sends quote, program and job forms to Netlify Forms without leaving the page.
   Each entry is stored in Netlify and posted to the CLS Slack channel.
   Spam guard: entries that look like loan or cash advance pitches (for example "Buyout MCA"),
   or that are sent within a couple of seconds of the page opening, are stopped here and never sent.
   The same word list runs again in netlify/functions/form-to-slack.mjs before anything posts to Slack. */
(function () {
  var PAGE_OPENED = Date.now();
  var MIN_MS = 2500;
  var SPAM_PATTERNS = [
    /\bmca\b/i,
    /merchant\s+cash/i,
    /cash\s+advance/i,
    /\bbuy\s?-?outs?\b/i,
    /business\s+(loans?|funding|financing|credit)/i,
    /working\s+capital/i,
    /\b(funding|financing|loan)\s+(offers?|options?|approvals?|approved)\b/i,
    /pre-?approved/i,
    /line\s+of\s+credit/i,
    /\bfactoring\b/i,
    /\bbacklinks?\b/i,
    /\bseo\s+(services|agency|audit|package)/i
  ];
  var TEXT_FIELDS = ['name', 'first_name', 'last_name', 'role', 'company', 'agency', 'notes', 'message', 'about',
    'office_location', 'occasion', 'pickup', 'dropoff'];

  function looksLikeSpam(data) {
    for (var i = 0; i < TEXT_FIELDS.length; i++) {
      var v = data.get(TEXT_FIELDS[i]);
      if (!v) continue;
      for (var j = 0; j < SPAM_PATTERNS.length; j++) {
        if (SPAM_PATTERNS[j].test(String(v))) return true;
      }
    }
    return false;
  }
  window.clsLooksLikeSpam = looksLikeSpam;

  function show(form, text, ok) {
    var el = form.querySelector('.cls-form-status');
    if (!el) return;
    el.textContent = text;
    el.style.display = 'block';
    el.style.fontWeight = ok ? '600' : '400';
  }
  window.clsSendForm = function (event) {
    event.preventDefault();
    var form = event.target;
    var btn = form.querySelector('button[type="submit"]');
    var label = btn ? btn.textContent : '';
    var data = new FormData(form);
    if (Date.now() - PAGE_OPENED < MIN_MS || looksLikeSpam(data)) {
      show(form, 'Sorry, we can only take transportation requests here. If you need a ride, please call or text 650.460.8778.', false);
      return false;
    }
    if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
    if (!data.get('form-name')) data.append('form-name', form.getAttribute('name'));
    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(data).toString()
    }).then(function (res) {
      if (!res.ok) throw new Error('status ' + res.status);
      if (window.clsTrackForm) {
        var lbl = data.get('form_label');
        window.clsTrackForm(form.getAttribute('name'), lbl ? String(lbl) : '');
      }
      form.reset();
      show(form, 'Thanks! We got it and will be in touch soon.', true);
    }).catch(function () {
      show(form, 'Sorry, that did not go through. Please try again or call 650.460.8778.', false);
    }).finally(function () {
      if (btn) { btn.disabled = false; btn.textContent = label; }
    });
    return false;
  };
})();
