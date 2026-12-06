// any button with data-close closes the dialog it's in
const STATE_KEY = 'course-registration-prototype:v1';
const GROUP_STATE_KEY = 'course-registration-prototype:group-session:v1';
const readSharedState = () => {
  try { return JSON.parse(localStorage.getItem(STATE_KEY) || 'null'); } catch (_) { return null; }
};
let sharedState = readSharedState();
function refreshCartSidebar() {
  const count = (sharedState && Array.isArray(sharedState.cart) ? sharedState.cart.length : 2);
  document.querySelectorAll('.cart-title').forEach((link) => { link.textContent = `Cart · Winter 2027 (${count})`; });
  const dashboardSummary = document.getElementById('dashboardCartSummary');
  if (dashboardSummary) dashboardSummary.textContent = `${count} course${count === 1 ? '' : 's'}`;
}
refreshCartSidebar();
window.addEventListener('storage', (event) => {
  if (event.key === STATE_KEY) { sharedState = readSharedState(); refreshCartSidebar(); }
});
function saveSharedState() {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(sharedState)); } catch (_) { /* storage may be unavailable in private browsing */ }
  refreshCartSidebar();
}
function ensureSharedState(defaults) {
  if (!sharedState) { sharedState = defaults; saveSharedState(); }
  return sharedState;
}
document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => btn.closest('dialog').close());
});

// small popup at the bottom of the screen, optional undo button
function toast(message, undo) {
  let box = document.getElementById('toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    document.body.appendChild(box);
  }
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = message;
  if (undo) {
    const b = document.createElement('button');
    b.textContent = 'Undo';
    b.addEventListener('click', () => { undo(); t.remove(); });
    t.appendChild(b);
  }
  box.appendChild(t);
  setTimeout(() => t.remove(), undo ? 7000 : 3500);
}

// ---------- ask ai drawer (on every page) ----------

// the drawer is added by js so every page gets it without copying html around
document.body.insertAdjacentHTML('beforeend', `
  <aside class="drawer" id="aiDrawer" aria-label="Ask AI" aria-hidden="true">
    <div class="drawer-head">
      <div>
        <span class="label">Answers use Winter 2027 sections</span>
        <h2>Ask AI</h2>
      </div>
      <button class="close" id="aiClose" aria-label="Close Ask AI">×</button>
    </div>
    <div class="drawer-body" id="aiBody" aria-live="polite">
      <p class="muted small">Ask about times, seats, prerequisites or workload for a course. Answers come from the published sections for the term in the header.</p>
      <div class="suggest">
        <button class="chip-btn">Is ANTH 100 offered at 8 AM?</button>
        <button class="chip-btn">What are the prerequisites for CPSC 441?</button>
        <button class="chip-btn">How heavy is CPSC 449?</button>
      </div>
    </div>
    <form class="drawer-foot" id="aiForm">
      <input id="aiInput" placeholder="Ask about a course…" autocomplete="off" aria-label="Your question">
      <button class="btn primary" type="submit">Ask</button>
    </form>
  </aside>`);

const drawer = document.getElementById('aiDrawer');
const aiBody = document.getElementById('aiBody');

function setDrawer(open) {
  drawer.classList.toggle('open', open);
  drawer.setAttribute('aria-hidden', String(!open));
  if (open) setTimeout(() => document.getElementById('aiInput').focus(), 150);
}

document.getElementById('ask-ai').addEventListener('click', () => setDrawer(!drawer.classList.contains('open')));
document.getElementById('aiClose').addEventListener('click', () => setDrawer(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setDrawer(false); });

// hard coded answers, picked by a few keywords
function answerFor(q) {
  const s = q.toLowerCase();
  if (s.includes('anth') && (s.includes('8') || s.includes('morning'))) {
    return '<b>No 08:00 lecture is listed for ANTH 100.</b> It has L01 Mon Wed Fri 09:00–09:50 and L02 Tue Thu 20:00–21:00.';
  }
  if (s.includes('441') && s.includes('prereq')) {
    return '<b>CPSC 441 needs CPSC 331.</b> You\'re taking CPSC 331 this term, so you\'ll be eligible once it\'s done.';
  }
  if (s.includes('449')) {
    return '<b>CPSC 449 is rated 4 / 5, a heavy workload</b>, based on 177 student ratings. It\'s only offered in Winter.';
  }
  if (s.includes('anth')) {
    return '<b>ANTH 100 in Winter 2027:</b> L01 Mon Wed Fri 09:00–09:50, L02 Tue Thu 20:00–21:00. Workload 2 / 5.';
  }
  return 'I can answer questions about a specific course. Try including a course code, like “Is ANTH 100 offered at 8 AM?”';
}

function ask(q) {
  aiBody.querySelectorAll('.suggest, .muted').forEach((el) => el.remove());
  aiBody.insertAdjacentHTML('beforeend', `<div class="msg me"></div>`);
  aiBody.lastElementChild.textContent = q;
  aiBody.insertAdjacentHTML('beforeend', '<div class="msg bot"><span class="dots"><i></i><i></i><i></i></span></div>');
  const bot = aiBody.lastElementChild;
  aiBody.scrollTop = aiBody.scrollHeight;

  // short pause so it feels like it's thinking
  setTimeout(() => {
    const code = (q.toUpperCase().match(/[A-Z]{4}\s?\d{3}/) || [])[0];
    bot.innerHTML = answerFor(q) +
      '<div class="src">Answer from Winter 2027 published sections. Check the sections before you enroll.</div>' +
      (code ? `<button class="btn small view-secs">View ${code.replace(/([A-Z]{4})(\d)/, '$1 $2')} sections</button>` : '');
    const v = bot.querySelector('.view-secs');
    if (v) {
      const pretty = code.replace(/([A-Z]{4})\s?(\d)/, '$1 $2');
      if (SECTIONS[pretty]) v.addEventListener('click', () => goToSections(pretty));
      else v.remove();
    }
    aiBody.scrollTop = aiBody.scrollHeight;
  }, 700);
}

document.getElementById('aiForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('aiInput');
  if (input.value.trim()) ask(input.value.trim());
  input.value = '';
});
aiBody.querySelectorAll('.chip-btn').forEach((b) => b.addEventListener('click', () => ask(b.textContent)));

// ---------- dashboard: plan a course ----------

const TERMS = {
  F26: 'Fall 2026', W27: 'Winter 2027', SP27: 'Spring 2027',
  SU27: 'Summer 2027', F27: 'Fall 2027', W28: 'Winter 2028'
};
const HEADER_TERM = 'W27';

// sample course info
const COURSES = {
  'CPSC 331': { title: 'Data Structures, Algorithms and Their Analysis', offered: ['Fall', 'Winter'], pts: 3 },
  'ANTH 100': { title: 'Introduction to Anthropology', offered: ['Fall', 'Winter'], pts: 2 },
  'CPSC 112': { title: 'Computing Tools for Problem Solving', offered: ['Fall', 'Winter'], pts: 1 },
  'CPSC 413': { title: 'Design and Analysis of Algorithms I', offered: ['Fall', 'Winter'], pts: 4 },
  'CPSC 441': { title: 'Computer Networks', offered: ['Fall', 'Winter'], pts: 3 },
  'CPSC 449': { title: 'Programming Paradigms', offered: ['Winter'], pts: 4 }
};

const termCard = (id) => document.querySelector(`.term[data-term="${id}"]`);
const chipFor = (code) => document.querySelector(`.course-chip[data-course="${code}"]`);
const termOf = (code) => { const c = chipFor(code); return c ? c.closest('.term').dataset.term : null; };

// a course can go in a term if it's offered that season and the term isn't already underway
function canPlan(code, term) {
  if (term === 'F26' || isAway(term)) return false;
  const season = TERMS[term].split(' ')[0];
  return COURSES[code].offered.includes(season);
}

// recount every term card + the still needed tags + the balance check
function refreshPlan() {
  document.querySelectorAll('.term').forEach((card) => {
    const chips = card.querySelectorAll('.course-chip');
    const pts = [...chips].reduce((sum, c) => sum + COURSES[c.dataset.course].pts, 0);
    const energy = Math.max(0, 100 - pts * 5);
    card.querySelector('.term-load').textContent = `${chips.length} course${chips.length === 1 ? '' : 's'} · ${pts} workload pts`;
    card.querySelector('.energy div').style.width = energy + '%';
    card.querySelector('.term-energy').textContent = `${energy}% remaining energy`;
    const box = card.querySelector('.term-courses');
    let empty = box.querySelector('.empty');
    if (!chips.length && !empty) box.insertAdjacentHTML('beforeend', '<span class="muted small empty">No courses planned</span>');
    if (chips.length && empty) empty.remove();

    // time away: stripe the term and flag anything planned in it
    const away = isAway(card.dataset.term);
    card.classList.toggle('away', away);
    const status = card.querySelector('.term-status');
    if (!status.dataset.original) status.dataset.original = status.textContent;
    status.textContent = away ? 'Time away' : status.dataset.original;
    chips.forEach((c) => c.classList.toggle('flag', away));
  });

  document.querySelectorAll('[data-need]').forEach((tag) => {
    const t = termOf(tag.dataset.need);
    if (t && isAway(t)) {
      tag.textContent = `⚠ Planned during time away (${TERMS[t]})`;
      tag.className = 'tag bad';
    } else {
      tag.textContent = t ? `Planned · ${TERMS[t]}` : 'Not planned';
      tag.className = t ? 'tag' : 'tag warn';
    }
  });

  // warning above the plan
  const alert = document.getElementById('awayAlert');
  const hit = coursesDuringAway();
  alert.hidden = !hit.length;
  alert.innerHTML = `<b>⚠ ${hit.length} course${hit.length === 1 ? ' is' : 's are'} planned during your time away:</b> ${hit.join(', ')}. Open each one and move it to a term you're on campus.`;

  // balance check compares the next two fall/winter terms you're on campus
  const pts = (id) => [...termCard(id).querySelectorAll('.course-chip')].reduce((s, c) => s + COURSES[c.dataset.course].pts, 0);
  const next = ['W27', 'F27', 'W28'].filter((id) => !isAway(id)).slice(0, 2);
  const balance = document.getElementById('balance');
  if (next.length < 2) {
    balance.textContent = 'Not enough terms on campus to compare';
  } else {
    const [a, b] = next; const pa = pts(a); const pb = pts(b); const diff = Math.abs(pa - pb);
    balance.innerHTML = `${TERMS[a]} ${pa} pts · ${TERMS[b]} ${pb} pts ` +
      (diff <= 2 ? '<span class="tag ok">Balanced</span>' : `<span class="tag warn">${pa > pb ? TERMS[a] : TERMS[b]} is ${diff} pts heavier</span>`);
  }
}

