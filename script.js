'use strict';
const KEY = 'timefold.capsules';
const CATEGORIES = ['Future Self', 'Dreams', 'Memories', 'Friendship', 'Birthday'];
const $ = (s) => document.querySelector(s);

/* ---------- Dates (YYYY-MM-DD strings in local time) ---------- */
const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => toISO(new Date());
const parse = (s) => new Date(s + 'T00:00:00');
const nice = (s) => parse(s).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
const daysLeft = (s) => Math.round((parse(s) - parse(today())) / 86400000);
// Prototype only: the user can change the device clock or edit storage.
const isReady = (c) => c.unlock <= today();

/* ---------- Storage (replace these functions with server calls later) ---------- */
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parse(s));
const isValid = (c) => c && [c.id, c.title, c.letter].every((v) => typeof v === 'string') && CATEGORIES.includes(c.category) && isDate(c.created) && isDate(c.unlock);

function sample(id, title, category, created, unlock, letter, recipient = '') {
  return { id, title, category, created, unlock, letter, recipient, reflection: '' };
}
const SAMPLES = [
  sample('kyoto', 'Letter Before Moving to Kyoto', 'Future Self', '2024-01-14', '2026-12-31', 'Dear Future Me,\n\nTomorrow morning I board the flight to Kyoto, and honestly, my hands are shaking a little.\n\nI hope you are proud of how brave we were tonight.\n\nWith warmth,\nYou, in January 2024'),
  sample('maya', 'College Rooftop Pact with Maya', 'Friendship', '2022-05-22', '2026-12-20', 'Maya, we promised to meet on that rooftop again. Did we?', 'Maya'),
  sample('thirty', 'Wishes for My 30th Birthday', 'Birthday', '2025-08-19', '2028-08-19', 'Happy 30th! I hope you are still curious.')
];

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw === null) return [...SAMPLES];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error('bad data');
    const good = data.filter(isValid);
    if (good.length < data.length) backup(raw);
    return good;
  } catch (e) {
    if (raw) backup(raw);
    setTimeout(() => toast('Saved data could not be read. Starting with an empty list.'));
    return [];
  }
}
function backup(raw) {
  try { localStorage.setItem(KEY + '.backup', raw); } catch (e) { console.warn(e); }
}
function save(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    capsules = next;
    return true;
  } catch (e) {
    toast('Could not save. Browser storage is full or blocked.');
    return false;
  }
}

/* ---------- Helpers ---------- */
let toastTimer;
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 4000);
}
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
let capsules = load();
let filter = 'All';

/* ---------- Create form ---------- */
const form = $('#form');
$('#categories').innerHTML = CATEGORIES.map((c, i) => `<label class="chip"><input type="radio" name="category" value="${c}" ${i ? '' : 'checked'}>${c}</label>`).join('');

function preview() {
  const { title, category, unlock, recipient, letter } = Object.fromEntries(new FormData(form));
  $('#p-cat').textContent = category;
  $('#p-to').textContent = recipient.trim() || 'Future Me';
  $('#p-date').textContent = isDate(unlock) ? nice(unlock) : 'Choose a date';
  $('#p-title').textContent = title || 'Your title';
  $('#p-letter').textContent = letter || 'Your words appear here.';
  $('#words').textContent = `${letter.trim() ? letter.trim().split(/\s+/).length : 0} words`;
}
form.addEventListener('input', preview);
form.addEventListener('click', (e) => {
  const years = Number(e.target.dataset.years);
  if (!years) return;
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  form.elements.unlock.value = toISO(d);
  preview();
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  let error = '';
  if (!data.title.trim()) error = 'Add a title.';
  else if (!isDate(data.unlock)) error = 'Choose a valid unlock date.';
  else if (data.unlock <= today()) error = 'The unlock date must be after today.';
  else if (!data.letter.trim()) error = 'Write your letter.';
  $('#error').textContent = error;
  if (error) return;
  const capsule = sample(Date.now().toString(36), data.title.trim(), data.category, today(), data.unlock, data.letter.trim(), data.recipient.trim());
  if (!save([...capsules, capsule])) return;
  form.reset();
  preview();
  location.hash = 'capsules';
  toast(`Sealed until ${nice(capsule.unlock)}.`);
});

