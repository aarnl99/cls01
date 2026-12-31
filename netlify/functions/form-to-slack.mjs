// Posts every new website form entry (quotes, contact us, government requests, job applications)
// to the CLS Slack channel through an incoming webhook.
// The webhook URL lives only in the SLACK_WEBHOOK_URL environment variable in Netlify.

const TITLES = {
  'corporate-quote': 'Corporate quote',
  'charter-quote': 'Charter quote',
  'government-request': 'Government program request',
  'job-application': 'Job application',
  'contact': 'Contact us',
};

const LABELS = {
  name: 'Name', first_name: 'First name', last_name: 'Last name', role: 'Role',
  email: 'Email', phone: 'Phone', company: 'Company', company_size: 'Company size',
  need: 'Needs', office_location: 'Office location', riders: 'Riders / group size',
  start_date: 'Start date', occasion: 'Occasion', event_date: 'Event date',
  group_size: 'Group size', pickup: 'Pickup', dropoff: 'Drop-off', vehicle: 'Vehicle',
  agency: 'Agency', program_type: 'Program type', position: 'Position',
  location: 'Preferred location', license_class: 'License class',
  notes: 'Notes', message: 'Message', about: 'About them',
};

const SKIP = new Set(['form-name', 'form_label', 'bot-field', 'ip', 'user_agent', 'referrer', 'subject']);

// Spam guard. Same word list as contact.js on the site. An entry that matches is still kept in
// Netlify (Forms tab) but is not posted to Slack, so bots that skip the page cannot reach the team.
const SPAM_PATTERNS = [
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
  /\bseo\s+(services|agency|audit|package)/i,
];
const TEXT_FIELDS = ['name', 'first_name', 'last_name', 'role', 'company', 'agency', 'notes', 'message', 'about',
  'office_location', 'occasion', 'pickup', 'dropoff'];

// Dec 31 2026: a scanner (curl) posted fake entries straight to Netlify Forms, skipping the page.
// Its connection is blocked by IP, and every real form on the site sends one of these hidden labels
// (event pages send "Event quote: <event name>").
const BLOCKED_IPS = new Set(['69.181.57.32']);
const SITE_LABELS = new Set(['Corporate quote', 'Charter quote', 'Contact us', 'Government program request', 'Job application']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

function spamReason(data, formName) {
  if (BLOCKED_IPS.has(String(data.ip || '').trim())) return 'blocked connection';
  const label = String(data.form_label || '').trim();
  if (!SITE_LABELS.has(label) && !/^Event quote: \S/.test(label)) return 'not sent from a site form';
  const hasEmail = EMAIL_RE.test(String(data.email || '').trim());
  const hasPhone = String(data.phone || '').replace(/\D/g, '').length >= 7;
  if (!hasEmail && !hasPhone) return 'no email or phone';
  for (const key of TEXT_FIELDS) {
    const v = data[key];
    if (v == null || v === '') continue;
    if (SPAM_PATTERNS.some((re) => re.test(String(v)))) return `spam words in ${key}`;
  }
  if (data['bot-field']) return 'honeypot filled';
  // The corporate quote form requires "What do you need?". Entries without it did not come
  // through the page's form (every MCA pitch so far left it empty).
  if (formName === 'corporate-quote' && !String(data.need || '').trim()) return 'corporate quote with no need picked';
  return '';
}

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function buildMessage(data, formName) {
  const title = data.form_label || TITLES[formName] || 'Website form';
  const lines = [];
  for (const [key, value] of Object.entries(data)) {
    if (SKIP.has(key) || value == null || String(value).trim() === '') continue;
    const label = LABELS[key] || key.replace(/_/g, ' ');
    lines.push(`*${esc(label)}:* ${esc(String(value).trim())}`);
  }
  const who = data.company || data.agency || [data.first_name, data.last_name].filter(Boolean).join(' ') || data.name || '';
  const header = `:inbox_tray: *New ${esc(title)}*${who ? ` from ${esc(who)}` : ''}`;
  return {
    text: `New ${esc(title)}${who ? ` from ${esc(who)}` : ''}`,
    blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: header } },
      { type: 'section', text: { type: 'mrkdwn', text: lines.join('\n').slice(0, 2900) || '_No details filled in_' } },
    ],
  };
}

export default {
  async formSubmitted(event) {
    const url = (globalThis.Netlify?.env?.get('SLACK_WEBHOOK_URL')) || process.env.SLACK_WEBHOOK_URL;
    if (!url) {
      console.log('SLACK_WEBHOOK_URL is not set, skipping Slack post');
      return;
    }
    const data = event?.data || {};
    const formName = data['form-name'] || event?.form?.name || event?.formName || '';
    const reason = spamReason(data, formName);
    if (reason) {
      console.log('Not posting to Slack, looks like spam:', reason, formName, data.company || data.email || '');
      return;
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildMessage(data, formName)),
    });
    if (!res.ok) console.log('Slack post failed', res.status, await res.text());
  },
};