// put a course in a term (makes the chip if it's not on the plan yet)
function placeCourse(code, term) {
  let chip = chipFor(code);
  if (!chip) {
    chip = document.createElement('button');
    chip.className = 'course-chip';
    chip.dataset.course = code;
    chip.dataset.status = 'Planned';
    chip.addEventListener('click', () => openPlan(code));
  }
  const p = COURSES[code].pts;
  chip.innerHTML = `<b>${code}</b><span>${p} pt${p === 1 ? '' : 's'} · ${chip.dataset.status}</span>`;
  termCard(term).querySelector('.term-courses').appendChild(chip);
  const plan = {};
  document.querySelectorAll('.term').forEach((card) => { plan[card.dataset.term] = [...card.querySelectorAll('.course-chip')].map((c) => c.dataset.course); });
  ensureSharedState({}).plan = plan; saveSharedState();
  refreshPlan();
}

function removeCourse(code) {
  const chip = chipFor(code);
  if (chip) chip.remove();
  const plan = {}; document.querySelectorAll('.term').forEach((card) => { plan[card.dataset.term] = [...card.querySelectorAll('.course-chip')].map((c) => c.dataset.course); });
  ensureSharedState({}).plan = plan; saveSharedState();
  refreshPlan();
}

// fill and open the planning dialog for a course
const dlg = document.getElementById('planDialog');
let current = null;
let planReturnQuery = '';

function openPlan(code, returnQuery) {
  current = code;
  planReturnQuery = returnQuery || '';
  document.getElementById('planBack').hidden = !planReturnQuery;
  const c = COURSES[code];
  const now = termOf(code);
  document.getElementById('planTitle').textContent = `${code} · ${c.title}`;
  document.getElementById('planOffered').textContent = `Offered: ${c.offered.join(' + ')}`;
  document.getElementById('planWorkload').textContent = `Workload ${c.pts} / 5`;
  document.getElementById('planCurrent').innerHTML = now ? `Currently planned in <b>${TERMS[now]}</b>.` : 'Not planned in any term yet.';

  const select = document.getElementById('planTerm');
  select.innerHTML = Object.keys(TERMS).map((id) => {
    const why = id === 'F26' ? ' (in progress)' : isAway(id) ? ' (time away)' : !canPlan(code, id) ? ' (not offered)' : '';
    return `<option value="${id}" ${why ? 'disabled' : ''}>${TERMS[id]}${why}</option>`;
  }).join('');
  // default: where it already is, else the header term, else the first term that works
  const first = Object.keys(TERMS).find((id) => canPlan(code, id));
  select.value = now && now !== 'F26' ? now : canPlan(code, HEADER_TERM) ? HEADER_TERM : first;
  select.disabled = now === 'F26';

  updatePreview();
  dlg.showModal();
}

// update the numbers + buttons when the term changes
function updatePreview() {
  const term = document.getElementById('planTerm').value;
  const now = termOf(current);
  const chips = [...termCard(term).querySelectorAll('.course-chip')];
  let pts = chips.reduce((s, c) => s + COURSES[c.dataset.course].pts, 0);
  if (now !== term) pts += COURSES[current].pts;
  const energy = Math.max(0, 100 - pts * 5);

  document.getElementById('planPreview').innerHTML = now === 'F26'
    ? 'This course is in progress, so it can\'t be moved.'
    : `${TERMS[term]} would carry <b>${pts} workload points</b> · ${energy}% remaining energy.`;

  // peer eval fix: say clearly which term this dialog is planning for
  const note = document.getElementById('planNote');
  note.style.display = term !== HEADER_TERM && now !== 'F26' ? '' : 'none';
  note.innerHTML = `The header is set to ${TERMS[HEADER_TERM]}. This dialog plans for <b>${TERMS[term]}</b>.`;

  const place = document.getElementById('planPlace');
  place.disabled = now === term || now === 'F26';
  place.textContent = now && now !== term ? 'Move in plan' : 'Place in plan';
  // sections are only published for winter 2027
  const secBtn = document.getElementById('planSections');
  secBtn.hidden = !SECTIONS[current] && term === 'W27';
  secBtn.disabled = term !== 'W27';
  secBtn.textContent = term === 'W27' ? `Select sections for ${TERMS[term]}` : `${TERMS[term]} sections aren't out yet`;
}

// ---------- dashboard: plan time away ----------

const ORDER = Object.keys(TERMS);
let away = (sharedState && sharedState.away) || null; // { first, last } or null

function isAway(term) {
  if (!away) return false;
  const i = ORDER.indexOf(term);
  return i >= ORDER.indexOf(away.first) && i <= ORDER.indexOf(away.last);
}

function coursesDuringAway() {
  return ORDER.filter(isAway).flatMap((id) =>
    [...termCard(id).querySelectorAll('.course-chip')].map((c) => `${c.dataset.course} (${TERMS[id]})`));
}

const awayDlg = document.getElementById('awayDialog');

function updateAway() {
  const first = document.getElementById('awayFirst').value;
  const last = document.getElementById('awayLast').value;
  const bad = ORDER.indexOf(last) < ORDER.indexOf(first);
  const range = ORDER.filter((id) => ORDER.indexOf(id) >= ORDER.indexOf(first) && ORDER.indexOf(id) <= ORDER.indexOf(last));
  const hit = bad ? [] : range.flatMap((id) => [...termCard(id).querySelectorAll('.course-chip')].map((c) => `${c.dataset.course} (${TERMS[id]})`));

  document.getElementById('awaySummary').innerHTML = bad
    ? '<span class="bad-text">The last term has to be the same as or after the first term.</span>'
    : `${range.length} term${range.length === 1 ? '' : 's'} away (${TERMS[first]} to ${TERMS[last]}).`;
  const warn = document.getElementById('awayWarn');
  warn.style.display = hit.length ? '' : 'none';
  warn.innerHTML = `<b>${hit.length} planned course${hit.length === 1 ? '' : 's'} fall in this time:</b> ${hit.join(', ')}. They'll be flagged on your plan so you can move them.`;
  document.getElementById('awaySave').disabled = bad;
}

if (awayDlg) {
  document.getElementById('awayBtn').addEventListener('click', () => {
    if (away) {
      document.getElementById('awayFirst').value = away.first;
      document.getElementById('awayLast').value = away.last;
    }
    document.getElementById('awayRemove').style.display = away ? '' : 'none';
    updateAway();
    awayDlg.showModal();
  });
  document.getElementById('awayFirst').addEventListener('change', updateAway);
  document.getElementById('awayLast').addEventListener('change', updateAway);

  document.getElementById('awaySave').addEventListener('click', () => {
    const before = away;
    away = { first: document.getElementById('awayFirst').value, last: document.getElementById('awayLast').value };
    ensureSharedState({}).away = away; saveSharedState();
    awayDlg.close();
    document.getElementById('awayBtn').textContent = 'Edit time away';
    refreshPlan();
    toast(`Time away saved: ${TERMS[away.first]} to ${TERMS[away.last]}.`, () => {
      away = before;
      ensureSharedState({}).away = away; saveSharedState();
      document.getElementById('awayBtn').textContent = away ? 'Edit time away' : 'Plan time away';
      refreshPlan();
    });
  });

  document.getElementById('awayRemove').addEventListener('click', () => {
    const before = away;
    away = null;
    ensureSharedState({}).away = null; saveSharedState();
    awayDlg.close();
    document.getElementById('awayBtn').textContent = 'Plan time away';
    refreshPlan();
    toast('Time away removed.', () => {
      away = before;
      ensureSharedState({}).away = away; saveSharedState();
      document.getElementById('awayBtn').textContent = 'Edit time away';
      refreshPlan();
    });
  });
}

if (dlg) {
  document.getElementById('planTerm').addEventListener('change', updatePreview);

  document.getElementById('planBack').addEventListener('click', () => {
    const query = planReturnQuery;
    planReturnQuery = '';
    dlg.close();
    openPaletteWith(query);
  });

  document.getElementById('planPlace').addEventListener('click', () => {
    const code = current;
    const before = termOf(code);
    const term = document.getElementById('planTerm').value;
    placeCourse(code, term);
    dlg.close();
    toast(`${code} placed in ${TERMS[term]}.`, () => before ? placeCourse(code, before) : removeCourse(code));
  });

  document.getElementById('planSections').addEventListener('click', () => {
    dlg.close();
    goToSections(current);
  });

  document.querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', () => openPlan(b.dataset.plan)));
  document.querySelectorAll('.course-chip').forEach((b) => b.addEventListener('click', () => openPlan(b.dataset.course)));

  refreshPlan();
}

// ---------- enroll: submit, results, choose an alternative, retry ----------

// sample winter 2027 sections
const SECTIONS = {
  'CPSC 441': {
    title: 'Computer Networks',
    subName: 'Tutorial',
    lec: [
      { id: 'L01', days: 'TR', start: '11:00', end: '12:15', seats: 4 },
      { id: 'L02', days: 'MWF', start: '14:00', end: '14:50', seats: 28 }
    ],
    sub: [
      { id: 'T01', days: 'W', start: '16:00', end: '16:50', seats: 10 },
      { id: 'T02', days: 'R', start: '16:00', end: '16:50', seats: 8 }
    ]
  },
  'ANTH 100': {
    title: 'Introduction to Anthropology',
    subName: 'Tutorial',
    lec: [
      { id: 'L01', days: 'MWF', start: '09:00', end: '09:50', seats: 41 },
      { id: 'L02', days: 'TR', start: '20:00', end: '21:00', seats: 17 }
    ],
    sub: [
      { id: 'T01', days: 'W', start: '15:00', end: '15:50', seats: 9 },
      { id: 'T02', days: 'R', start: '16:00', end: '16:50', seats: 12 },
      { id: 'T03', days: 'T', start: '18:00', end: '18:50', seats: 6 }
    ]
  },
  'CPSC 112': {
    title: 'Computing Tools for Problem Solving',
    subName: 'Lab',
    lec: [
      // fills up during the first submission so the demo always shows the recovery flow
      { id: 'L01', days: 'MWF', start: '10:00', end: '10:50', seats: 2, fills: true },
      { id: 'L02', days: 'TR', start: '12:30', end: '13:45', seats: 18 }
    ],
    sub: [
      { id: 'B01', days: 'M', start: '14:00', end: '15:50', seats: 7 },
      { id: 'B02', days: 'R', start: '14:00', end: '15:50', seats: 11 }
    ]
  },
  'STAT 213': {
    title: 'Introduction to Statistics',
    subName: 'Tutorial',
    lec: [{ id: 'L02', days: 'TR', start: '17:00', end: '18:15', seats: 24 }],
    sub: [{ id: 'B02', days: 'W', start: '18:00', end: '18:50', seats: 12 }]
  }
};

// Migrate the prototype's visible sample plan on first Dashboard load.
if (document.querySelector('.term')) {
  const plan = {};
  document.querySelectorAll('.term').forEach((card) => { plan[card.dataset.term] = [...card.querySelectorAll('.course-chip')].map((c) => c.dataset.course); });
  const state = ensureSharedState({});
  if (!state.plan) { state.plan = plan; saveSharedState(); }
  Object.entries(state.plan).forEach(([term, codes]) => {
    const target = termCard(term); if (!target) return;
    target.querySelectorAll('.course-chip').forEach((chip) => chip.remove());
    (codes || []).forEach((code) => { if (COURSES[code]) placeCourse(code, term); });
  });
}