/* ---------- Dashboard and timeline ---------- */
function card(c) {
  const ready = isReady(c);
  return `<article class="card ${ready ? 'ready' : ''}">
    <div class="row between"><span class="pill">${ready ? 'Ready to Open' : 'Sealed'}</span><span class="small">${c.category}</span></div>
    <h3>${esc(c.title)}</h3>
    <p class="soft small">Created ${nice(c.created)}${c.recipient ? ' · For ' + esc(c.recipient) : ''}</p>
    <p class="mono">${ready ? 'Unlocked' : 'Unlocks'} ${nice(c.unlock)}${ready ? '' : ` · ${daysLeft(c.unlock)} days left`}</p>
    <div class="row between"><a class="chip ${ready ? 'active' : ''}" href="#open/${esc(c.id)}">${ready ? 'Open Capsule' : 'View details'}</a><button class="chip" data-delete="${esc(c.id)}">Delete</button></div>
  </article>`;
}
function renderList(timeline) {
  const ready = capsules.filter(isReady).length;
  $('#stats').innerHTML = [['Total Capsules', capsules.length], ['Locked Capsules', capsules.length - ready], ['Ready-to-Open', ready]]
    .map(([label, n]) => `<div class="card">${label}<h2>${n}</h2></div>`).join('');
  $('#filters').innerHTML = ['All', ...CATEGORIES].map((c) => `<button class="chip ${c === filter ? 'active' : ''}" data-filter="${c}">${c}</button>`).join('');
  $('#tab-grid').classList.toggle('active', !timeline);
  $('#tab-time').classList.toggle('active', timeline);
  const q = $('#search').value.trim().toLowerCase();
  const shown = capsules.filter((c) => (filter === 'All' || c.category === filter) && `${c.title} ${c.recipient}`.toLowerCase().includes(q));
  if (timeline) shown.sort((a, b) => a.unlock.localeCompare(b.unlock));
  $('#list').className = `grid ${timeline ? '' : 'three'}`;
  $('#list').innerHTML = shown.map(card).join('') || '<p>No capsules found. <a class="link" href="#create">Create one</a></p>';
}

/* ---------- Reveal ---------- */
function renderOpen(c) {
  const box = $('#view-open');
  const back = '<a class="link" href="#capsules">← Back to My Capsules</a>';
  if (!c) { box.innerHTML = `${back}<h2>Capsule not found</h2>`; return; }
  if (!isReady(c)) {
    box.innerHTML = `${back}<div class="card reveal"><span class="pill">Sealed</span><h2>${esc(c.title)}</h2><p>Written ${nice(c.created)}. Opens ${nice(c.unlock)}, in ${daysLeft(c.unlock)} days.</p></div>`;
    return;
  }
  box.innerHTML = `<div class="row between">${back}<button class="chip" id="replay">Replay Envelope Opening</button></div>
    <div class="card reveal split"><img src="assets/images/opened.png" alt="Opened envelope"><div><span class="pill">Capsule Unsealed</span> <span class="pill">${c.category}</span><h2>${esc(c.title)}</h2><p class="mono">Written on ${nice(c.created)} · Unlocked ${nice(c.unlock)}</p></div></div>
    <div class="card reveal play" id="letter"><h3 class="serif">${c.recipient ? 'For ' + esc(c.recipient) : 'From Your Past Self'}</h3><p class="letter">${esc(c.letter)}</p></div>
    <form class="card reveal" id="reflect"><label>What would you tell your past self now?<textarea rows="4">${esc(c.reflection || '')}</textarea></label>
    <div class="row between"><button class="btn">Save Reflection</button><a class="btn light" href="#create">Create Another Capsule</a></div></form>`;
  $('#replay').onclick = () => {
    const letter = $('#letter');
    letter.classList.remove('play');
    void letter.offsetWidth; // restarts the animation
    letter.classList.add('play');
  };
  $('#reflect').onsubmit = (e) => {
    e.preventDefault();
    const reflection = e.target.querySelector('textarea').value.trim();
    if (!reflection) return toast('Write a reflection first.');
    if (save(capsules.map((x) => (x.id === c.id ? { ...x, reflection } : x)))) toast('Reflection saved.');
  };
}

/* ---------- Routing ---------- */
function route() {
  const [page, arg] = decodeURIComponent(location.hash.slice(1) || 'home').split('/');
  if (page === 'reveal') {
    const c = capsules.find(isReady);
    if (!c) toast('No capsule is ready to open yet.');
    location.replace(c ? `#open/${c.id}` : '#capsules');
    return;
  }
  const view = { create: 'create', capsules: 'capsules', timeline: 'capsules', open: 'open' }[page] || 'home';
  document.querySelectorAll('.view').forEach((v) => (v.hidden = v.id !== `view-${view}`));
  document.querySelectorAll('header nav a').forEach((a) => a.classList.toggle('active', a.hash === `#${page}`));
  $('#dot').hidden = !capsules.some(isReady);
  if (view === 'capsules') renderList(page === 'timeline');
  if (view === 'open') renderOpen(capsules.find((c) => c.id === arg));
  if (view === 'create') {
    if (CATEGORIES.includes(arg)) form.querySelector(`[value="${arg}"]`).checked = true;
    preview();
  }
  const target = (page === 'how' || page === 'about') && document.getElementById(page);
  if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
}

document.addEventListener('click', (e) => {
  const { filter: chosen, delete: id } = e.target.dataset;
  const timeline = location.hash === '#timeline';
  if (chosen) { filter = chosen; renderList(timeline); }
  if (id && confirm('Delete this capsule permanently?') && save(capsules.filter((c) => c.id !== id))) {
    renderList(timeline);
    toast('Capsule deleted.');
  }
});
$('#search').addEventListener('input', () => renderList(location.hash === '#timeline'));
form.elements.unlock.min = toISO(new Date(Date.now() + 86400000));
window.addEventListener('hashchange', route);
route();
