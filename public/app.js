import { PLATFORMS, STATUSES, emptyDoc, todayIn, addDays, alive, mergeDocs, textFor, todayList, queueList, allList, stats, icsFor } from './logic.js';

const TRIAL = Boolean(globalThis.PQ_TRIAL);
const KEY = TRIAL ? 'pq-trial' : 'pq-doc';
const $ = (s) => document.querySelector(s);
const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x !== null && x !== false && x !== undefined));
  return el;
};

let doc = load();
let view = 'today';
let filter = '';
let month = todayIn().slice(0, 7);
let day = todayIn();

function load() {
  try { return { ...emptyDoc(), ...(JSON.parse(localStorage.getItem(KEY)) || globalThis.PQ_TRIAL || {}) }; } catch { return emptyDoc(); }
}
const keep = () => localStorage.setItem(KEY, JSON.stringify(doc));
const uid = () => crypto.randomUUID();

async function api(action, method = 'GET', body) {
  const res = await fetch(`/api/${action}`, { method, ...(method !== 'GET' && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error || 'Something went wrong.'), { status: res.status });
  return json;
}

let timer;
function toast(text) {
  $('#toast').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($('#toast').textContent = ''), 2500);
}

// Saved on this device first, then merged with the online copy.
async function sync() {
  if (TRIAL) return true;
  try {
    const before = JSON.stringify(doc);
    const remote = await api('data', 'PUT', doc);
    doc = mergeDocs(remote, doc);
    keep();
    if (JSON.stringify(doc) !== before && !$('#sheet').open) render();
    return true;
  } catch (e) {
    if (e.status === 401) gate();
    else toast('Saved on this device only. Will sync later.');
    return false;
  }
}

function save(collection, record) {
  doc = mergeDocs(doc, { [collection]: [{ ...record, u: Date.now() }] });
  keep();
  render();
  sync();
}

async function copy(text, what) {
  if (!text) return toast(`No ${what} yet`);
  try { await navigator.clipboard.writeText(text); toast(`${what} copied`); }
  catch { toast('Copy blocked. Open the video and copy by hand.'); }
}

function calendarFile(video, channel) {
  const url = URL.createObjectURL(new Blob([icsFor(video, channel)], { type: 'text/calendar' }));
  h('a', { href: url, download: 'post-reminder.ics' }).click();
  URL.revokeObjectURL(url);
}

const nice = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const inFilter = (list) => list.filter((x) => !filter || x.channel.id === filter);

function videoCard({ video, channel }, actions) {
  const late = video.date && video.date < todayIn();
  return h('div', { className: 'card' },
    h('div', { className: 'head' },
      h('div', {},
        h('div', { className: 'title' }, video.title),
        h('div', { className: 'meta' }, `${channel.name} · ${video.status}`),
        h('div', { className: `meta${late ? ' late' : ''}` }, video.date ? `${late ? 'Late: ' : ''}${nice(video.date)} ${video.time || ''}` : 'No date')),
      h('button', { onclick: () => editVideo(video) }, 'Edit')),
    actions && channel.platforms.map((p) => h('div', { className: 'platform' },
      h('button', {
        className: 'tick', 'aria-pressed': String(Boolean(video.posted?.[p])),
        onclick: () => save('videos', { ...video, posted: { ...video.posted, [p]: video.posted?.[p] ? null : new Date().toISOString() } }),
      }, `${video.posted?.[p] ? '✓' : '○'} ${PLATFORMS[p]}`),
      h('button', { onclick: () => copy(textFor(video, p), 'Caption') }, 'Copy caption'),
      h('button', { onclick: () => copy(video.hashtags, 'Hashtags') }, 'Copy tags'))),
    actions && video.date && h('div', { className: 'row', style: 'margin-top:8px' },
      h('button', { onclick: () => calendarFile(video, channel) }, 'Add reminder to calendar')));
}

const empty = (text) => h('p', { className: 'meta' }, text);

