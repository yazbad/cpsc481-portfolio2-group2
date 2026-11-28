// ask ai is still a placeholder
document.getElementById('ask-ai').addEventListener('click', () => {
  toast('Ask AI panel coming soon');
});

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
  if (term === 'F26') return false;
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
  });

  document.querySelectorAll('[data-need]').forEach((tag) => {
    const t = termOf(tag.dataset.need);
    tag.textContent = t ? `Planned · ${TERMS[t]}` : 'Not planned';
    tag.className = t ? 'tag' : 'tag warn';
  });

  const pts = (id) => [...termCard(id).querySelectorAll('.course-chip')].reduce((s, c) => s + COURSES[c.dataset.course].pts, 0);
  const w = pts('W27'); const f = pts('F27'); const diff = Math.abs(w - f);
  document.getElementById('balance').innerHTML = `Winter 2027 ${w} pts · Fall 2027 ${f} pts ` +
    (diff <= 2 ? '<span class="tag ok">Balanced</span>' : `<span class="tag warn">${w > f ? 'Winter 2027' : 'Fall 2027'} is ${diff} pts heavier</span>`);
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
    const why = id === 'F26' ? ' (in progress)' : !canPlan(code, id) ? ' (not offered)' : '';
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