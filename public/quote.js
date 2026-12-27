// The insurance quote request. HangarBook, OptiSky's client system, says
// whether requests are open and which states and types of insurance it can
// take; this page asks that first and only then asks who you are. HangarBook
// checks everything again when the request arrives.

const API = 'https://hangarbook.vercel.app/api/public/quotes/';
const STATES = 'AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'
  .split('|').map((s) => [s.slice(0, 2), s.slice(3)]);

const root = document.querySelector('[data-quote]');
const $ = (selector) => root.querySelector(selector);
const panels = Object.fromEntries([...root.querySelectorAll('[data-panel]')].map((el) => [el.dataset.panel, el]));
const { check, details } = panels;

// Staff try the page on a link ending in #practice=…; taken out of the
// address so it is not shared by accident, and kept for this tab.
const fromLink = /^#practice=([\w-]+)$/.exec(location.hash)?.[1];
if (fromLink) {
  sessionStorage.setItem('practice', fromLink);
  history.replaceState(null, '', location.pathname);
}
const practiceKey = sessionStorage.getItem('practice') ?? undefined;

// One per request, so a double press or a retry cannot send it twice.
const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
let requestKey = newKey();

function show(name, { focus = true } = {}) {
  for (const [key, el] of Object.entries(panels)) el.hidden = key !== name;
  if (!focus) return;
  panels[name].querySelector('h2')?.focus({ preventScroll: true });
  // On a phone the introduction is above the form; do not go back up to it.
  if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' });
}

/** Puts words on the page with OptiSky's number, where it comes up, as a link. */
function say(el, text) {
  const number = '(972) 848-2022';
  const parts = text.split(number);
  el.replaceChildren(...parts.flatMap((part, i) => {
    if (!i) return [part];
    const link = Object.assign(document.createElement('a'), { href: 'tel:+19728482022', className: 'nowrap', textContent: number });
    return [link, part];
  }));
}

const OFFLINE = 'We could not reach OptiSky. Check your connection and try again, or call (972) 848-2022.';

/** The reply, and whether it was a yes. Never throws: no answer is an answer too. */
async function ask(path, body) {
  try {
    const reply = await fetch(API + path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, practiceKey }),
    });
    return { ok: reply.ok, status: reply.status, ...(await reply.json()) };
  } catch {
    return { ok: false, status: 0, error: OFFLINE };
  }
}

/** What stands beside the form, or beside the number to call. */
function introduce(open) {
  document.querySelectorAll('[data-when-open]').forEach((el) => { el.hidden = !open; });
  document.querySelector('[data-when-closed]').hidden = open;
}

function closed(text, canRetry) {
  introduce(false);
  say($('[data-closed-text]'), text);
  $('[data-retry]').hidden = !canRetry;
  show('closed', { focus: false });
}

/** Says what is wrong with one field, beside it, or takes that away. */
function setProblem(field, problem) {
  const id = `${field.dataset.field}-error`;
  field.querySelector('.field-error')?.remove();
  field.toggleAttribute('data-invalid', Boolean(problem));
  for (const input of field.querySelectorAll('input, select, textarea')) {
    const described = (input.getAttribute('aria-describedby') ?? '').split(' ').filter((x) => x && x !== id);
    if (problem) described.push(id);
    if (described.length) input.setAttribute('aria-describedby', described.join(' '));
    else input.removeAttribute('aria-describedby');
    if (problem) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  if (problem) field.append(Object.assign(document.createElement('p'), { className: 'field-error', id, textContent: problem }));
}

/** The same for a whole form; goes to the first problem and says whether there was one. */
function setProblems(form, problems) {
  const wrong = [...form.querySelectorAll('[data-field]')].filter((field) => {
    setProblem(field, problems[field.dataset.field]);
    return problems[field.dataset.field];
  });
  wrong[0]?.querySelector('input, select, textarea').focus();
  return wrong.length > 0;
}

// Once someone changes an answer, what was wrong with the old one goes.
root.addEventListener('input', (event) => {
  const field = event.target.closest('[data-invalid]');
  if (field) setProblem(field, null);
});

/** Runs once at a time, with the button saying so. */
async function busy(form, words, work) {
  const button = form.querySelector('[type="submit"]');
  if (button.disabled) return;
  const label = button.textContent;
  button.disabled = true;
  button.textContent = words;
  try {
    await work();
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

const values = (form) => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));

async function start() {
  show('loading', { focus: false });
  const status = await ask('status', {});
  if (status.status === 403) sessionStorage.removeItem('practice');
  if (!status.ok) return closed(status.error ?? OFFLINE, status.status === 0 || status.status >= 500);
  if (!status.open) return closed('OptiSky is not taking quote requests online right now. A call is the quickest way to start.', false);
  introduce(true);
  $('[data-practice]').hidden = !status.practice;
  $('[data-coverages]').replaceChildren(...status.coverages.map(({ id, label }) => {
    const choice = document.createElement('label');
    choice.className = 'choice';
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'coverage', value: id });
    const words = document.createElement('span');
    words.textContent = label;
    choice.append(input, words);
    return choice;
  }));
  show('check', { focus: false });
}