const DAY_NAMES = { M: 'Mon', T: 'Tue', W: 'Wed', R: 'Thu', F: 'Fri' };
const when = (s) => `${s.days.split('').map((d) => DAY_NAMES[d]).join(' ')} ${s.start}–${s.end}`;
const findSec = (code, id) => {
  const sections = SECTIONS[code];
  return sections ? [...sections.lec, ...sections.sub].find((s) => s.id === id) || null : null;
};
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

const SAMPLE_CART = [
  { code: 'ANTH 100', lec: 'L01', sub: 'T01', checked: true },
  { code: 'CPSC 112', lec: 'L01', sub: 'B01', checked: true }
];
let cart = (sharedState && sharedState.cart) || SAMPLE_CART.map((c) => ({ ...c }));
let enrolled = (sharedState && sharedState.enrolled) || [];
let results = (sharedState && sharedState.results) || null;
function syncPlanStatuses() {
  document.querySelectorAll('.course-chip').forEach((chip) => {
    if (chip.closest('.term')?.dataset.term === 'F26') return;
    const code = chip.dataset.course;
    const status = enrolled.some((course) => course.code === code) ? 'Enrolled'
      : cart.some((course) => course.code === code) ? 'In cart' : 'Planned';
    chip.dataset.status = status;
    chip.innerHTML = `<b>${code}</b><span>${COURSES[code].pts} pt${COURSES[code].pts === 1 ? '' : 's'} · ${status}</span>`;
  });
}
function persistEnrollment() {
  const state = ensureSharedState({}); state.cart = cart; state.enrolled = enrolled; state.results = results; saveSharedState();
  syncPlanStatuses();
}
syncPlanStatuses();

// do two sections overlap?
function overlaps(a, b) {
  return a.days.split('').some((d) => b.days.includes(d)) &&
    toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);
}

// what a section clashes with among the other courses in the cart / enrolled
function clashFor(code, sec) {
  for (const c of [...cart, ...enrolled]) {
    if (c.code === code) continue;
    for (const id of [c.lec, c.sub]) {
      const other = findSec(c.code, id);
      if (other && overlaps(sec, other)) return `${c.code} ${id}`;
    }
  }
  return null;
}

const seatTag = (s) => s.seats <= 0 ? '<span class="tag bad">Full</span>'
  : s.seats <= 5 ? `<span class="tag warn">${s.seats} seats left</span>` : `<span class="tag ok">${s.seats} open</span>`;

function renderEnroll() {
  // results
  const card = document.getElementById('resultsCard');
  card.hidden = !results;
  if (results) {
    document.getElementById('resultsTime').textContent = results.time;
    document.getElementById('resultsList').innerHTML = results.rows.map((r) => {
      const stillInCart = cart.find((c) => c.code === r.code);
      if (r.ok) return `<li><span class="mark ok">✓</span><div class="grow"><b>${r.code}</b> — ${r.earlier ? 'remains enrolled' : `<b>Enrolled</b> in ${r.lec} and ${r.sub}`}</div></li>`;
      return `<li><span class="mark bad">✕</span><div class="grow"><b>${r.code}</b> — <b>Not enrolled.</b> ${r.reason} Your course remains in the cart. <b>${r.alt} is available.</b>
        ${r.fixed ? `<div class="small ok-text">${r.fixed}</div>` : ''}</div>
        ${stillInCart && !r.fixed ? `<button class="btn small" data-alt="${r.code}">Choose alternative sections</button>` : ''}</li>`;
    }).join('');
  }

  // cart
  document.getElementById('cartCount').textContent = `(${cart.length})`;
  document.querySelectorAll('.cart-title').forEach((a) => { a.textContent = `Cart · Winter 2027 (${cart.length})`; });
  persistEnrollment();
  document.getElementById('cartList').innerHTML = cart.length ? cart.map((c) => {
    const lec = findSec(c.code, c.lec); const sub = findSec(c.code, c.sub);
    if (!lec || !sub) return `<li><div class="grow"><b>${c.code}</b><div class="small bad-text">Section information is unavailable. Remove this item and choose sections again.</div></div><button class="btn small" data-remove-cart="${c.code}">Remove</button></li>`;
    const clash = clashFor(c.code, lec) || clashFor(c.code, sub);
    return `<li>
      <input type="checkbox" data-pick="${c.code}" ${c.checked ? 'checked' : ''} aria-label="Select ${c.code}">
      <div class="grow">
        <b>${c.code}</b> <span class="muted">${SECTIONS[c.code].title}</span>
        <div class="small">${c.lec} ${when(lec)} · ${c.sub} ${when(sub)}</div>
        <div class="tags"><span class="tag ok">Eligible</span>
          ${lec.seats <= 0 ? `<span class="tag bad">${c.lec} full</span>` : lec.seats <= 5 ? `<span class="tag warn">${c.lec}: ${lec.seats} seats left</span>` : ''}
          ${clash ? `<span class="tag bad">⚠ Conflicts with ${clash}</span>` : ''}</div>
      </div>
      <button class="btn small" data-change="${c.code}">Change sections</button>
    </li>`;
  }).join('') : '<li class="muted">Your cart is empty — everything you submitted is resolved.</li>';

  const picked = cart.filter((c) => c.checked).length;
  const btn = document.getElementById('enrollBtn');
  if (!btn.dataset.busy) btn.textContent = `Enroll selected (${picked})`;
  btn.disabled = !picked || !!btn.dataset.busy;
  const all = document.getElementById('selectAll');
  all.checked = cart.length > 0 && picked === cart.length;
  all.disabled = !cart.length;

  // enrolled
  document.getElementById('enrolledCount').textContent = `(${enrolled.length})`;
  document.getElementById('enrolledList').innerHTML = enrolled.length ? enrolled.map((c) => `<li>
      <span class="mark ok">✓</span>
      <div class="grow"><b>${c.code}</b> <span class="muted">${SECTIONS[c.code]?.title || 'Course details unavailable'}</span>
        <div class="small">${c.lec} ${findSec(c.code, c.lec) ? when(findSec(c.code, c.lec)) : ''} · ${c.sub} ${findSec(c.code, c.sub) ? when(findSec(c.code, c.sub)) : ''}</div></div>
    </li>`).join('') : '<li class="muted small">Nothing yet.</li>';

  document.querySelectorAll('[data-pick]').forEach((cb) => cb.addEventListener('change', () => {
    cart.find((c) => c.code === cb.dataset.pick).checked = cb.checked;
    persistEnrollment();
    renderEnroll();
  }));
  document.querySelectorAll('[data-change]').forEach((b) => b.addEventListener('click', () => openSections(b.dataset.change, false)));
  document.querySelectorAll('[data-alt]').forEach((b) => b.addEventListener('click', () => openSections(b.dataset.alt, true)));
  document.querySelectorAll('[data-remove-cart]').forEach((b) => b.addEventListener('click', () => {
    cart = cart.filter((c) => c.code !== b.dataset.removeCart);
    persistEnrollment(); renderEnroll(); toast(`${b.dataset.removeCart} removed from your cart.`);
  }));
}

// fake submission: each course goes through on its own
function submitEnroll() {
  const btn = document.getElementById('enrollBtn');
  btn.dataset.busy = '1';
  btn.textContent = 'Submitting…';
  btn.disabled = true;

  setTimeout(() => {
    const already = enrolled.map((c) => c.code);
    const rows = [];
    cart.filter((c) => c.checked).forEach((c) => {
      const lec = findSec(c.code, c.lec);
      const sub = findSec(c.code, c.sub);
      if (!lec || !sub) {
        rows.push({ code: c.code, ok: false, reason: 'Section information is unavailable.', alt: 'a valid section' });
        return;
      }
      if (lec.fills) {
        lec.fills = false;
        lec.seats = 0;
        const alt = SECTIONS[c.code].lec.find((s) => s.seats > 0);
        rows.push({ code: c.code, ok: false, reason: `${c.lec} filled before submission.`, alt: alt.id });
      } else if (lec.seats <= 0) {
        const alt = SECTIONS[c.code].lec.find((s) => s.seats > 0);
        rows.push({ code: c.code, ok: false, reason: `${c.lec} is full.`, alt: alt.id });
      } else {
        lec.seats -= 1;
        enrolled.push({ code: c.code, lec: c.lec, sub: c.sub });
        rows.push({ code: c.code, ok: true, lec: c.lec, sub: c.sub });
      }
    });
    cart = cart.filter((c) => !enrolled.some((e) => e.code === c.code));
    cart.forEach((c) => { c.checked = rows.some((r) => r.code === c.code && !r.ok); });
    already.forEach((code) => rows.push({ code, ok: true, earlier: true }));
    results = { time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), rows };
    persistEnrollment();

    delete btn.dataset.busy;
    renderEnroll();
    const ok = rows.filter((r) => r.ok && !r.earlier).length;
    const total = rows.filter((r) => !r.earlier).length;
    toast(`${ok} of ${total} enrolled.${ok < total ? ' See the results for what to do next.' : ''}`);
    document.getElementById('resultsCard').focus();
  }, 1200);
}

// section picker, also used for choose alternative sections
const secDlg = document.getElementById('secDialog');
let secCode = null; let secPick = {}; let secAlt = false;

// open the section picker on the enroll page, or go there first
function goToSections(code) {
  if (secDlg) openSections(code);
  else location.href = `enroll.html?sections=${encodeURIComponent(code)}`;
}

function openSections(code, alt) {
  secCode = code; secAlt = alt;
  // a course not in the cart yet starts on the first open sections that don't clash
  const c = cart.find((x) => x.code === code) || {
    lec: (SECTIONS[code].lec.find((s) => s.seats > 0 && !clashFor(code, s)) || SECTIONS[code].lec[0]).id,
    sub: (SECTIONS[code].sub.find((s) => s.seats > 0 && !clashFor(code, s)) || SECTIONS[code].sub[0]).id
  };
  secPick = { lec: c.lec, sub: c.sub };
  // move off a full lecture straight away
  if (findSec(code, secPick.lec).seats <= 0) secPick.lec = SECTIONS[code].lec.find((s) => s.seats > 0).id;
  document.getElementById('secTitle').textContent = `${code} · ${SECTIONS[code].title}`;
  document.getElementById('secEyebrow').textContent = alt ? 'Choose an available alternative · Winter 2027' : 'Choose sections · Winter 2027';
  document.getElementById('secSubName').textContent = SECTIONS[code].subName;
  document.getElementById('secSave').textContent = alt ? 'Save alternative sections' : 'Save sections';
  renderSections();
  secDlg.showModal();
}

