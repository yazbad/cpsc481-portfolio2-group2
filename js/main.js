// everything here is hard coded, it only fakes the interactions for the demo

// ---------- shared ----------

// any button with data-close closes the dialog it's in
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
    if (v) v.addEventListener('click', () => toast('Section picker coming soon'));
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
  refreshPlan();
}

function removeCourse(code) {
  const chip = chipFor(code);
  if (chip) chip.remove();
  refreshPlan();
}

// fill and open the planning dialog for a course
const dlg = document.getElementById('planDialog');
let current = null;

function openPlan(code) {
  current = code;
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
  document.getElementById('planSections').textContent = `Select sections for ${TERMS[term]}`;
}

// ---------- dashboard: plan time away ----------

const ORDER = Object.keys(TERMS);
let away = null; // { first, last } or null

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
    awayDlg.close();
    document.getElementById('awayBtn').textContent = 'Edit time away';
    refreshPlan();
    toast(`Time away saved: ${TERMS[away.first]} to ${TERMS[away.last]}.`, () => {
      away = before;
      document.getElementById('awayBtn').textContent = away ? 'Edit time away' : 'Plan time away';
      refreshPlan();
    });
  });

  document.getElementById('awayRemove').addEventListener('click', () => {
    const before = away;
    away = null;
    awayDlg.close();
    document.getElementById('awayBtn').textContent = 'Plan time away';
    refreshPlan();
    toast('Time away removed.', () => {
      away = before;
      document.getElementById('awayBtn').textContent = 'Edit time away';
      refreshPlan();
    });
  });
}

if (dlg) {
  document.getElementById('planTerm').addEventListener('change', updatePreview);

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
    toast('Section picker coming soon');
  });

  document.querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', () => openPlan(b.dataset.plan)));
  document.querySelectorAll('.course-chip').forEach((b) => b.addEventListener('click', () => openPlan(b.dataset.course)));

  refreshPlan();
}

// ---------- enroll: submit, results, choose an alternative, retry ----------

// sample sections for the two courses in the cart
const SECTIONS = {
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
  }
};

const DAY_NAMES = { M: 'Mon', T: 'Tue', W: 'Wed', R: 'Thu', F: 'Fri' };
const when = (s) => `${s.days.split('').map((d) => DAY_NAMES[d]).join(' ')} ${s.start}–${s.end}`;
const findSec = (code, id) => [...SECTIONS[code].lec, ...SECTIONS[code].sub].find((s) => s.id === id);
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

let cart = [
  { code: 'ANTH 100', lec: 'L01', sub: 'T01', checked: true },
  { code: 'CPSC 112', lec: 'L01', sub: 'B01', checked: true }
];
let enrolled = [];
let results = null;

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
      if (overlaps(sec, other)) return `${c.code} ${id}`;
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
  document.getElementById('cartList').innerHTML = cart.length ? cart.map((c) => {
    const lec = findSec(c.code, c.lec); const sub = findSec(c.code, c.sub);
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
      <div class="grow"><b>${c.code}</b> <span class="muted">${SECTIONS[c.code].title}</span>
        <div class="small">${c.lec} ${when(findSec(c.code, c.lec))} · ${c.sub} ${when(findSec(c.code, c.sub))}</div></div>
    </li>`).join('') : '<li class="muted small">Nothing yet.</li>';

  document.querySelectorAll('[data-pick]').forEach((cb) => cb.addEventListener('change', () => {
    cart.find((c) => c.code === cb.dataset.pick).checked = cb.checked;
    renderEnroll();
  }));
  document.querySelectorAll('[data-change]').forEach((b) => b.addEventListener('click', () => openSections(b.dataset.change, false)));
  document.querySelectorAll('[data-alt]').forEach((b) => b.addEventListener('click', () => openSections(b.dataset.alt, true)));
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

function openSections(code, alt) {
  secCode = code; secAlt = alt;
  const c = cart.find((x) => x.code === code);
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
    const c = cart.find((x) => x.code === secCode);
    c.lec = secPick.lec; c.sub = secPick.sub; c.checked = true;
    if (secAlt && results) {
      const r = results.rows.find((x) => x.code === secCode);
      if (r) r.fixed = `${c.lec} + ${c.sub} saved — select it below and enroll again.`;
    }
    secDlg.close();
    renderEnroll();
    toast(secAlt ? `${secCode} now uses ${c.lec}. Only this course will be retried.` : `${secCode} sections updated.`);
  });

  document.getElementById('enrollBtn').addEventListener('click', submitEnroll);
  document.getElementById('selectAll').addEventListener('change', (e) => {
    cart.forEach((c) => { c.checked = e.target.checked; });
    renderEnroll();
  });

  renderEnroll();
}