$('#q-state').append(...STATES.map(([code, name]) => new Option(name, code)));
$('[data-retry]').addEventListener('click', start);
check.addEventListener('change', () => { $('[data-refusal]').hidden = true; });

check.addEventListener('submit', (event) => {
  event.preventDefault();
  const { state, coverage } = values(check);
  if (setProblems(check, { ...(state ? {} : { state: 'Choose a state' }), ...(coverage ? {} : { coverage: 'Choose a type of insurance' }) })) return;
  void busy(check, 'Checking', async () => {
    const reply = await ask('check', { state, coverage });
    const refusal = $('[data-refusal]');
    if (!reply.ok || !reply.eligible) {
      say(refusal, reply.message ?? reply.error ?? OFFLINE);
      refusal.hidden = false;
      return;
    }
    refusal.hidden = true;
    const label = check.querySelector('[name="coverage"]:checked').closest('label').textContent;
    $('[data-chosen]').textContent = `${label}, aircraft based in ${check.elements.state.selectedOptions[0].textContent}`;
    show('details');
  });
});

$('[data-change]').addEventListener('click', () => show('check'));

/** What can be said without asking the server, which decides. */
function problemsIn(q) {
  const out = {};
  if (q.name.length < 2) out.name = 'Enter your name';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(q.email)) out.email = 'Enter an email address, such as name@example.com';
  const digits = q.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  if (q.phone && digits.length !== 10) out.phone = 'Enter a 10-digit phone number';
  if (!q.contactBy) out.contactBy = 'Choose one';
  else if (q.contactBy === 'Phone' && !q.phone) out.phone = 'Enter the number to call';
  if (!q.make) out.make = 'Enter the make';
  if (!q.model) out.model = 'Enter the model';
  if (q.year && !/^\d{4}$/.test(q.year)) out.year = 'Enter a year, such as 2004';
  if (!q.use) out.use = 'Choose one';
  if (!q.acknowledged) out.acknowledged = 'Check this to send the request';
  return out;
}

details.addEventListener('submit', (event) => {
  event.preventDefault();
  const failure = $('[data-error]');
  failure.hidden = true;
  const q = { contactBy: '', ...values(details) };
  if (setProblems(details, problemsIn(q))) return;
  void busy(details, 'Sending', async () => {
    const reply = await ask('submit', { ...q, ...values(check), acknowledged: q.acknowledged === 'on', requestKey });
    if (reply.ok) {
      requestKey = newKey();
      $('[data-reference]').textContent = reply.reference;
      $('[data-sent-text]').textContent = `Thank you, ${q.name}. OptiSky has your request and will ${q.contactBy === 'Phone' ? 'call' : 'email'} you.`;
      details.reset();
      show('sent');
      return;
    }
    if (reply.problems && setProblems(details, reply.problems)) return;
    say(failure, reply.error ?? OFFLINE);
    failure.hidden = false;
  });
});

void start();