function renderSections() {
  const rows = (list, kind) => list.map((s) => {
    const full = s.seats <= 0;
    const clash = full ? null : clashFor(secCode, s);
    return `<label class="sec-row ${full ? 'is-full' : ''}">
      <input type="radio" name="${kind}" value="${s.id}" ${secPick[kind] === s.id ? 'checked' : ''} ${full ? 'disabled' : ''}>
      <b>${s.id}</b>
      <span>${when(s)}</span>
      <span class="sec-tags">${seatTag(s)} ${full ? '' : clash ? `<span class="tag bad">⚠ Conflicts with ${clash}</span>` : '<span class="tag">No conflict</span>'}</span>
    </label>`;
  }).join('');
  document.getElementById('secLec').innerHTML = rows(SECTIONS[secCode].lec, 'lec');
  document.getElementById('secSub').innerHTML = rows(SECTIONS[secCode].sub, 'sub');

  // peer eval fix: warn about conflicts before saving
  const clash = clashFor(secCode, findSec(secCode, secPick.lec)) || clashFor(secCode, findSec(secCode, secPick.sub));
  const warn = document.getElementById('secWarn');
  warn.style.display = clash ? '' : 'none';
  warn.innerHTML = `<b>⚠ Schedule conflict:</b> your pick overlaps ${clash}. Choose a section marked “No conflict”, or save it and fix it later.`;

  secDlg.querySelectorAll('input[type="radio"]').forEach((r) => r.addEventListener('change', () => {
    secPick[r.name] = r.value;
    renderSections();
  }));
}

if (secDlg) {
  document.getElementById('secSave').addEventListener('click', () => {
    const isNew = !cart.some((x) => x.code === secCode);
    if (isNew) cart.push({ code: secCode });
    const c = cart.find((x) => x.code === secCode);
    c.lec = secPick.lec; c.sub = secPick.sub; c.checked = true;
    if (secAlt && results) {
      const r = results.rows.find((x) => x.code === secCode);
      if (r) r.fixed = `${c.lec} + ${c.sub} saved — select it below and enroll again.`;
    }
    persistEnrollment();
    secDlg.close();
    renderEnroll();
    toast(secAlt ? `${secCode} now uses ${c.lec}. Only this course will be retried.`
      : isNew ? `${secCode} added to your cart with ${c.lec} + ${c.sub}.` : `${secCode} sections updated.`);
  });

  document.getElementById('enrollBtn').addEventListener('click', submitEnroll);
  document.getElementById('selectAll').addEventListener('change', (e) => {
    cart.forEach((c) => { c.checked = e.target.checked; });
    renderEnroll();
  });

  renderEnroll();
}

// ---------- schedule: views, drafts, compare, time blocks, import, travel ----------

// one course in a schedule: lecture + lab/tutorial with their times
const crs = (code, lec, lecDays, lecStart, lecEnd, sub, subDays, subStart, subEnd) => ({
  code, lec, sub,
  meetings: [
    { label: `${code} ${lec}`, days: lecDays, start: lecStart, end: lecEnd },
    { label: `${code} ${sub}`, days: subDays, start: subStart, end: subEnd }
  ]
});

// the cart schedule and two saved drafts
const VIEWS = {
  cart: {
    name: 'Cart schedule',
    courses: [
      crs('ANTH 100', 'L01', 'MWF', '09:00', '09:50', 'T01', 'W', '15:00', '15:50'),
      crs('CPSC 112', 'L01', 'MWF', '10:00', '10:50', 'B01', 'M', '14:00', '15:50')
    ]
  },
  afternoon: {
    name: 'Afternoon option',
    courses: [
      crs('ANTH 100', 'L01', 'MWF', '09:00', '09:50', 'T01', 'W', '15:00', '15:50'),
      crs('CPSC 112', 'L02', 'TR', '12:30', '13:45', 'B02', 'R', '14:00', '15:50'),
      crs('CPSC 441', 'L02', 'MWF', '14:00', '14:50', 'T02', 'R', '16:00', '16:50')
    ]
  },
  evening: {
    name: 'Evening option',
    courses: [
      crs('ANTH 100', 'L02', 'TR', '20:00', '21:00', 'T03', 'T', '18:00', '18:50'),
      crs('STAT 213', 'L02', 'TR', '17:00', '18:15', 'B02', 'W', '18:00', '18:50')
    ]
  }
};
const savedSchedules = sharedState && sharedState.schedules;
if (savedSchedules) ['afternoon', 'evening'].forEach((key) => { if (savedSchedules[key]) VIEWS[key].courses = savedSchedules[key]; });

// maya's schedule, shown dashed when comparing
const MAYA = [
  { label: 'NURS 287', day: 'M', start: '09:00', end: '11:50' },
  { label: 'NURS 289 clinical', day: 'W', start: '09:00', end: '14:50' },
  { label: 'BIOL 205', day: 'R', start: '10:00', end: '11:15' },
  { label: 'NURS 287 lab', day: 'F', start: '13:00', end: '15:50' }
];

let view = (sharedState && sharedState.scheduleView) || 'cart';
let comparing = false;
let travel = (sharedState && sharedState.travel) || { on: false, mode: 'Car', minutes: 45 };

let blocks = (sharedState && sharedState.blocks) || [
  { id: 1, title: 'Part-time job', day: 'T', start: '07:00', end: '10:00', from: 'manual' }
];
let nextId = (sharedState && sharedState.nextBlockId) || 2;
function persistSchedule() {
  const state = ensureSharedState({});
  state.schedules = { afternoon: VIEWS.afternoon.courses, evening: VIEWS.evening.courses };
  state.blocks = blocks; state.nextBlockId = nextId; state.travel = travel; state.scheduleView = view;
  state.cart = cart; state.enrolled = enrolled; state.results = results;
  saveSharedState();
}
function syncCartSchedule() {
  VIEWS.cart.courses = cart.filter((c) => SECTIONS[c.code] && c.lec && c.sub).map((c) => {
    const lec = findSec(c.code, c.lec), sub = findSec(c.code, c.sub);
    return crs(c.code, c.lec, lec.days, lec.start, lec.end, c.sub, sub.days, sub.start, sub.end);
  });
}

const GRID_START = 7; // 07:00
const HOUR_PX = 44;
const DAY_LONG = { M: 'Monday', T: 'Tuesday', W: 'Wednesday', R: 'Thursday', F: 'Friday' };

// one entry per day so classes and blocks can be compared the same way
const meetingsOf = (v) => VIEWS[v].courses.flatMap((c) => c.meetings.flatMap((m) => m.days.split('').map((d) => ({ label: m.label, day: d, start: m.start, end: m.end }))));
const classMeetings = () => meetingsOf(view);
const sameTime = (a, b) => a.day === b.day && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);
const campusDays = (v) => 'MTWRF'.split('').filter((d) => meetingsOf(v).some((m) => m.day === d));

// what changes if a draft replaces the cart
function diffWithCart(v) {
  const cart = VIEWS.cart.courses; const draft = VIEWS[v].courses;
  const add = draft.filter((d) => !cart.some((c) => c.code === d.code));
  const change = draft.filter((d) => cart.some((c) => c.code === d.code && (c.lec !== d.lec || c.sub !== d.sub)))
    .map((d) => ({ to: d, from: cart.find((c) => c.code === d.code) }));
  const remove = cart.filter((c) => !draft.some((d) => d.code === c.code));
  return { add, change, remove, same: !add.length && !change.length && !remove.length };
}

function drawSchedule() {
  syncCartSchedule();
  const classes = classMeetings();
  document.querySelectorAll('.day').forEach((col) => { col.innerHTML = ''; });
  // when comparing, your stuff takes the left 64% and maya's the rest
  const lane = comparing ? 64 : 100;

  const place = (item, kind, half) => {
    const top = (toMin(item.start) - GRID_START * 60) / 60 * HOUR_PX;
    const height = (toMin(item.end) - toMin(item.start)) / 60 * HOUR_PX - 2;
    const el = document.createElement(kind === 'personal' ? 'button' : 'div');
    el.className = `block ${kind}${item.conflict ? ' conflict' : ''}`;
    el.style.top = top + 'px';
    el.style.height = height + 'px';
    const left = kind === 'shared' ? 65 : half === 'right' ? lane / 2 : 0;
    const width = kind === 'shared' ? 34 : half ? lane / 2 : lane;
    el.style.left = `calc(${left}% + 3px)`;
    el.style.width = `calc(${width}% - 6px)`;
    el.style.right = 'auto';
    el.innerHTML = `<b>${item.label}</b>${item.start}–${item.end}${item.conflict ? '<em>⚠ Conflict</em>' : ''}`;
    if (kind === 'personal') el.addEventListener('click', () => openBlock(item.id));
    document.querySelector(`.day[data-day="${item.day}"]`).appendChild(el);
  };

  const clashes = [];
  classes.forEach((c) => {
    c.conflict = blocks.some((b) => sameTime(b, c)) || classes.some((o) => o !== c && o.label.slice(0, 8) !== c.label.slice(0, 8) && sameTime(o, c));
    place(c, 'class', blocks.some((b) => sameTime(b, c)) ? 'left' : '');
  });
  blocks.forEach((b) => {
    const hit = classes.filter((c) => sameTime(b, c));
    hit.forEach((c) => clashes.push(`${b.title} overlaps ${c.label} (${DAY_NAMES[b.day]} ${c.start}–${c.end})`));
    place({ ...b, label: b.title, conflict: hit.length > 0 }, 'personal', hit.length ? 'right' : '');
  });
  if (comparing) MAYA.forEach((m) => place({ ...m, label: `Maya · ${m.label}` }, 'shared'));

  // warning above the grid
  const alert = document.getElementById('conflictAlert');
  alert.hidden = !clashes.length;
  alert.innerHTML = `<b>⚠ ${clashes.length} schedule conflict${clashes.length === 1 ? '' : 's'}:</b> ${clashes.join('; ')}.`;

  // days you're both on campus
  const cmp = document.getElementById('compareAlert');
  cmp.hidden = !comparing;
  if (comparing) {
    const span = (list) => `${list.map((m) => m.start).sort()[0]}–${list.map((m) => m.end).sort().pop()}`;
    const both = campusDays(view).filter((d) => MAYA.some((m) => m.day === d));
    cmp.innerHTML = `<b>Comparing with Maya's Winter 2027.</b> You're both on campus ${both.length ? both.map((d) => DAY_NAMES[d]).join(', ') : 'on no days'}.` +
      (both.length ? `<ul class="plain">${both.map((d) => `<li><b>${DAY_NAMES[d]}</b> you ${span(classes.filter((m) => m.day === d))} · Maya ${span(MAYA.filter((m) => m.day === d))}</li>`).join('')}</ul>` : '');
  }

  // header + schedule list
  const diff = view === 'cart' ? null : diffWithCart(view);
  persistSchedule();
  document.getElementById('viewName').textContent = VIEWS[view].name;
  const status = document.getElementById('viewStatus');
  status.textContent = !diff || diff.same ? 'Matches cart' : 'Different from cart';
  status.className = !diff || diff.same ? 'pill' : 'pill warn';
  document.getElementById('updateCartBtn').hidden = !diff || diff.same;
  document.querySelectorAll('[data-view]').forEach((b) => {
    const v = b.dataset.view;
    b.classList.toggle('on', v === view);
    b.querySelector('small').textContent = v === 'cart'
      ? `${VIEWS.cart.courses.length} in cart · ${enrolled.length} enrolled`
      : `${VIEWS[v].courses.length} courses · ${diffWithCart(v).same ? 'matches cart' : 'different from cart'}`;
  });
  const maya = document.getElementById('mayaBtn');
  maya.classList.toggle('on', comparing);
  maya.querySelector('small').textContent = comparing ? 'Comparing · click to stop' : 'Compare on grid';

  // travel
  const days = campusDays(view).length;
  const mins = days * 2 * travel.minutes;
  document.getElementById('travelText').textContent = travel.on
    ? `${days} campus days · ${days * 2} trips · ${Math.floor(mins / 60)} h ${mins % 60} min a week by ${travel.mode.toLowerCase()}`
    : `${days} campus days · estimate off`;
  document.getElementById('travelBtn').textContent = travel.on ? 'Edit estimate' : 'Estimate travel';

  // time block list
  document.getElementById('blockCount').textContent = `(${blocks.length})`;
  document.getElementById('blockList').innerHTML = blocks.map((b) => `<li>
      <div><b>${b.title}</b><br><span class="muted small">${DAY_NAMES[b.day]} ${b.start}–${b.end}${b.from === 'calendar' ? ' · from calendar' : ''}</span></div>
      <div class="row-actions">
        <button class="btn small" data-edit="${b.id}">Edit</button>
        <button class="close" data-remove="${b.id}" aria-label="Remove ${b.title}">×</button>
      </div>
    </li>`).join('') || '<li class="muted small">No time blocks yet.</li>';
  document.querySelectorAll('[data-edit]').forEach((x) => x.addEventListener('click', () => openBlock(Number(x.dataset.edit))));
  document.querySelectorAll('[data-remove]').forEach((x) => x.addEventListener('click', () => removeBlock(Number(x.dataset.remove))));
}