const views = {
  today() {
    const list = inFilter(todayList(doc, todayIn()));
    const s = stats(filter ? { ...doc, videos: doc.videos.filter((v) => v.channelId === filter) } : doc, todayIn());
    return [
      h('h1', {}, `Today, ${nice(todayIn())}`),
      list.length ? list.map((x) => videoCard(x, true)) : empty('Nothing due today.'),
      h('h2', {}, `Queue: ${s.ready} ready, ${s.needCaption} need a caption`),
      empty(`Next empty day: ${nice(s.nextEmptyDay)}`),
    ];
  },
  queue() {
    const list = inFilter(queueList(doc));
    return [h('h1', {}, 'Queue'), list.length ? list.map((x) => videoCard(x)) : empty('No videos waiting. Add one.')];
  },
  calendar() {
    const items = inFilter(allList(doc));
    const first = `${month}-01`;
    const lead = new Date(`${first}T00:00:00Z`).getUTCDay();
    const cells = Array.from({ length: lead }, () => h('span'));
    for (let d = first; d.startsWith(month); d = addDays(d, 1)) {
      const n = items.filter((x) => x.video.date === d).length;
      cells.push(h('button', { className: d === todayIn() ? 'now' : '', 'aria-pressed': String(d === day), onclick: () => { day = d; render(); } },
        String(Number(d.slice(8))), h('small', {}, n ? '•'.repeat(Math.min(n, 4)) : '')));
    }
    const step = (n) => { month = addDays(first, n < 0 ? -1 : 32).slice(0, 7); day = `${month}-01`; render(); };
    const picked = items.filter((x) => x.video.date === day);
    return [
      h('div', { className: 'row' }, h('button', { onclick: () => step(-1) }, '‹'),
        h('h1', { style: 'margin:0' }, new Date(`${first}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })),
        h('button', { onclick: () => step(1) }, '›')),
      h('div', { className: 'cal', style: 'margin-top:10px' }, ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => h('span', { className: 'meta' }, d)), cells),
      h('h2', {}, nice(day)),
      picked.length ? picked.map((x) => videoCard(x, true)) : empty('Empty day.'),
    ];
  },
  setup() {
    return [
      h('h1', {}, 'Setup'),
      h('h2', {}, 'Channels'),
      alive(doc.channels).map((c) => h('div', { className: 'card head' },
        h('div', {}, h('div', { className: 'title' }, c.name), h('div', { className: 'meta' }, c.platforms.map((p) => `${PLATFORMS[p]}${c.handles?.[p] ? ` ${c.handles[p]}` : ''}`).join(' · '))),
        h('button', { onclick: () => editChannel(c) }, 'Edit'))),
      h('button', { onclick: () => editChannel() }, '+ Channel'),
      h('h2', {}, 'Saved hashtags'),
      alive(doc.tagsets).map((t) => h('div', { className: 'card head' },
        h('div', {}, h('div', { className: 'title' }, t.name), h('div', { className: 'meta' }, t.tags)),
        h('button', { onclick: () => editTags(t) }, 'Edit'))),
      h('button', { onclick: () => editTags() }, '+ Hashtag set'),
      !TRIAL && h('p', {}, h('button', { onclick: async () => {
        // Logging out clears this device, so it waits until everything is saved online.
        if (!(await sync())) return toast('Connect to the internet first, then log out.');
        await api('logout', 'POST').catch(() => {});
        localStorage.removeItem(KEY);
        location.reload();
      } }, 'Log out')),
    ];
  },
};

function render() {
  const channels = alive(doc.channels);
  const tabs = { today: 'Today', queue: 'Queue', calendar: 'Calendar', setup: 'Setup' };
  $('#app').replaceChildren(...[
    TRIAL && h('p', { className: 'meta' }, 'Trial with made-up data. Saved only in this browser.'),
    view !== 'setup' && channels.length > 1 && h('select', { 'aria-label': 'Channel', onchange: (e) => { filter = e.target.value; render(); } },
      [['', 'All channels'], ...channels.map((c) => [c.id, c.name])].map(([value, text]) => h('option', { value, selected: value === filter }, text))),
    view !== 'setup' && h('p', {}, h('button', { className: 'main', onclick: () => (channels.length ? editVideo() : editChannel()) }, channels.length ? '+ Video' : '+ Add your first channel')),
    views[view](),
    h('nav', {}, Object.entries(tabs).map(([id, name]) => h('button', { 'aria-current': id === view ? 'page' : 'false', onclick: () => { view = id; render(); scrollTo(0, 0); } }, name))),
  ].flat(3).filter(Boolean));
}

// ---------- editors ----------
function sheet(title, fields, onSave, onDelete) {
  const d = $('#sheet');
  d.replaceChildren(h('form', { onsubmit: (e) => { e.preventDefault(); if (onSave() !== false) d.close(); } },
    h('h1', {}, title), fields,
    h('div', { className: 'row', style: 'margin-top:14px' },
      h('button', { className: 'main' }, 'Save'),
      h('button', { type: 'button', onclick: () => d.close() }, 'Cancel'),
      onDelete && h('button', { type: 'button', className: 'danger', onclick: (e) => {
        // Two taps, so one slip can't delete.
        if (e.target.textContent !== 'Tap again to delete') return (e.target.textContent = 'Tap again to delete');
        d.close(); onDelete();
      } }, 'Delete'))));
  d.showModal();
}
const field = (label, el) => h('label', {}, label, el);
const input = (props) => h('input', props);
const area = (value) => h('textarea', { value: value || '' });
const select = (value, options) => h('select', {}, options.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));

function editVideo(video) {
  const channels = alive(doc.channels);
  const v = video || { id: uid(), channelId: filter || channels[0].id, title: '', date: view === 'calendar' ? day : todayIn(), time: '18:00', status: 'idea', caption: '', hashtags: '', overrides: {}, posted: {} };
  const title = input({ value: v.title, required: true, maxLength: 120 });
  const channel = select(v.channelId, channels.map((c) => [c.id, c.name]));
  const date = input({ type: 'date', value: v.date });
  const time = input({ type: 'time', value: v.time });
  const status = select(v.status, STATUSES.map((s) => [s, s]));
  const caption = area(v.caption);
  const tags = area(v.hashtags);
  const sets = alive(doc.tagsets);
  const pick = sets.length && select('', [['', 'Add a saved set…'], ...sets.map((t) => [t.id, t.name])]);
  if (pick) pick.addEventListener('change', () => {
    const t = sets.find((x) => x.id === pick.value);
    if (t) tags.value = [tags.value.trim(), t.tags].filter(Boolean).join(' ');
    pick.value = '';
  });
  const own = Object.fromEntries(Object.keys(PLATFORMS).map((p) => [p, area(v.overrides?.[p])]));
  sheet(video ? 'Edit video' : 'New video', [
    field('Title', title), field('Channel', channel),
    h('div', { className: 'row two' }, field('Date', date), field('Time', time)),
    field('Status', status), field('Caption', caption), field('Hashtags', tags), pick || null,
    h('details', {}, h('summary', {}, 'Different caption per platform'), Object.entries(own).map(([p, el]) => field(PLATFORMS[p], el))),
  ], () => save('videos', {
    ...v, title: title.value.trim(), channelId: channel.value, date: date.value, time: time.value, status: status.value,
    caption: caption.value, hashtags: tags.value.trim(), overrides: Object.fromEntries(Object.entries(own).map(([p, el]) => [p, el.value])),
  }), video && (() => save('videos', { id: v.id, deleted: true })));
}

function editChannel(channel) {
  const c = channel || { id: uid(), name: '', platforms: Object.keys(PLATFORMS), handles: {} };
  const name = input({ value: c.name, required: true, maxLength: 60 });
  const rows = Object.keys(PLATFORMS).map((p) => ({
    p, on: input({ type: 'checkbox', checked: c.platforms.includes(p), style: 'width:auto' }), handle: input({ value: c.handles?.[p] || '', placeholder: '@name (optional)', maxLength: 60 }),
  }));
  sheet(channel ? 'Edit channel' : 'New channel', [
    field('Channel name', name),
    rows.map((r) => h('div', { style: 'margin-top:10px' }, h('label', { className: 'row' }, r.on, PLATFORMS[r.p]), r.handle)),
  ], () => {
    const platforms = rows.filter((r) => r.on.checked).map((r) => r.p);
    if (!platforms.length) { toast('Pick at least one platform'); return false; }
    save('channels', { ...c, name: name.value.trim(), platforms, handles: Object.fromEntries(rows.map((r) => [r.p, r.handle.value.trim()])) });
  }, channel && (() => { if (filter === c.id) filter = ''; save('channels', { id: c.id, deleted: true }); }));
}

function editTags(set) {
  const t = set || { id: uid(), name: '', tags: '' };
  const name = input({ value: t.name, required: true, maxLength: 60 });
  const tags = area(t.tags);
  sheet(set ? 'Edit hashtags' : 'New hashtag set', [field('Name', name), field('Hashtags', tags)],
    () => save('tagsets', { ...t, name: name.value.trim(), tags: tags.value.trim() }),
    set && (() => save('tagsets', { id: t.id, deleted: true })));
}

// ---------- login ----------
async function gate() {
  let status;
  try { status = await api('status'); } catch { return render(); } // offline: show this device's copy
  if (status.signedIn) { render(); return sync(); }
  const code = input({ type: 'password', autocomplete: 'off' });
  const pw = input({ type: 'password', required: true, minLength: 10, autocomplete: status.setup ? 'current-password' : 'new-password' });
  $('#app').replaceChildren(h('form', { onsubmit: async (e) => {
    e.preventDefault();
    try {
      await api(status.setup ? 'login' : 'setup', 'POST', { password: pw.value, code: code.value });
      render();
      sync();
    } catch (err) { toast(err.message); }
  } }, h('h1', {}, 'Post Queue'), !status.setup && field('Setup code', code),
  field(status.setup ? 'Password' : 'Choose a password (10+ characters)', pw), h('p', {}, h('button', { className: 'main' }, status.setup ? 'Log in' : 'Create'))));
}

addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
if (TRIAL) render(); else gate();
