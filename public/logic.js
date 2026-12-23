// Rules of the app. No screen or server code here.
export const PLATFORMS = { youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok' };
export const STATUSES = ['idea', 'script', 'edited', 'ready'];
export const COLLECTIONS = ['channels', 'videos', 'tagsets'];

export const emptyDoc = () => ({ channels: [], videos: [], tagsets: [] });
export const todayIn = (tz = 'Asia/Manila', now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(now);
export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const alive = (list) => list.filter((r) => !r.deleted);

// Newest change of each record wins. Deleted records are kept as markers so an old copy can't bring them back.
export function mergeDocs(a, b) {
  const out = emptyDoc();
  for (const c of COLLECTIONS) {
    const byId = new Map();
    for (const r of [...(a[c] || []), ...(b[c] || [])]) if (!byId.has(r.id) || r.u >= byId.get(r.id).u) byId.set(r.id, r);
    out[c] = [...byId.values()];
  }
  return out;
}

export const textFor = (video, platform) => video.overrides?.[platform]?.trim() || video.caption || '';
export const isPosted = (video, channel) => Boolean(channel?.platforms.length) && channel.platforms.every((p) => video.posted?.[p]);

const bySlot = (a, b) => `${a.date || '9999'} ${a.time || '99'}`.localeCompare(`${b.date || '9999'} ${b.time || '99'}`);
const withChannel = (doc) => {
  const channels = new Map(alive(doc.channels).map((c) => [c.id, c]));
  return alive(doc.videos).filter((v) => channels.has(v.channelId))
    .map((v) => ({ video: v, channel: channels.get(v.channelId), posted: isPosted(v, channels.get(v.channelId)) }))
    .sort((a, b) => bySlot(a.video, b.video));
};

// Due today, anything late and unfinished, and what was ticked for today so it can be undone.
export const todayList = (doc, today) =>
  withChannel(doc).filter(({ video, posted }) => video.date && (video.date === today || (video.date < today && !posted)));
export const queueList = (doc) => withChannel(doc).filter((x) => !x.posted);
export const allList = withChannel;

export function stats(doc, today) {
  const open = queueList(doc);
  const taken = new Set(withChannel(doc).map((x) => x.video.date));
  let next = today;
  while (taken.has(next)) next = addDays(next, 1);
  return {
    ready: open.filter((x) => x.video.status === 'ready').length,
    needCaption: open.filter((x) => !x.video.caption?.trim()).length,
    nextEmptyDay: next,
  };
}

// A calendar file the phone can open, so its own calendar does the reminding.
export function icsFor(video, channel) {
  const esc = (s) => String(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const at = `${video.date.replaceAll('-', '')}T${(video.time || '09:00').replace(':', '')}00`;
  // Philippine time has no daylight saving, so a fixed +08:00 is enough.
  const utc = new Date(Date.parse(`${video.date}T${video.time || '09:00'}:00+08:00`)).toISOString().replace(/[-:]|\.\d+/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sandbox_Dev PH//Post Queue//EN', 'BEGIN:VEVENT',
    `UID:${video.id}@post-queue`, `DTSTAMP:${at}Z`, `DTSTART:${utc}`, `SUMMARY:${esc(`Post: ${video.title} (${channel.name})`)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Time to post', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