function removeBlock(id) {
  const before = blocks.map((b) => ({ ...b }));
  const b = blocks.find((x) => x.id === id);
  blocks = blocks.filter((x) => x.id !== id);
  drawSchedule();
  toast(`${b.title} removed.`, () => { blocks = before; drawSchedule(); });
}

// add / edit dialog
const blockDlg = document.getElementById('blockDialog');
let editing = null;

function openBlock(id) {
  editing = id ? blocks.find((b) => b.id === id) : null;
  document.getElementById('blockTitle').textContent = editing ? 'Edit time block' : 'Add time block';
  document.getElementById('blockName').value = editing ? editing.title : '';
  document.getElementById('blockDay').value = editing ? editing.day : 'T';
  document.getElementById('blockStart').value = editing ? editing.start : '';
  document.getElementById('blockEnd').value = editing ? editing.end : '';
  document.getElementById('blockRemove').style.display = editing ? '' : 'none';
  checkBlock(false);
  blockDlg.showModal();
}

// returns the form values, or null if something's wrong
function checkBlock(showErrors) {
  const v = {
    title: document.getElementById('blockName').value.trim(),
    day: document.getElementById('blockDay').value,
    start: document.getElementById('blockStart').value,
    end: document.getElementById('blockEnd').value
  };
  let error = '';
  if (!v.title) error = 'Add a title.';
  else if (!v.start || !v.end) error = 'Set a start and end time.';
  else if (toMin(v.end) <= toMin(v.start)) error = 'End time has to be after the start time.';
  else if (toMin(v.start) < 7 * 60 || toMin(v.end) > 22 * 60) error = 'Times have to be between 07:00 and 22:00.';
  document.getElementById('blockError').textContent = showErrors ? error : '';

  // peer eval fix: warn about conflicts before saving
  const warn = document.getElementById('blockWarn');
  const hit = error ? [] : classMeetings().filter((c) => sameTime(v, c));
  warn.style.display = hit.length ? '' : 'none';
  warn.innerHTML = `<b>⚠ This overlaps ${hit.map((c) => `${c.label} (${c.start}–${c.end})`).join(', ')}.</b> You can still save it; the class will be marked as a conflict so you can pick another section.`;
  document.getElementById('blockSave').disabled = !!error;
  return error ? null : v;
}

if (blockDlg) {
  ['blockName', 'blockDay', 'blockStart', 'blockEnd'].forEach((id) =>
    document.getElementById(id).addEventListener('input', () => checkBlock(id === 'blockEnd' || id === 'blockStart')));

  document.getElementById('blockSave').addEventListener('click', () => {
    const v = checkBlock(true);
    if (!v) return;
    const before = blocks.map((b) => ({ ...b }));
    if (editing) Object.assign(editing, v);
    else blocks.push({ id: nextId++, from: 'manual', ...v });
    blockDlg.close();
    drawSchedule();
    toast(`${v.title} ${editing ? 'updated' : 'added'}: ${DAY_LONG[v.day]} ${v.start}–${v.end}.`, () => { blocks = before; drawSchedule(); });
  });

  document.getElementById('blockRemove').addEventListener('click', () => {
    blockDlg.close();
    removeBlock(editing.id);
  });
  document.getElementById('addBlockBtn').addEventListener('click', () => openBlock(null));
}

// calendar import
// pulls title, weekday(s) and times out of a .ics file
function readIcs(text) {
  const ICS_DAYS = { MO: 'M', TU: 'T', WE: 'W', TH: 'R', FR: 'F', SA: 'Sat', SU: 'Sun' };
  const JS_DAYS = ['Sun', 'M', 'T', 'W', 'R', 'F', 'Sat'];
  const events = text.split('BEGIN:VEVENT').slice(1);
  const out = [];
  events.forEach((ev) => {
    const get = (key) => { const m = ev.match(new RegExp(`^${key}[^:]*:(.*)$`, 'm')); return m ? m[1].trim() : ''; };
    const s = get('DTSTART').match(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);
    const e = get('DTEND').match(/T(\d{2})(\d{2})/);
    if (!s || !e) return;
    const start = `${s[4]}:${s[5]}`; const end = `${e[1]}:${e[2]}`;
    const byday = get('RRULE').match(/BYDAY=([A-Z,]+)/);
    const days = byday ? byday[1].split(',').map((d) => ICS_DAYS[d]) : [JS_DAYS[new Date(+s[1], +s[2] - 1, +s[3]).getDay()]];
    days.forEach((day) => out.push({
      title: get('SUMMARY') || 'Busy', day, start, end,
      ok: 'MTWRF'.includes(day) && day.length === 1 && toMin(start) >= 7 * 60 && toMin(end) <= 22 * 60
    }));
  });
  return out;
}

const importDlg = document.getElementById('importDialog');
let found = [];

function showFound(name) {
  document.getElementById('dropText').textContent = `📅 ${name}`;
  const good = found.filter((f) => f.ok);
  document.getElementById('importPreview').innerHTML = found.length
    ? `<p class="small"><b>${good.length} event${good.length === 1 ? '' : 's'} to import</b></p><ul class="small import-list">${found.map((f) =>
      `<li>${f.ok ? '✓' : '<span class="muted">skipped —</span>'} ${f.title} · ${DAY_NAMES[f.day] || f.day} ${f.start}–${f.end}${f.ok ? '' : ' <span class="muted">(weekend or outside 07:00–22:00)</span>'}</li>`).join('')}</ul>`
    : '<p class="small bad-text">No events found in that file. Make sure it\'s a calendar export (.ics).</p>';
  document.getElementById('importGo').disabled = !good.length;
}

if (importDlg) {
  document.getElementById('importBtn').addEventListener('click', () => {
    found = [];
    const importGo = document.getElementById('importGo');
    delete importGo.dataset.busy;
    document.getElementById('dropText').innerHTML = '<b>Drop a .ics file here</b> or click to choose one';
    document.getElementById('importPreview').innerHTML = '';
    importGo.disabled = true;
    importDlg.showModal();
  });

  const readFile = (file) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => { found = readIcs(String(r.result)); showFound(file.name); };
    r.readAsText(file);
  };
  document.getElementById('icsFile').addEventListener('change', (e) => readFile(e.target.files[0]));
  const zone = document.getElementById('dropZone');
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('over'); readFile(e.dataTransfer.files[0]); });

  document.getElementById('importGo').addEventListener('click', () => {
    const importGo = document.getElementById('importGo');
    if (importGo.disabled || importGo.dataset.busy) return;
    importGo.dataset.busy = '1';
    importGo.disabled = true;
    const before = blocks.map((b) => ({ ...b }));
    const add = found.filter((f) => f.ok);
    add.forEach((f) => blocks.push({ id: nextId++, title: f.title, day: f.day, start: f.start, end: f.end, from: 'calendar' }));
    importDlg.close();
    drawSchedule();
    toast(`${add.length} event${add.length === 1 ? '' : 's'} imported as time blocks.`, () => { blocks = before; drawSchedule(); });
  });
}

// switching schedules + comparing
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
  view = b.dataset.view;
  drawSchedule();
}));
const mayaBtn = document.getElementById('mayaBtn');
if (mayaBtn) mayaBtn.addEventListener('click', () => { comparing = !comparing; drawSchedule(); });

// update cart from a draft
const updateDlg = document.getElementById('updateDialog');
if (updateDlg) {
  const secs = (c) => `${c.lec} + ${c.sub}`;
  document.getElementById('updateCartBtn').addEventListener('click', () => {
    const d = diffWithCart(view);
    document.getElementById('updateEyebrow').textContent = `“${VIEWS[view].name}” → Winter 2027 cart`;
    document.getElementById('updateDiff').innerHTML = `
      <li><b>Add</b> ${d.add.length ? d.add.map((c) => `${c.code} (${secs(c)})`).join(', ') : '<span class="muted">nothing</span>'}</li>
      <li><b>Change sections</b> ${d.change.length ? d.change.map((x) => `${x.to.code}: ${secs(x.from)} → ${secs(x.to)}`).join(', ') : '<span class="muted">nothing</span>'}</li>
      <li><b>Remove</b> ${d.remove.length ? d.remove.map((c) => c.code).join(', ') : '<span class="muted">nothing</span>'}</li>`;
    updateDlg.showModal();
  });
  document.getElementById('updateGo').addEventListener('click', () => {
    const before = cart.map((c) => ({ ...c }));
    const draft = VIEWS[view].courses;
    cart = draft.filter((c) => SECTIONS[c.code]).map((c) => ({ code: c.code, lec: c.lec, sub: c.sub, checked: true }));
    updateDlg.close();
    persistEnrollment();
    drawSchedule();
    toast(`Cart updated from “${VIEWS[view].name}”.`, () => { cart = before; persistEnrollment(); drawSchedule(); });
  });
}

// weekly travel
const travelDlg = document.getElementById('travelDialog');
function travelPreview() {
  const on = document.getElementById('travelOn').checked;
  const mins = Number(document.getElementById('travelMin').value);
  const ok = mins >= 1 && mins <= 240;
  document.getElementById('travelMode').disabled = !on;
  document.getElementById('travelMin').disabled = !on;
  const days = campusDays(view).length; const total = days * 2 * mins;
  const p = document.getElementById('travelPreview');
  p.style.display = on ? '' : 'none';
  p.innerHTML = ok
    ? `${days} campus days · ${days * 2} trips · <b>${Math.floor(total / 60)} h ${total % 60} min a week</b> by ${document.getElementById('travelMode').value.toLowerCase()}`
    : '<span class="bad-text">Enter between 1 and 240 minutes.</span>';
  document.getElementById('travelSave').disabled = on && !ok;
}
if (travelDlg) {
  document.getElementById('travelBtn').addEventListener('click', () => {
    document.getElementById('travelEyebrow').textContent = VIEWS[view].name;
    document.getElementById('travelOn').checked = true;
    document.getElementById('travelMode').value = travel.mode;
    document.getElementById('travelMin').value = travel.minutes;
    travelPreview();
    travelDlg.showModal();
  });
  ['travelOn', 'travelMode', 'travelMin'].forEach((id) => document.getElementById(id).addEventListener('input', travelPreview));
  document.getElementById('travelSave').addEventListener('click', () => {
    travel = { on: document.getElementById('travelOn').checked, mode: document.getElementById('travelMode').value, minutes: Number(document.getElementById('travelMin').value) };
    persistSchedule();
    travelDlg.close();
    drawSchedule();
    toast(travel.on ? 'Travel estimate saved.' : 'Travel estimate turned off.');
  });
}

if (document.getElementById('blockList')) drawSchedule();

// ---------- group enrollment: create / join, proposal, leave, review, enroll ----------

const groupView = document.getElementById('groupView');

// step: start | member | mentor | review | done | left
let step = 'start';
let role = null; // 'member' (wei) or 'mentor' (omar)
let proposal = [];
let members = [];
let omarDone = false;
let reviewPick = {};
let reviewSections = {};
let reviewEditDraft = {};
let groupResults = null;
let joinError = '';
const timers = [];
function readGroupState() {
  try {
    const stored = sessionStorage.getItem(GROUP_STATE_KEY);
    if (stored) return JSON.parse(stored);
  } catch (_) { /* fall back to the legacy shared demo session */ }
  if (sharedState && sharedState.group) {
    const legacy = sharedState.group;
    try {
      sessionStorage.setItem(GROUP_STATE_KEY, JSON.stringify(legacy));
      delete sharedState.group;
      saveSharedState();
    } catch (_) { /* retain the legacy record if tab storage is unavailable */ }
    return legacy;
  }
  return null;
}
const savedGroupState = readGroupState();
if (savedGroupState) {
  ({ step = 'start', role = null, proposal = [], members = [], omarDone = false, reviewPick = {}, reviewSections = {}, reviewEditDraft = {}, groupResults = null } = savedGroupState);
}
function persistGroup() {
  const state = ensureSharedState({});
  const group = { step, role, proposal, members, omarDone, reviewPick, reviewSections, reviewEditDraft, groupResults };
  try {
    sessionStorage.setItem(GROUP_STATE_KEY, JSON.stringify(group));
    if (state.group) { delete state.group; saveSharedState(); }
  } catch (_) {
    state.group = group;
    saveSharedState();
  }
}

const OMAR_PROPOSAL = [
  { code: 'ANTH 100', lec: 'L01', sub: 'T02' },
  { code: 'CPSC 112', lec: 'L01', sub: 'B01' }
];
// what's already in your own cart, so the review can point out differences
const MY_CART = { 'ANTH 100': 'L01 + T01' };

const courseLine = (c) => `${c.lec} ${when(findSec(c.code, c.lec))} · ${c.sub} ${when(findSec(c.code, c.sub))}`;
const later = (ms, fn) => timers.push(setTimeout(fn, ms));
const stopTimers = () => { timers.forEach(clearTimeout); timers.length = 0; };
// A reload keeps the demo session usable; resume the scripted member completion step.
if (groupView && step === 'member' && !omarDone) later(1200, () => {
  omarDone = true;
  if (members[0]) members[0].status = 'Mentor · finished planning';
  renderGroup();
});

function memberList() {
  return `<section class="card">
    <h2>Members (${members.length})</h2>
    <ul class="members">${members.map((m) => `<li>
      <span class="avatar ${m.mentor ? 'mentor' : ''}">${m.name[0]}</span>
      <div class="grow"><b>${m.name}</b><br><span class="muted small">${m.status}</span></div>
    </li>`).join('')}</ul>
  </section>`;
}

function proposalList(editable) {
  if (!proposal.length) return '<p class="muted small">No courses yet. Add the ones everyone should take together.</p>';
  return `<ul class="enroll-list">${proposal.map((c) => {
    const mine = MY_CART[c.code];
    const lec = findSec(c.code, c.lec);
    return `<li>
      <div class="grow">
        <b>${c.code}</b> <span class="muted">${SECTIONS[c.code].title}</span>
        <div class="small">${courseLine(c)}</div>
        <div class="tags"><span class="tag ok">Eligible</span>
          ${lec.seats <= 5 ? `<span class="tag warn">${c.lec}: ${lec.seats} seats left</span>` : ''}
          ${!editable && mine ? `<span class="tag">Already in your cart (${mine})</span>` : ''}</div>
      </div>
      ${editable ? `<button class="close" data-unpropose="${c.code}" aria-label="Remove ${c.code}">×</button>` : ''}
    </li>`;
  }).join('')}</ul>`;
}

function renderGroup() {
  persistGroup();
  let html = '';

  if (step === 'start') {
    html = `<section class="card">
      <h2>Start or join a session</h2>
      <p class="muted small">A mentor creates a session and shares the code. Everyone else joins with it and follows the mentor's proposal.</p>
      <div class="join-row">
        <button class="btn primary" id="createBtn">Create session</button>
        <span class="or">or</span>
        <input type="text" id="joinCode" placeholder="Session code" aria-label="Session code" maxlength="8">
        <button class="btn" id="joinBtn">Join session</button>
      </div>
      ${joinError ? `<p class="small bad-text">${joinError}</p>` : ''}
    </section>`;
  }

  if (step === 'member') {
    html = `<div class="group-layout">
      <section class="card">
        <div class="card-head">
          <h2>Omar's shared proposal</h2>
          <span class="small">Session <span class="code">PLAN27</span></span>
        </div>
        <div class="notice">You're following Omar's selection. <b>Personal carts stay separate</b> — nothing is added to your cart until you review and confirm.</div>
        ${proposalList(false)}
        <p class="small ${omarDone ? 'ok-text' : 'muted'}">${omarDone ? '✓ Omar finished shared planning. Your personal review is ready.' : 'Waiting for Omar to finish shared planning…'}</p>
        <div class="actions">
          <button class="btn" id="leaveBtn">Leave / continue independently</button>
          <button class="btn primary" id="reviewBtn" ${omarDone ? '' : 'disabled'}>Review my selections</button>
        </div>
      </section>
      <aside>${memberList()}</aside>
    </div>`;
  }

  if (step === 'mentor') {
    html = `<div class="group-layout">
      <section class="card">
        <div class="card-head">
          <h2>Your shared proposal</h2>
          <span class="small">Session <span class="code">PLAN27</span>
            <span class="copy-code-wrap">
              <button type="button" class="copy-code-btn" id="copyBtn" aria-label="Copy session code PLAN27" aria-describedby="copyCodeTooltip">
                <svg aria-hidden="true" viewBox="0 0 16 16" focusable="false">
                  <rect x="5" y="5" width="9" height="10" rx="1"></rect>
                  <path d="M11 3V2a1 1 0 0 0-1-1H2a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h1"></path>
                </svg>
              </button>
              <span class="copy-code-tooltip" id="copyCodeTooltip" role="tooltip">Copy session code</span>
            </span>
          </span>
        </div>
        <div class="notice">Members see this list as you build it. <b>Personal carts stay separate</b> — everyone confirms their own enrollment.</div>
        ${proposalList(true)}
        <div class="actions">
          <button class="btn" id="addBtn">+ Add course</button>
          <button class="btn primary" id="finishBtn" ${proposal.length ? '' : 'disabled'}>Finish group session</button>
        </div>
      </section>
      <aside>${memberList()}</aside>
    </div>`;
  }

  if (step === 'review') {
    const picked = proposal.filter((c) => reviewPick[c.code]).length;
    html = `<section class="card">
      <div class="card-head">
        <h2>Your personal review</h2>
        <span class="muted small">From session PLAN27</span>
      </div>
      <p class="small">Choose which courses from the proposal you want. Only the ones you tick are enrolled, and only for you.</p>
      <ul class="enroll-list">${proposal.map((c) => {
        const sections = reviewSections[c.code] || c;
        const mine = MY_CART[c.code];
        const diff = mine && mine !== `${sections.lec} + ${sections.sub}`;
        return `<li>
          <input type="checkbox" data-review="${c.code}" ${reviewPick[c.code] ? 'checked' : ''} aria-label="Select ${c.code}">
          <div class="grow">
            <b>${c.code}</b> <span class="muted">${SECTIONS[c.code].title}</span>
            <div class="small">${sections.lec} ${when(findSec(c.code, sections.lec))} · ${sections.sub} ${when(findSec(c.code, sections.sub))}</div>
            ${diff ? `<div class="small">Your cart has ${mine}. Enrolling uses your selected sections (${sections.lec} + ${sections.sub}).</div>` : ''}
          </div>
        </li>`;
      }).join('')}</ul>
      <div class="enroll-bar">
        <button class="btn" id="noEnrollBtn">Leave without enrolling</button>
        <span class="grow"></span>
        <button class="btn" id="editSelectionsBtn">Edit my selections</button>
        <button class="btn primary" id="groupEnrollBtn" ${picked ? '' : 'disabled'}>Enroll selected (${picked})</button>
      </div>
    </section>`;
  }

  if (step === 'done') {
    html = `<section class="card" id="groupResults" tabindex="-1">
      <div class="card-head"><h2>Enrollment results</h2><span class="muted small">Session PLAN27 has ended for you</span></div>
      <ul class="enroll-list">${groupResults.map((r) => r.ok
        ? `<li><span class="mark ok">✓</span><div class="grow"><b>${r.code}</b> — <b>Enrolled</b> in ${r.lec} and ${r.sub}</div></li>`
        : `<li><span class="mark bad">✕</span><div class="grow"><b>${r.code}</b> — <b>Not enrolled.</b> ${r.lec} filled before submission. It's in your cart so you can pick another section.</div>
            <a class="btn small" href="enroll.html">Go to Enroll</a></li>`).join('')}</ul>
      <div class="actions"><button class="btn" id="restartBtn">Start or join another session</button></div>
    </section>`;
  }

  if (step === 'left') {
    html = `<section class="card">
      <h2>You left session PLAN27</h2>
      <p class="small">${role === 'kept'
        ? 'Omar\'s proposal (ANTH 100 L01 + T02, CPSC 112 L01 + B01) was added to your cart. You can change sections and enroll on your own.'
        : 'Your cart wasn\'t changed.'}</p>
      <div class="actions">
        <button class="btn" id="restartBtn">Start or join another session</button>
        ${role === 'kept' ? '<a class="btn primary" href="enroll.html">Go to Enroll</a>' : ''}
      </div>
    </section>`;
  }

  groupView.innerHTML = html;
  wireGroup();
}

function wireGroup() {
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };

  on('createBtn', () => {
    role = 'mentor'; step = 'mentor'; proposal = [];
    members = [{ name: 'Omar (you)', status: 'Mentor · editing proposal', mentor: true }];
    // members join over a few seconds
    [['Lina', 1500], ['Marcus', 3000], ['Wei', 4500]].forEach(([name, ms]) => later(ms, () => {
      members.push({ name, status: 'Following' });
      toast(`${name} joined the session.`);
      if (step === 'mentor') renderGroup();
    }));
    renderGroup();
  });

  on('joinBtn', () => {
    const code = document.getElementById('joinCode').value.trim().toUpperCase();
    if (code !== 'PLAN27') {
      joinError = code ? `No session found with code “${code}”. Check the code with your mentor.` : 'Enter the session code your mentor shared.';
      renderGroup();
      return;
    }
    joinError = ''; role = 'member'; step = 'member'; omarDone = false;
    proposal = OMAR_PROPOSAL.map((c) => ({ ...c }));
    members = [
      { name: 'Omar', status: 'Mentor · editing proposal', mentor: true },
      { name: 'Wei (you)', status: 'Following' },
      { name: 'Lina', status: 'Following' },
      { name: 'Marcus', status: 'Following' }
    ];
    // omar wraps up after a few seconds
    later(5000, () => {
      omarDone = true;
      members[0].status = 'Mentor · finished planning';
      toast('Omar finished shared planning. Your review is ready.');
      if (step === 'member') renderGroup();
    });
    renderGroup();
  });
  const codeBox = document.getElementById('joinCode');
  if (codeBox) codeBox.addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('joinBtn').click(); });

  on('copyBtn', () => {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      toast('Clipboard unavailable. Copy PLAN27 manually.');
      return;
    }
    Promise.resolve()
      .then(() => navigator.clipboard.writeText('PLAN27'))
      .then(() => toast('Session code PLAN27 copied.'))
      .catch(() => toast('Could not copy the code. Copy PLAN27 manually.'));
  });
  on('addBtn', openAdd);
  on('finishBtn', () => document.getElementById('finishDialog').showModal());
  on('leaveBtn', () => document.getElementById('leaveDialog').showModal());
  on('reviewBtn', startReview);
  on('noEnrollBtn', () => document.getElementById('noEnrollDialog').showModal());
  on('editSelectionsBtn', openReviewEdit);
  on('restartBtn', resetGroupFlow);
  on('groupEnrollBtn', groupEnroll);

  groupView.querySelectorAll('[data-unpropose]').forEach((b) => b.addEventListener('click', () => {
    const before = proposal.map((c) => ({ ...c }));
    proposal = proposal.filter((c) => c.code !== b.dataset.unpropose);
    renderGroup();
    toast(`${b.dataset.unpropose} removed from the proposal.`, () => { proposal = before; renderGroup(); });
  }));
  groupView.querySelectorAll('[data-review]').forEach((cb) => cb.addEventListener('change', () => {
    reviewPick[cb.dataset.review] = cb.checked;
    renderGroup();
  }));
}

function startReview() {
  stopTimers();
  reviewPick = {};
  reviewSections = {};
  proposal.forEach((c) => {
    reviewPick[c.code] = true;
    reviewSections[c.code] = { lec: c.lec, sub: c.sub };
  });
  step = 'review';
  persistGroup();
  renderGroup();
}

function resetGroupFlow() {
  stopTimers();
  step = 'start'; role = null; proposal = []; members = []; omarDone = false;
  reviewPick = {}; reviewSections = {}; reviewEditDraft = {}; groupResults = null; joinError = '';
  persistGroup();
  renderGroup();
}

function openReviewEdit() {
  const courseSelect = document.getElementById('reviewEditCourse');
  reviewEditDraft = {};
  proposal.forEach((c) => {
    reviewEditDraft[c.code] = { ...(reviewSections[c.code] || c) };
  });
  courseSelect.innerHTML = proposal.map((c) => `<option value="${c.code}">${c.code} · ${SECTIONS[c.code].title}</option>`).join('');
  courseSelect.value = proposal[0].code;
  renderReviewEditOptions();
  document.getElementById('reviewEditDialog').showModal();
}

function renderReviewEditOptions() {
  const code = document.getElementById('reviewEditCourse').value;
  const current = reviewEditDraft[code];
  const fillOptions = (sections, selectedId) => {
    const currentSection = sections.find((section) => section.id === selectedId && section.seats > 0);
    const firstAvailable = sections.find((section) => section.seats > 0);
    return {
      html: sections.map((section) => `<option value="${section.id}" ${section.seats <= 0 ? 'disabled' : ''}>${section.id} · ${when(section)} (${section.seats > 0 ? `${section.seats} seats open` : 'Full'})</option>`).join(''),
      value: currentSection ? currentSection.id : firstAvailable ? firstAvailable.id : sections[0].id
    };
  };
  const lecOptions = fillOptions(SECTIONS[code].lec, current.lec);
  const subOptions = fillOptions(SECTIONS[code].sub, current.sub);
  const lecSelect = document.getElementById('reviewEditLec');
  const subSelect = document.getElementById('reviewEditSub');
  lecSelect.innerHTML = lecOptions.html;
  subSelect.innerHTML = subOptions.html;
  lecSelect.value = lecOptions.value;
  subSelect.value = subOptions.value;
  document.getElementById('reviewEditSubName').textContent = SECTIONS[code].subName;
  updateReviewEditWarning();
}

function updateReviewEditWarning() {
  const code = document.getElementById('reviewEditCourse').value;
  const selected = [document.getElementById('reviewEditLec').value, document.getElementById('reviewEditSub').value];
  reviewEditDraft[code] = { lec: selected[0], sub: selected[1] };
  const groupCodes = new Set(proposal.map((course) => course.code));
  const otherCourses = [
    ...cart.filter((course) => course.code !== code && !groupCodes.has(course.code)),
    ...proposal.filter((course) => course.code !== code)
  ];
  let conflict = null;

  for (const sectionId of selected) {
    const section = findSec(code, sectionId);
    for (const course of otherCourses) {
      const current = reviewEditDraft[course.code] || reviewSections[course.code] || course;
      for (const otherId of [current.lec, current.sub]) {
        if (overlaps(section, findSec(course.code, otherId))) {
          conflict = `${course.code} ${otherId}`;
          break;
        }
      }
      if (conflict) break;
    }
    if (conflict) break;
  }

  const warning = document.getElementById('reviewEditWarn');
  warning.hidden = !conflict;
  warning.textContent = conflict ? `Schedule conflict: your selection overlaps ${conflict}. You can still save it and change it later.` : '';
}

function groupEnroll() {
  const btn = document.getElementById('groupEnrollBtn');
  btn.disabled = true;
  btn.textContent = 'Submitting…';
  setTimeout(() => {
    // same scripted outcome as the enroll page: cpsc 112 l01 fills first
    groupResults = proposal.filter((c) => reviewPick[c.code]).map((c) => {
      const sections = reviewSections[c.code] || c;
      return { ...c, ...sections, ok: !(c.code === 'CPSC 112' && sections.lec === 'L01') };
    });
    // Keep scripted outcomes visible across pages/reloads; failed proposal items remain cart choices.
    groupResults.filter((r) => r.ok).forEach((r) => {
      enrolled = enrolled.filter((c) => c.code !== r.code);
      enrolled.push({ code: r.code, lec: r.lec, sub: r.sub });
      cart = cart.filter((c) => c.code !== r.code);
    });
    groupResults.filter((r) => !r.ok).forEach((r) => {
      const existing = cart.find((c) => c.code === r.code);
      if (existing) Object.assign(existing, { lec: r.lec, sub: r.sub, checked: true });
      else cart.push({ code: r.code, lec: r.lec, sub: r.sub, checked: true });
    });
    results = {
      time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      rows: groupResults.map((r) => r.ok
        ? { code: r.code, ok: true, lec: r.lec, sub: r.sub }
        : { code: r.code, ok: false, reason: `${r.lec} filled before submission.`, alt: SECTIONS[r.code].lec.find((s) => s.seats > 0)?.id || r.lec })
    };
    persistEnrollment();
    step = 'done';
    renderGroup();
    const ok = groupResults.filter((r) => r.ok).length;
    toast(`${ok} of ${groupResults.length} enrolled.`);
    document.getElementById('groupResults').focus();
  }, 1200);
}

// add course dialog (mentor)
const addDlg = document.getElementById('addDialog');

function fillAddSections() {
  const code = document.getElementById('addCourse').value;
  const opt = (s) => `<option value="${s.id}">${s.id} · ${when(s)}</option>`;
  document.getElementById('addLec').innerHTML = SECTIONS[code].lec.map(opt).join('');
  document.getElementById('addSub').innerHTML = SECTIONS[code].sub.map(opt).join('');
  document.getElementById('addSubName').textContent = SECTIONS[code].subName;
  checkAdd();
}

// peer eval fix: warn about conflicts with the rest of the proposal before adding
function checkAdd() {
  const code = document.getElementById('addCourse').value;
  const picks = [findSec(code, document.getElementById('addLec').value), findSec(code, document.getElementById('addSub').value)];
  let clash = null;
  proposal.filter((c) => c.code !== code).forEach((c) => [c.lec, c.sub].forEach((id) => {
    picks.forEach((p) => { if (!clash && overlaps(p, findSec(c.code, id))) clash = `${c.code} ${id}`; });
  }));
  const warn = document.getElementById('addWarn');
  warn.style.display = clash ? '' : 'none';
  warn.innerHTML = `<b>⚠ Schedule conflict:</b> this overlaps ${clash} in the proposal. Pick other sections, or add it and fix it later.`;
  document.getElementById('addGo').textContent = proposal.some((c) => c.code === code) ? 'Update in proposal' : 'Add to proposal';
}

function openAdd() {
  fillAddSections();
  addDlg.showModal();
}

if (groupView) {
  document.getElementById('reviewEditCourse').addEventListener('change', renderReviewEditOptions);
  ['reviewEditLec', 'reviewEditSub'].forEach((id) => {
    document.getElementById(id).addEventListener('change', updateReviewEditWarning);
  });
  document.getElementById('saveReviewSelections').addEventListener('click', () => {
    reviewSections = {};
    Object.keys(reviewEditDraft).forEach((courseCode) => {
      reviewSections[courseCode] = { ...reviewEditDraft[courseCode] };
    });
    document.getElementById('reviewEditDialog').close();
    renderGroup();
    toast('Your selections were updated.');
  });

  document.getElementById('addCourse').addEventListener('change', fillAddSections);
  document.getElementById('addLec').addEventListener('change', checkAdd);
  document.getElementById('addSub').addEventListener('change', checkAdd);
  document.getElementById('addGo').addEventListener('click', () => {
    const c = { code: document.getElementById('addCourse').value, lec: document.getElementById('addLec').value, sub: document.getElementById('addSub').value };
    const i = proposal.findIndex((x) => x.code === c.code);
    if (i >= 0) proposal[i] = c; else proposal.push(c);
    addDlg.close();
    renderGroup();
    toast(`${c.code} ${c.lec} + ${c.sub} added. Members see it right away.`);
  });

  document.getElementById('finishGo').addEventListener('click', () => {
    document.getElementById('finishDialog').close();
    members.forEach((m) => { if (!m.mentor) m.status = 'Reviewing'; });
    toast('Shared planning finished. Everyone gets their own review.');
    startReview();
  });

  document.getElementById('leaveKeep').addEventListener('click', () => {
    document.getElementById('leaveDialog').close();
    proposal.forEach((c) => { const existing = cart.find((x) => x.code === c.code); if (existing) Object.assign(existing, c); else cart.push({ ...c, checked: true }); });
    persistEnrollment();
    stopTimers(); role = 'kept'; step = 'left';
    renderGroup();
    toast('Omar\'s proposal was added to your cart.');
  });
  document.getElementById('leaveDrop').addEventListener('click', () => {
    document.getElementById('leaveDialog').close();
    stopTimers(); role = 'dropped'; step = 'left';
    renderGroup();
    toast('Left the session. Your cart wasn\'t changed.');
  });
  document.getElementById('confirmNoEnrollBtn').addEventListener('click', () => {
    document.getElementById('noEnrollDialog').close();
    stopTimers(); role = 'dropped'; step = 'left';
    renderGroup();
    toast('Left the session. Your cart wasn\'t changed.');
  });

  renderGroup();
}

// ---------- command palette (search bar + ctrl/cmd k, every page) ----------

const PAGE = location.pathname.split('/').pop() || 'index.html';

// where each command goes. ?open= tells the next page which dialog to open
const COMMANDS = [
  { label: 'Plan a course', hint: 'Dashboard', go: 'index.html?open=plan' },
  { label: 'Plan time away', hint: 'Internship or co-op', go: 'index.html?open=away' },
  { label: 'Open schedule', hint: 'Week view, drafts, compare', go: 'schedule.html' },
  { label: 'Add time block', hint: 'Work, gym, appointments', go: 'schedule.html?open=block' },
  { label: 'Import calendar (.ics)', hint: 'Bring in personal events', go: 'schedule.html?open=import' },
  { label: 'Compare with Maya\'s schedule', hint: 'Shared with you', go: 'schedule.html?open=maya' },
  { label: 'Review & enroll', hint: 'Enrollment cart', go: 'enroll.html' },
  { label: 'Group enrollment', hint: 'Create or join a session', go: 'group.html' },
  { label: 'Ask AI about a course', hint: 'Times, seats, prerequisites, workload', ai: true }
];

document.body.insertAdjacentHTML('beforeend', `
  <div class="palette-wrap" id="palette" hidden>
    <div class="palette" role="dialog" aria-modal="true" aria-label="Search and commands">
      <div class="palette-top">
        <span class="palette-term">Winter 2027</span>
        <input id="palInput" placeholder="Type a command, course code or question…" autocomplete="off"
          role="combobox" aria-expanded="true" aria-controls="palList">
        <kbd>Esc</kbd>
      </div>
      <ul id="palList" role="listbox"></ul>
      <div class="palette-foot">↑ ↓ to move · Enter to choose · end with ? to ask AI</div>
    </div>
  </div>`);

const pal = document.getElementById('palette');
const palInput = document.getElementById('palInput');
let palItems = [];
let palIndex = 0;

const looksLikeQuestion = (q) => q.endsWith('?') || /^(is|does|when|what|which|how|can|are)\b/i.test(q);

function buildItems(q) {
  const s = q.toLowerCase();
  const items = [];
  if (q && looksLikeQuestion(q)) items.push({ label: `Ask AI: “${q}”`, ask: q, group: 'Ask AI' });
  COMMANDS.filter((c) => !s || c.label.toLowerCase().includes(s) || c.hint.toLowerCase().includes(s))
    .forEach((c) => items.push({ ...c, group: 'Commands' }));
  if (s.length >= 2) {
    Object.keys(COURSES).filter((code) => code.toLowerCase().includes(s) || code.replace(' ', '').toLowerCase().includes(s.replace(' ', '')) || COURSES[code].title.toLowerCase().includes(s))
      .forEach((code) => items.push({ label: code, hint: COURSES[code].title, go: `index.html?plan=${encodeURIComponent(code)}`, group: 'Courses' }));
    if (!items.some((i) => i.ask)) items.push({ label: `Ask AI: “${q}”`, ask: q, group: 'Ask AI' });
  }
  return items;
}

function renderPalette() {
  palItems = buildItems(palInput.value.trim());
  palIndex = Math.min(palIndex, Math.max(0, palItems.length - 1));
  let lastGroup = '';
  document.getElementById('palList').innerHTML = palItems.map((it, i) => {
    const head = it.group !== lastGroup ? `<li class="pal-group" role="presentation">${it.group}</li>` : '';
    lastGroup = it.group;
    return `${head}<li role="option" id="pal-${i}" data-i="${i}" class="${i === palIndex ? 'on' : ''}" aria-selected="${i === palIndex}">
      <span>${it.label}</span>${it.hint ? `<small>${it.hint}</small>` : ''}</li>`;
  }).join('') || '<li class="muted small pal-empty">Nothing matches. Try a course code, or end with ? to ask AI.</li>';
  palInput.setAttribute('aria-activedescendant', `pal-${palIndex}`);
  document.querySelectorAll('#palList [data-i]').forEach((li) => li.addEventListener('mousedown', (e) => {
    e.preventDefault();
    choose(palItems[Number(li.dataset.i)]);
  }));
}

function openPalette() {
  pal.hidden = false;
  palInput.value = '';
  palIndex = 0;
  renderPalette();
  setTimeout(() => palInput.focus(), 10);
}
function closePalette() { pal.hidden = true; }

function choose(it) {
  if (!it) return;
  const paletteQuery = palInput.value.trim();
  closePalette();
  if (it.ask) { setDrawer(true); ask(it.ask); return; }
  if (it.ai) { setDrawer(true); return; }
  const [file, query] = it.go.split('?');
  // already on that page: just open the dialog here instead of reloading
  if (file === PAGE) {
    if (query) {
      const params = new URLSearchParams(query);
      const plan = params.get('plan');
      if (plan && dlg) { openPlan(plan, paletteQuery); return; }
      handleOpen(params);
    }
    return;
  }
  location.href = it.go;
}

palInput.addEventListener('input', () => { palIndex = 0; renderPalette(); });
palInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { palIndex = Math.min(palItems.length - 1, palIndex + 1); renderPalette(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { palIndex = Math.max(0, palIndex - 1); renderPalette(); e.preventDefault(); }
  else if (e.key === 'Enter') { choose(palItems[palIndex]); e.preventDefault(); }
  else if (e.key === 'Escape') { closePalette(); e.stopPropagation(); }
});
pal.addEventListener('mousedown', (e) => { if (e.target === pal) closePalette(); });

// the search bar opens the palette instead of being typed in
const omni = document.querySelector('.omnibar');
if (omni) {
  omni.readOnly = true;
  omni.placeholder = 'Ask AI, Search, or Explore   (Ctrl K)';
  omni.addEventListener('click', openPalette);
  omni.addEventListener('focus', () => { omni.blur(); openPalette(); });
}
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.hidden ? openPalette() : closePalette(); }
});

// open a dialog when a command sent us here, e.g. schedule.html?open=block
function handleOpen(params) {
  const open = params.get('open'); const plan = params.get('plan');
  const click = (id) => { const el = document.getElementById(id); if (el) el.click(); };
  if (plan && typeof openPlan === 'function' && document.getElementById('planDialog')) openPlan(plan);
  if (open === 'plan') document.querySelector('[data-plan]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (open === 'away') click('awayBtn');
  if (open === 'block') click('addBlockBtn');
  if (open === 'import') click('importBtn');
  if (open === 'maya' && !comparing) click('mayaBtn');
  const secs = params.get('sections');
  if (secs && secDlg && SECTIONS[secs]) openSections(secs);
}
handleOpen(new URLSearchParams(location.search));

// buttons that open the palette already showing the course list
function openPaletteWith(text) {
  openPalette();
  palInput.value = text;
  renderPalette();
}
['planAnotherBtn', 'addCourseBtn'].forEach((id) => {
  const b = document.getElementById(id);
  if (b) b.addEventListener('click', () => openPaletteWith('cpsc'));
});

// term picker, only winter 2027 is open for registration
document.querySelectorAll('.term-pick').forEach((sel) => {
  sel.addEventListener('change', () => {
    if (sel.value === 'Fall 2026') {
      toast('Fall 2026 is already in progress, so registration is closed. Showing Winter 2027.');
      sel.value = 'Winter 2027';
    }
  });
});

// Recording helper: restore canonical demo data in this tab and refresh visible UI.
window.resetState = function resetState() {
  const sampleCart = [
    { code: 'ANTH 100', lec: 'L01', sub: 'T01', checked: true },
    { code: 'CPSC 112', lec: 'L01', sub: 'B01', checked: true }
  ];
  cart = sampleCart.map((course) => ({ ...course }));
  enrolled = [];
  results = null;
  VIEWS.cart.courses = [
    crs('ANTH 100', 'L01', 'MWF', '09:00', '09:50', 'T01', 'W', '15:00', '15:50'),
    crs('CPSC 112', 'L01', 'MWF', '10:00', '10:50', 'B01', 'M', '14:00', '15:50')
  ];
  blocks = [{ id: 1, title: 'Part-time job', day: 'T', start: '07:00', end: '10:00', from: 'manual' }];
  nextId = 2;
  away = null;
  view = 'cart';
  comparing = false;
  proposal = [];
  step = 'start';
  role = null;
  members = [];
  omarDone = false;
  reviewPick = {};
  reviewSections = {};
  reviewEditDraft = {};
  groupResults = null;
  joinError = '';
  found = [];
  stopTimers();

  // Restore the scripted seat-fill event for a repeatable enrollment demo.
  const demoLecture = SECTIONS['CPSC 112'].lec.find((section) => section.id === 'L01');
  demoLecture.seats = 2;
  demoLecture.fills = true;

  if (sharedState) {
    sharedState.cart = cart;
    sharedState.enrolled = enrolled;
    sharedState.results = results;
    sharedState.blocks = blocks;
    sharedState.nextBlockId = nextId;
    sharedState.away = away;
    delete sharedState.group;
  }
  persistEnrollment();
  persistSchedule();
  persistGroup();
  try { sessionStorage.setItem(GROUP_STATE_KEY, JSON.stringify({
    step, role, proposal, members, omarDone, reviewPick, reviewSections, reviewEditDraft, groupResults
  })); } catch (_) { /* state remains reset in memory for this page */ }

  document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
  const awayButton = document.getElementById('awayBtn');
  if (awayButton) awayButton.textContent = 'Plan time away';
  const importGo = document.getElementById('importGo');
  if (importGo) { delete importGo.dataset.busy; importGo.disabled = true; }
  const importPreview = document.getElementById('importPreview');
  if (importPreview) importPreview.innerHTML = '';
  if (document.querySelector('.term')) refreshPlan();
  if (document.getElementById('blockList')) drawSchedule();
  if (document.getElementById('cartList')) renderEnroll();
  if (groupView) renderGroup();
  return 'Course registration demo state reset.';
};
